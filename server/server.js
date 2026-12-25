/* Sittuyin online: WebSocket server for two-player rooms.
 *
 * Environment:
 *   PORT             port to listen on (Railway sets it), default 8787
 *   ALLOWED_ORIGINS  comma-separated sites that may connect, * matches any
 *                    part of a name, e.g. https://sittuyin.org,https://*.vercel.app
 *                    Leave empty to allow every site (local work only).
 *
 * Rooms are kept in memory, so a restart ends the games in progress.
 */
'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const { WebSocketServer } = require('ws');
const { Room, Refused } = require('./room.js');

const MINUTE = 60 * 1000;
const LIMITS = {
  rooms: 5000,
  waiting: 60 * MINUTE, // nobody joined
  idle: 24 * 60 * MINUTE, // nothing happened in a started game
  over: 30 * MINUTE, // finished
  messages: 30, // per socket, per 10 seconds
  buffered: 256 * 1024
};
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

  const server = http.createServer((req, res) => {
    const ok = req.url === '/health';
    res.writeHead(ok ? 200 : 404, { 'content-type': 'application/json' });
    res.end(JSON.stringify(ok ? { ok: true, rooms: rooms.size } : { error: 'not found' }));
  });
  const wss = new WebSocketServer({ server, maxPayload: 4096, verifyClient: info => allowed(info.origin) });

  const send = (socket, msg) => {
    if (!socket || socket.readyState !== socket.OPEN) return;
    if (socket.bufferedAmount > LIMITS.buffered) { socket.terminate(); return; }
    socket.send(JSON.stringify(msg));
  };
  const publish = room => room.seats.forEach((seat, side) => { if (seat) send(seat.socket, room.view(side)); });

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
  };

  const handlers = {
    ping: socket => send(socket, { t: 'pong' }),
    create(socket, msg) {
      if (rooms.size >= LIMITS.rooms) throw new Refused('busy');
      const side = msg.side === 0 || msg.side === 1 ? msg.side : crypto.randomInt(2);
      const room = new Room(newCode(), side);
      rooms.set(room.code, room);
      attach(socket, room, room.seats[side]);
    },
    join(socket, msg) {
      const room = findRoom(msg.code);
      if (socket.room === room) throw new Refused('full');
      const seat = room.join();
      room.touched = Date.now();
      attach(socket, room, seat);
    },
    resume(socket, msg) {
      const room = findRoom(msg.code), seat = room.seatFor(msg.token);
      if (!seat) throw new Refused('noroom');
      attach(socket, room, seat);
    },
    // Cancel an invitation. A started game is given up with "resign" instead.
    leave(socket) {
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

  function onMessage(socket, data) {
    const now = Date.now();
    if (now - socket.windowStart > 10000) { socket.windowStart = now; socket.count = 0; }
    if (++socket.count > LIMITS.messages) { socket.close(1008, 'too many messages'); return; }
    try {
      let msg = null;
      try { msg = JSON.parse(data); } catch (e) { /* refused below */ }
      const act = msg && typeof msg === 'object' && Object.hasOwn(handlers, msg.t) && handlers[msg.t];
      if (!act) throw new Refused('badmessage');
      act(socket, msg);
    } catch (e) {
      if (!(e instanceof Refused)) { console.error(e); send(socket, { t: 'error', code: 'server' }); return; }
      send(socket, { t: 'error', code: e.code });
      // Show the player the true position again.
      if (socket.room) send(socket, socket.room.view(socket.room.sideOf(socket.seat)));
    }
  }

  wss.on('connection', socket => {
    Object.assign(socket, { room: null, seat: null, alive: true, windowStart: Date.now(), count: 0 });
    socket.on('pong', () => { socket.alive = true; });
    socket.on('message', data => { socket.alive = true; onMessage(socket, data); });
    socket.on('close', () => detach(socket));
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

  function stop() {
    clearInterval(heartbeat);
    clearInterval(sweeper);
    for (const socket of wss.clients) socket.close(1012, 'restarting');
    setTimeout(() => { for (const socket of wss.clients) socket.terminate(); }, 2000).unref();
    return new Promise(resolve => server.close(resolve));
  }

  return { server, rooms, sweep, stop };
}

module.exports = { createServer, originTest, LIMITS };

if (require.main === module) {
  const app = createServer({ allowedOrigins: process.env.ALLOWED_ORIGINS });
  const port = Number(process.env.PORT) || 8787;
  app.server.listen(port, () => console.log(`Sittuyin server listening on port ${port}`));
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => app.stop().then(() => process.exit(0)));
}
