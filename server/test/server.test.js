'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const WebSocket = require('ws');
const { createServer, originTest, LIMITS } = require('../server.js');
const S = require('../../sittuyin/js/engine.js').Sittuyin;

let app, url;
before(async () => {
  app = createServer();
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  url = `ws://127.0.0.1:${app.server.address().port}`;
});
after(() => app.stop());

// A test player: until(fn) resolves with the first message, old or new, that fn accepts.
async function player() {
  const ws = new WebSocket(url), inbox = [], waiting = [];
  const p = {
    ws,
    send: m => { inbox.length = 0; ws.send(JSON.stringify(m)); },
    raw: s => ws.send(s),
    until: fn => new Promise((resolve, reject) => {
      const hit = inbox.find(fn);
      if (hit) { resolve(hit); return; }
      const timer = setTimeout(() => reject(new Error('timed out, last message: ' + JSON.stringify(inbox.at(-1)))), 3000);
      waiting.push(m => fn(m) && (clearTimeout(timer), resolve(m), true));
    }),
    state: (fn = () => true) => p.until(m => m.t === 'state' && fn(m)),
    error: code => p.until(m => m.t === 'error' && m.code === code)
  };
  ws.on('message', d => {
    const m = JSON.parse(d);
    if (m.t === 'state') p.last = m;
    if (m.t === 'seat') p.seat = m;
    inbox.push(m);
    for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i](m)) waiting.splice(i, 1);
  });
  await new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
  return p;
}
const army = (side, i = 0) => S.templateSquares(side, i).map(p => [p.type, p.sq]);

async function startGame() {
  const red = await player(), black = await player();
  red.send({ t: 'create', side: 0 });
  const { code } = await red.state(m => m.phase === 'waiting');
  black.send({ t: 'join', code: code.toLowerCase() });
  await Promise.all([red.state(m => m.phase === 'setup'), black.state(m => m.phase === 'setup' && m.side === 1)]);
  return { red, black, code };
}
async function startPlay() {
  const g = await startGame();
  g.red.send({ t: 'setup', pieces: army(0) });
  await g.black.state(m => m.setupSide === 1);
  g.black.send({ t: 'setup', pieces: army(1) });
  await Promise.all([g.red.state(m => m.phase === 'play'), g.black.state(m => m.phase === 'play')]);
  return g;
}
const position = st => {
  const pos = new S.Position(st.start, 0);
  for (const m of st.moves) S.make(pos, m);
  return pos;
};

test('two players can play random games to the end', async () => {
  const limit = LIMITS.messages;
  LIMITS.messages = Infinity;
  try {
    for (let n = 0; n < 3; n++) {
      const { red, black } = await startPlay();
      const players = [red, black];
      let st = red.last;
      while (st.phase === 'play') {
        const side = st.moves.length % 2, legal = S.legalMoves(position(st)), ply = st.moves.length;
        players[side].send({ t: 'move', m: legal[Math.floor(Math.random() * legal.length)], ply });
        const seen = await Promise.all(players.map(p => p.state(m => m.moves.length === ply + 1)));
        assert.deepEqual(seen[0].moves, seen[1].moves);
        st = seen[0];
      }
      assert.ok(st.result.why);
      players.forEach(p => p.ws.close());
    }
  } finally { LIMITS.messages = limit; }
});

test('refuses bad arrangements, illegal moves and moves out of turn', async () => {
  const { red, black } = await startGame();
  black.send({ t: 'setup', pieces: army(1) });
  await black.error('notyourturn');
  const front = army(0); front[0] = [S.K, S.sqFrom('a4')];
  const twoKings = army(0); twoKings[1] = [S.K, twoKings[1][1]];
  const stacked = army(0); stacked[2] = [stacked[2][0], stacked[3][1]];
  const chariotUp = army(0); chariotUp[7] = [S.R, S.sqFrom('a2')];
  for (const pieces of [front, twoKings, stacked, chariotUp, army(0).slice(1), 'x', [null], null]) {
    red.send({ t: 'setup', pieces });
    await red.error('badsetup');
  }
  red.send({ t: 'setup', pieces: army(0) });
  await black.state(m => m.setupSide === 1);
  black.send({ t: 'setup', pieces: army(1) });
  await red.state(m => m.phase === 'play');
  const m = S.legalMoves(position(red.last))[0];
  black.send({ t: 'move', m, ply: 0 });
  await black.error('notyourturn');
  red.send({ t: 'move', m: S.mv(0, 63), ply: 0 });
  await red.error('badmove');
  red.send({ t: 'move', m, ply: 0 });
  await red.state(s => s.moves.length === 1);
  red.send({ t: 'move', m, ply: 0 });
  await red.error('notyourturn');
  assert.equal(red.last.moves.length, 1);
});

test('a player who loses the connection comes back to the same game', async () => {
  const { red, black, code } = await startPlay();
  red.send({ t: 'move', m: S.legalMoves(position(red.last))[0], ply: 0 });
  await black.state(m => m.moves.length === 1);
  black.ws.terminate();
  await red.state(m => !m.online[1]);
  const back = await player();
  back.send({ t: 'resume', code, token: 'wrong' });
  await back.error('noroom');
  back.send({ t: 'resume', code, token: black.seat.token });
  const st = await back.state();
  assert.equal(st.side, 1);
  assert.equal(st.moves.length, 1);
  await red.state(m => m.online[1]);
  // The same seat opened elsewhere closes the older connection.
  const closed = new Promise(r => back.ws.on('close', r));
  const third = await player();
  third.send({ t: 'resume', code, token: black.seat.token });
  assert.equal(await closed, 4001);
  assert.deepEqual((await third.state()).online, [true, true]);
});

test('never shows a player the other seat\'s token', async () => {
  const { red, black } = await startGame();
  assert.notEqual(red.seat.token, black.seat.token);
  assert.ok(!JSON.stringify(red.last).includes(black.seat.token));
});

test('draw offers, resigning and playing again with sides swapped', async () => {
  const { red, black, code } = await startPlay();
  red.send({ t: 'draw' });
  await black.state(m => m.draw === 0);
  black.send({ t: 'decline' });
  await red.state(m => m.draw === -1);
  black.send({ t: 'draw' });
  await red.state(m => m.draw === 1);
  red.send({ t: 'draw' });
  const over = await black.state(m => m.phase === 'over');
  assert.deepEqual(over.result, { winner: -1, why: 'drawAgreed' });
  red.send({ t: 'again' });
  await black.state(m => m.again[0]);
  black.send({ t: 'again' });
  const next = await red.state(m => m.gameNo === 2);
  assert.equal(next.side, 1);
  assert.equal(next.code, code);
  assert.equal(next.phase, 'setup');
  red.send({ t: 'resign' });
  assert.deepEqual((await black.state(m => m.phase === 'over')).result, { winner: 0, why: 'byResign' });
});

test('a third player cannot join, and a cancelled invitation is gone', async () => {
  const { code } = await startGame();
  const third = await player();
  third.send({ t: 'join', code });
  await third.error('full');
  third.send({ t: 'create' });
  const own = await third.state();
  third.send({ t: 'join', code: own.code });
  await third.error('full');
  third.send({ t: 'leave' });
  const fourth = await player();
  await new Promise(r => setTimeout(r, 50));
  fourth.send({ t: 'join', code: own.code });
  await fourth.error('noroom');
});

test('survives nonsense and cuts off floods', async () => {
  const p = await player();
  for (const s of ['', 'null', '[]', '{"t":"constructor"}', '{"t":"__proto__"}', '{bad']) p.raw(s);
  await p.error('badmessage');
  p.send({ t: 'move', m: 1, ply: 0 });
  await p.error('noroom');
  const closed = new Promise(r => p.ws.on('close', r));
  for (let i = 0; i < 60; i++) p.raw('{"t":"ping"}');
  assert.equal(await closed, 1008);
});

test('old rooms are removed', async () => {
  const p = await player();
  p.send({ t: 'create' });
  const { code } = await p.state();
  app.sweep(Date.now() + LIMITS.waiting + 1000);
  await p.error('noroom');
  assert.ok(!app.rooms.has(code));
});

test('allowed sites', () => {
  const ok = originTest('https://sittuyin.org, https://*.vercel.app/');
  assert.ok(ok('https://sittuyin.org'));
  assert.ok(ok('https://sittuyin-git-staging.vercel.app'));
  assert.ok(!ok('https://evil.example/.vercel.app'));
  assert.ok(!ok('https://sittuyin.org.evil.example'));
  assert.ok(!ok(undefined));
  assert.ok(originTest('')(undefined));
});

test('noWinner knows the endings neither side can win', () => {
  const game = (pieces, half = 0) => {
    const b = new Int8Array(64);
    for (const [side, type, sq] of pieces) b[S.sqFrom(sq)] = S.pc(side, S[type]);
    const pos = new S.Position(b, 0);
    return { pos, keys: [pos.key()], half, count: null };
  };
  const kings = [[0, 'K', 'e2'], [1, 'K', 'd6']];
  const ask = (pieces, half) => S.noWinner(game(kings.concat(pieces), half));
  for (const type of ['G', 'N', 'P']) for (const side of [0, 1]) assert.equal(ask([[side, type, 'a4']]).sure, true);
  assert.equal(ask([[0, 'E', 'a4']]), null, 'waits until things are quiet');
  assert.equal(ask([[0, 'E', 'a4']], 8).sure, false);
  assert.equal(ask([[0, 'N', 'a4'], [1, 'G', 'h5']], 8).key, 'N-G');
  assert.equal(ask([[1, 'N', 'a4'], [1, 'N', 'h5']], 8).key, '-NN');
  assert.equal(ask([[0, 'P', 'c4'], [1, 'E', 'h5']], 8).sure, false);
  assert.equal(ask([[0, 'N', 'a4'], [1, 'R', 'h5']], 50), null, 'the chariot often wins');
  assert.equal(ask([[0, 'R', 'a4']], 50), null);
  assert.equal(ask([[0, 'G', 'a4'], [0, 'E', 'h5']], 50), null);
  assert.equal(S.noWinner(game(S.templateSquares(0, 0).map(p => [0, ' KGENRP'[p.type], S.sqName(p.sq)]), 50)), null);
});
