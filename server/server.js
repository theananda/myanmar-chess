/* Sittuyin online: WebSocket server for two-player rooms.
 *
 * Environment:
 *   PORT             port to listen on (Railway sets it), default 8787
 *   ALLOWED_ORIGINS  comma-separated sites that may connect, * matches any
 *                    part of a name, e.g. https://sittuyin.org,https://*.vercel.app
 *                    Leave empty to allow every site (local work only).
 *   DATABASE_URL     Postgres address for accounts, or "memory" for local work
 *   GOOGLE_CLIENT_ID web client id for Google Sign-In
 *   STATS_KEY        secret that opens the stats page: 20 to 100 letters, digits, - or _
 * Without DATABASE_URL and GOOGLE_CLIENT_ID there are no accounts and no matching; games by
 * invitation still work.
 *
 * Rooms are kept in memory, so a restart ends the games in progress.
 */
'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const { WebSocketServer } = require('ws');
const { Room, Refused } = require('./room.js');
const { createAccounts } = require('./accounts.js');
const { openStore } = require('./store.js');
const { createTotals } = require('./totals.js');

const MINUTE = 60 * 1000;
const LIMITS = {
  rooms: 5000,
  waiting: 60 * MINUTE, // nobody joined
  idle: 24 * 60 * MINUTE, // nothing happened in a started game
  over: 30 * MINUTE, // finished
  messages: 30, // per socket, per 10 seconds
  buffered: 256 * 1024
};
// Random opponents: the nearest in level first. The accepted distance starts at
// one level and grows while the player waits; after a while anyone will do.
const MATCH = { levels: 1, widenEvery: 5000, anyoneAfter: 30 * 1000 };
const levelOf = xp => Math.sqrt(xp / 50); // the app's level scale, with fractions

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const CODE_LENGTH = 6;

function originTest(list) {
  const rules = (list || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean)
    .map(s => new RegExp('^' + s.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '$', 'i'));
  return origin => !rules.length || rules.some(r => r.test(origin || ''));
}

function createServer(options = {}) {
  const allowed = originTest(options.allowedOrigins);
  const rooms = new Map();
  const { store = null, clientId = null } = options;
  const totals = createTotals(store);
  let queue = []; // sockets of signed-in players looking for an opponent, longest wait first

  const seatsOf = id => [...rooms.values()].flatMap(room => room.seats
    .map((seat, side) => ({ room, seat, side })).filter(x => x.seat && x.seat.player && x.seat.player.id === id));
  const accounts = createAccounts({
    store, clientId, allowed, verify: options.verifyGoogle, totals, statsKey: options.statsKey,
    live: () => ({ games: [...rooms.values()].filter(r => r.turn >= 0).length, waiting: queue.length }),
    onChange(player) {
      for (const s of queue) if (s.player.id === player.id) s.player = player;
      for (const { room, seat } of seatsOf(player.id)) { seat.player = player; publish(room); }
    },
    // A deleted player leaves the queue and gives up any matched game.
    onDelete(id) {
      queue = queue.filter(s => s.player.id !== id);
      for (const { room, seat, side } of seatsOf(id)) {
        seat.player = null;
        if (room.matched && room.turn >= 0) room.resign(side);
        publish(room);
        settle(room);
      }
    }
  });

  const server = http.createServer((req, res) => {
    if (req.url !== '/health') { accounts(req, res); return; }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, accounts: !!store }));
  });
  const wss = new WebSocketServer({ server, maxPayload: 4096, verifyClient: info => allowed(info.origin) });

  const send = (socket, msg) => {
    if (!socket || socket.readyState !== socket.OPEN) return;
    if (socket.bufferedAmount > LIMITS.buffered) { socket.terminate(); return; }
    socket.send(JSON.stringify(msg));
  };
  const publish = room => room.seats.forEach((seat, side) => { if (seat) send(seat.socket, room.view(side)); });

  async function settle(room) {
    const awards = room.settle(), gameNo = room.gameNo;
    if (!awards.length) return;
    await Promise.all(awards.map(async ([seat, points]) => {
      try {
        const player = await store.addXp(seat.player.id, points);
        if (!player || !seat.player) return;
        seat.player = player;
        if (room.gameNo === gameNo) seat.gained = points;
      } catch (e) { console.error('XP not saved:', e.message); }
    }));
    publish(room);
  }

  function newCode() {
    for (;;) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i++) code += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
      if (!rooms.has(code)) return code;
    }
  }

  // Take the socket out of its room; the seat stays reserved for its token.
  function detach(socket) {
    const { room, seat } = socket;
    socket.room = socket.seat = null;
    if (!room || seat.socket !== socket) return;
    seat.socket = null;
    seat.awaySince = Date.now();
    publish(room);
  }
  function attach(socket, room, seat) {
    if (socket.seat !== seat) detach(socket);
    const old = seat.socket;
    seat.socket = socket;
    socket.room = room;
    socket.seat = seat;
    if (old && old !== socket) {
      old.room = old.seat = null;
      old.close(4001, 'opened elsewhere');
    }
    send(socket, { t: 'seat', code: room.code, token: seat.token });
    publish(room);
  }

  function openRoom(...args) {
    const room = new Room(newCode(), ...args);
    room.onStart = totals.started;
    room.onFinish = totals.finished;
    rooms.set(room.code, room);
    return room;
  }

  const findRoom = code => {
    const room = typeof code === 'string' && rooms.get(code.trim().toUpperCase());
    if (!room) throw new Refused('noroom');
    return room;
  };

  const inRoom = act => (socket, msg) => {
    const { room, seat } = socket;
    if (!room) throw new Refused('noroom');
    act(room, room.sideOf(seat), msg);
    room.touched = Date.now();
    publish(room);
    settle(room);
  };
  const playerOf = msg => (store && typeof msg.session === 'string' && msg.session.length < 100 ? store.playerFor(msg.session) : null);
  // Friends can play without signing in, also when the accounts are unreachable.
  const guestOr = msg => Promise.resolve(playerOf(msg)).catch(() => null);
  // The player stopped waiting for a random opponent.
  const unqueue = socket => {
    if (!queue.includes(socket)) return;
    queue = queue.filter(s => s !== socket);
    totals.gaveUp();
  };

  function startMatch(a, b, now) {
    totals.matched([a, b].map(s => Math.max(0, now - s.queuedAt)));
    queue = queue.filter(s => s !== a && s !== b);
    const side = crypto.randomInt(2);
    const room = openRoom(side, a.player, true);
    const otherSeat = room.join(b.player);
    attach(a, room, room.seats[side]);
    attach(b, room, otherSeat);
  }
  function pairUp(now = Date.now()) {
    for (const s of queue) if (s.readyState !== s.OPEN) unqueue(s);
    for (const socket of queue.slice()) {
      if (rooms.size >= LIMITS.rooms) return;
      if (!queue.includes(socket)) continue; // paired a moment ago
      const waited = now - socket.queuedAt;
      const reach = waited >= MATCH.anyoneAfter ? Infinity : MATCH.levels + waited / MATCH.widenEvery;
      const gap = other => Math.abs(levelOf(other.player.xp) - levelOf(socket.player.xp));
      const near = queue.filter(s => s !== socket && gap(s) <= reach).sort((x, y) => gap(x) - gap(y))[0];
      if (near) startMatch(socket, near, now);
    }
  }

  const handlers = {
    ping: socket => send(socket, { t: 'pong' }),
    async create(socket, msg) {
      const player = await guestOr(msg);
      if (socket.readyState !== socket.OPEN) return;
      if (rooms.size >= LIMITS.rooms) throw new Refused('busy');
      const side = msg.side === 0 || msg.side === 1 ? msg.side : crypto.randomInt(2);
      const room = openRoom(side, player, false, msg.minutes);
      attach(socket, room, room.seats[side]);
    },
    async join(socket, msg) {
      const player = await guestOr(msg);
      if (socket.readyState !== socket.OPEN) return;
      const room = findRoom(msg.code);
      if (socket.room === room) throw new Refused('full');
      const seat = room.join(player);
      room.touched = Date.now();
      attach(socket, room, seat);
    },
    // Random opponent. One place in the queue per player.
    async match(socket, msg) {
      const player = await playerOf(msg);
      if (!player) throw new Refused('signin');
      if (socket.readyState !== socket.OPEN) return;
      if (rooms.size >= LIMITS.rooms) throw new Refused('busy');
      queue = queue.filter(s => s !== socket && s.player.id !== player.id);
      socket.player = player;
      socket.queuedAt = Date.now();
      queue.push(socket);
      pairUp();
      if (queue.includes(socket)) send(socket, { t: 'queued' });
    },
    resume(socket, msg) {
      const room = findRoom(msg.code), seat = room.seatFor(msg.token);
      if (!seat) throw new Refused('noroom');
      attach(socket, room, seat);
    },
    // Cancel an invitation. A started game is given up with "resign" instead.
    leave(socket) {
      unqueue(socket);
      const { room } = socket;
      if (room && room.phase === 'waiting') rooms.delete(room.code);
      detach(socket);
    },
    setup: inRoom((room, side, msg) => room.setup(side, msg.pieces)),
    move: inRoom((room, side, msg) => room.move(side, msg.m, msg.ply)),
    resign: inRoom((room, side) => room.resign(side)),
    draw: inRoom((room, side) => room.offerDraw(side)),
    decline: inRoom((room, side) => room.declineDraw(side)),
    again: inRoom((room, side) => room.playAgain(side))
  };

  async function onMessage(socket, data) {
    if (socket.readyState !== socket.OPEN) return;
    try {
      let msg = null;
      try { msg = JSON.parse(data); } catch (e) { /* refused below */ }
      const act = msg && typeof msg === 'object' && Object.hasOwn(handlers, msg.t) && handlers[msg.t];
      if (!act) throw new Refused('badmessage');
      await act(socket, msg);
    } catch (e) {
      if (!(e instanceof Refused)) { console.error(e.stack); send(socket, { t: 'error', code: 'server' }); return; }
      send(socket, { t: 'error', code: e.code });
      // Show the player the true position again.
      if (socket.room) send(socket, socket.room.view(socket.room.sideOf(socket.seat)));
    }
  }

  wss.on('connection', socket => {
    Object.assign(socket, { room: null, seat: null, player: null, work: Promise.resolve(), alive: true, windowStart: Date.now(), count: 0 });
    socket.on('pong', () => { socket.alive = true; });
    socket.on('message', data => { socket.alive = true;
      const now = Date.now();
      if (now - socket.windowStart > 10000) { socket.windowStart = now; socket.count = 0; }
      if (++socket.count > LIMITS.messages) { socket.close(1008, 'too many messages'); return; }
      // One at a time and in order, although some of them wait for the database.
      socket.work = socket.work.then(() => onMessage(socket, data));
    });
    socket.on('close', () => { unqueue(socket); detach(socket); });
    socket.on('error', () => socket.terminate());
  });

  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.alive) { socket.terminate(); continue; }
      socket.alive = false;
      socket.ping();
    }
  }, 30000);

  function sweep(now = Date.now()) {
    for (const room of rooms.values()) {
      const life = room.phase === 'waiting' ? LIMITS.waiting : room.phase === 'over' ? LIMITS.over : LIMITS.idle;
      if (now - room.touched < life) continue;
      rooms.delete(room.code);
      for (const seat of room.seats) {
        if (!seat || !seat.socket) continue;
        send(seat.socket, { t: 'error', code: 'noroom' });
        seat.socket.room = seat.socket.seat = null;
      }
    }
  }
  const sweeper = setInterval(sweep, MINUTE);
  function checkTimes(now = Date.now()) {
    for (const room of rooms.values()) if (room.checkTime(now)) { room.touched = now; publish(room); settle(room); }
  }
  const clock = setInterval(() => { checkTimes(); pairUp(); }, 1000);
  const tidy = store && setInterval(() => store.tidy().catch(e => console.error('Tidying failed:', e.message)), 60 * MINUTE);

  function stop() {
    clearInterval(heartbeat);
    clearInterval(sweeper);
    clearInterval(clock);
    clearInterval(tidy);
    queue = []; // a restart is not the players giving up
    for (const socket of wss.clients) socket.close(1012, 'restarting');
    setTimeout(() => { for (const socket of wss.clients) socket.terminate(); }, 2000).unref();
    return new Promise(resolve => server.close(resolve));
  }

  return { server, rooms, sweep, checkTimes, pairUp, stop };
}

module.exports = { createServer, originTest, LIMITS, MATCH };

if (require.main === module) {
  const { PORT, ALLOWED_ORIGINS, DATABASE_URL, GOOGLE_CLIENT_ID, STATS_KEY } = process.env;
  main().catch(e => { console.error('Could not start:', e.message); process.exit(1); });

  async function main() {
    let store = null;
    if (DATABASE_URL && GOOGLE_CLIENT_ID) {
      store = openStore(DATABASE_URL);
      await store.init(); // on failure the process stops and the host starts it again
    } else console.log('Accounts are off: set DATABASE_URL and GOOGLE_CLIENT_ID to turn them on.');
    const statsKey = /^[\w-]{20,100}$/.test(STATS_KEY || '') ? STATS_KEY : null;
    if (!statsKey) console.log('The stats page is off: set STATS_KEY to 20 to 100 letters, digits, - or _.');
    const app = createServer({ allowedOrigins: ALLOWED_ORIGINS, store, clientId: GOOGLE_CLIENT_ID, statsKey });
    const port = Number(PORT) || 8787;
    app.server.listen(port, () => console.log(`Sittuyin server listening on port ${port}`));
    for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => app.stop().then(() => process.exit(0)));
  }
}
