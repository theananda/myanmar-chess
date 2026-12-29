'use strict';
/* Runs against the in-memory store, and against Postgres too when
 * TEST_DATABASE_URL points at an empty test database. */
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const WebSocket = require('ws');
const { createServer, MATCH } = require('../server.js');
const { cleanName } = require('../accounts.js');
const { openStore } = require('../store.js');
const { dayOf, hourOf } = require('../totals.js');
const { TIMES, XP } = require('../room.js');
const S = require('../../sittuyin/js/engine.js').Sittuyin;

const SITE = 'https://sittuyin.org';
const KEY = 'test-key-that-is-long-enough';
const army = side => S.templateSquares(side, 0).map(p => [p.type, p.sq]);
const urls = ['memory', process.env.TEST_DATABASE_URL].filter(Boolean);

for (const dbUrl of urls) describe(dbUrl === 'memory' ? 'memory' : 'postgres', () => {
  let app, store, port;
  before(async () => {
    store = openStore(dbUrl);
    await store.init();
    await store.init(); // starting again on an existing database is fine
    app = createServer({
      store, clientId: 'client-id', allowedOrigins: SITE, statsKey: KEY,
      verifyGoogle: async c => { if (!c.startsWith('ok-')) throw new Error('bad'); return c + dbUrl.length; }
    });
    await new Promise(r => app.server.listen(0, '127.0.0.1', r));
    port = app.server.address().port;
  });
  after(async () => { await app.stop(); await store.close(); });

  async function http(method, path, { token, body, origin = SITE } = {}) {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      method, headers: { origin, ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body)
    });
    return { status: res.status, cors: res.headers.get('access-control-allow-origin'), ...(await res.json()) };
  }
  const signIn = async who => (await http('POST', '/signin', { body: { credential: 'ok-' + who } })).token;

  async function connect(first) {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`, { origin: SITE });
    const p = { ws, all: [], send: m => ws.send(JSON.stringify(m)) };
    ws.on('message', d => { const m = JSON.parse(d); p.all.push(m); if (m.t === 'state') p.last = m; });
    p.until = async fn => {
      for (let i = 0; i < 300; i++) { const v = fn(p); if (v) return v; await new Promise(r => setTimeout(r, 10)); }
      throw new Error('timed out: ' + JSON.stringify(p.all.at(-1)));
    };
    p.state = fn => p.until(() => p.last && fn(p.last) && p.last);
    p.got = (t, code) => p.until(() => p.all.find(m => m.t === t && (!code || m.code === code)));
    await new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
    if (first) p.send(first);
    return p;
  }
  async function matched(a, b) {
    const one = await connect({ t: 'match', session: a });
    await one.got('queued');
    const two = await connect({ t: 'match', session: b });
    await Promise.all([one.state(s => s.phase === 'setup'), two.state(s => s.phase === 'setup')]);
    const [red, black] = one.last.side === 0 ? [one, two] : [two, one];
    return { one, two, red, black };
  }
  async function play(g, plies) {
    g.red.send({ t: 'setup', pieces: army(0) });
    await g.black.state(s => s.setupSide === 1);
    g.black.send({ t: 'setup', pieces: army(1) });
    await g.red.state(s => s.phase === 'play');
    for (let i = 0; i < plies; i++) {
      const p = i % 2 ? g.black : g.red;
      await p.state(s => s.moves.length === i);
      const pos = new S.Position(p.last.start, 0);
      p.last.moves.forEach(m => S.make(pos, m));
      // quiet moves keep the game going
      const m = S.legalMoves(pos).find(x => !pos.b[S.mTo(x)] && S.typeOf(pos.b[S.mFrom(x)]) !== S.P);
      p.send({ t: 'move', m, ply: i });
      await p.state(s => s.moves.length === i + 1);
    }
  }
  const xp = async token => (await http('GET', '/info', { token })).player.xp;

  test('signing in, coming back, nickname and signing out', async () => {
    assert.deepEqual(await http('GET', '/info'), { status: 200, cors: SITE, google: 'client-id', player: null });
    assert.equal((await http('POST', '/signin', { body: { credential: 'forged' } })).error, 'google');
    const a = await signIn('ann'), again = await signIn('ann');
    assert.notEqual(a, again);
    const { player } = await http('GET', '/info', { token: a });
    assert.match(player.name, /^Player \d{4}$/);
    assert.deepEqual(Object.keys(player).sort(), ['name', 'xp']);
    assert.equal((await http('PATCH', '/account', { token: a, body: { name: '  မောင်  ဘ ' } })).player.name, 'မောင် ဘ');
    assert.equal((await http('GET', '/info', { token: again })).player.name, 'မောင် ဘ');
    for (const name of ['<b>x</b>', 'a', '', null, 'x'.repeat(25), 'a\u202Eb'])
      assert.equal((await http('PATCH', '/account', { token: a, body: { name } })).error, 'badname');
    await http('POST', '/signout', { token: a });
    assert.equal((await http('GET', '/info', { token: a })).player, null);
    assert.equal((await http('PATCH', '/account', { token: a, body: { name: 'Ann' } })).status, 401);
    assert.ok((await http('GET', '/info', { token: again })).player);
  });

  test('other sites are refused', async () => {
    const r = await http('GET', '/info', { origin: 'https://evil.example' });
    assert.equal(r.status, 403);
    assert.equal(r.cors, null);
  });

  test('matching needs an account and never pairs a player with themselves', async () => {
    const guest = await connect({ t: 'match' });
    await guest.got('error', 'signin');
    const a = await signIn('solo');
    const one = await connect({ t: 'match', session: a });
    await one.got('queued');
    const two = await connect({ t: 'match', session: a });
    await two.got('queued');
    two.ws.close();
    one.ws.close();
    await new Promise(r => setTimeout(r, 50));
    const other = await connect({ t: 'match', session: await signIn('late') });
    await other.got('queued'); // nobody left waiting
    other.send({ t: 'leave' });
  });

  test('the nearest level is matched first, and anyone after a wait', async () => {
    const waiting = async (name, points) => {
      const session = await signIn(name), id = (await store.playerFor(session)).id;
      await store.addXp(id, points);
      return connect({ t: 'match', session });
    };
    const expert = await waiting('expert', 5000); // level 11
    await expert.got('queued');
    const middle = await waiting('middle', 450); // level 4
    await middle.got('queued');
    const beginner = await waiting('beginner', 0);
    await beginner.got('queued'); // too far from both for now
    const near = await waiting('near', 600);
    await near.state(s => s.phase === 'setup');
    assert.equal(near.last.code, (await middle.state(s => s.phase === 'setup')).code);
    app.pairUp(Date.now() + MATCH.anyoneAfter - 2000);
    assert.ok(!expert.last);
    app.pairUp(Date.now() + MATCH.anyoneAfter + 1000);
    assert.equal((await expert.state(() => true)).code, (await beginner.state(() => true)).code);
  });

  test('a matched game gives XP once and shows both nicknames', async () => {
    const a = await signIn('red'), b = await signIn('blue');
    const g = await matched(a, b);
    assert.ok(g.one.last.players.every(p => p.name && p.xp === 0));
    assert.ok(!JSON.stringify(g.one.last).includes('"id"'));
    assert.ok(g.one.last.arrangeLeft > TIMES.setup - 5000);
    await play(g, XP.minMoves);
    g.one.send({ t: 'resign' });
    await g.two.state(s => s.gained === XP.win);
    await g.one.state(s => s.gained === XP.loss);
    assert.equal(await xp(b), XP.win);
    assert.equal(await xp(a), XP.loss);
    g.one.send({ t: 'draw' });
    g.one.send({ t: 'again' });
    g.two.send({ t: 'again' });
    await g.one.state(s => s.gameNo === 2 && s.gained === 0);
    assert.equal(await xp(b), XP.win);
    g.one.send({ t: 'resign' });
    await g.two.state(s => s.phase === 'over');
    assert.equal(await xp(b), XP.win, 'a game with no moves gives nothing');
  });

  test('running out of time loses', async () => {
    const a = await signIn('slow'), b = await signIn('fast');
    const g = await matched(a, b);
    await play(g, XP.minMoves);
    const [red, black] = g.red.last.times; // both got time back for their moves
    assert.ok(red > 10 * 60000 && red <= 10 * 60000 + 5 * TIMES.perMove && black > 10 * 60000);
    app.checkTimes(Date.now() + red - 2000);
    assert.equal(g.red.last.phase, 'play');
    app.checkTimes(Date.now() + red + 1000);
    const over = await g.black.state(s => s.gained);
    assert.deepEqual(over.result, { winner: 1, why: 'byTime' });
    assert.equal(over.times[0], 0);
    await g.red.state(s => s.gained === XP.loss);
  });

  test('leaving a matched game loses it and gives the leaver no XP', async () => {
    const a = await signIn('leaver'), b = await signIn('stayer');
    const g = await matched(a, b);
    await play(g, XP.minMoves);
    g.one.ws.terminate();
    await g.two.state(s => !s.online[1 - s.side]);
    app.checkTimes(Date.now() + TIMES.away - 5000);
    assert.equal(g.two.last.phase, 'play');
    app.checkTimes(Date.now() + TIMES.away + 1000);
    const st = await g.two.state(s => s.gained === XP.win);
    assert.deepEqual(st.result, { winner: st.side, why: 'byLeft' });
    assert.equal(await xp(a), 0);
  });

  test('friend games without a clock have no timer and give no XP', async () => {
    const a = await signIn('host');
    const host = await connect({ t: 'create', side: 0, session: a });
    const { code } = await host.state(() => true);
    const guest = await connect({ t: 'join', code });
    await guest.state(s => s.phase === 'setup');
    assert.equal(guest.last.players[1], null);
    assert.ok(guest.last.players[0].name);
    assert.equal(guest.last.times, null);
    assert.equal(guest.last.arrangeLeft, null);
    await play({ red: host, black: guest }, XP.minMoves);
    guest.send({ t: 'resign' });
    await host.state(s => s.phase === 'over');
    assert.equal(await xp(a), 0);
  });

  test('a friend game can have a clock', async () => {
    const host = await connect({ t: 'create', side: 0, minutes: 5 });
    const { code } = await host.state(() => true);
    const guest = await connect({ t: 'join', code });
    await guest.state(s => s.phase === 'setup');
    assert.deepEqual(guest.last.times, [300000, 300000]);
    await play({ red: host, black: guest }, 1);
    app.checkTimes(Date.now() + 301000);
    assert.deepEqual((await host.state(s => s.phase === 'over')).result, { winner: 0, why: 'byTime' });
    const odd = await connect({ t: 'create', minutes: 1e9 });
    assert.equal((await odd.state(() => true)).minutes, 0);
  });

  // What the totals gained while fn ran.
  async function counted(fn) {
    const read = async () => {
      await new Promise(r => setTimeout(r, 100)); // totals are written in the background
      return Object.values((await http('GET', '/stats', { token: KEY })).days)
        .reduce((sum, day) => { for (const k in day) sum[k] = (sum[k] || 0) + day[k]; return sum; }, {});
    };
    const was = await read();
    await fn();
    const now = await read(), diff = {};
    for (const k in now) if (now[k] !== (was[k] || 0)) diff[k] = now[k] - (was[k] || 0);
    return diff;
  }
  const noHour = c => Object.fromEntries(Object.entries(c).filter(([k]) => !k.startsWith('hour.') && !/seconds$/.test(k)));

  test('the stats need the key', async () => {
    for (const token of [undefined, KEY + 'x', await signIn('nosy')]) {
      const r = await http('GET', '/stats', { token });
      assert.equal(r.status, 401);
      assert.equal(r.days, undefined);
    }
    assert.equal((await http('GET', '/stats', { token: KEY, origin: 'https://evil.example' })).status, 403);
    const r = await http('GET', '/stats?days=7', { token: KEY });
    assert.equal(r.status, 200);
    assert.equal((Date.parse(r.today) - Date.parse(r.since)) / 864e5, 6);
    assert.ok(r.levels[1] > 0);
    assert.deepEqual(Object.keys(r.live), ['games', 'waiting']);
  });

  test('the app can count what is used without an account', async () => {
    const send = body => http('POST', '/count', { body });
    const c = await counted(async () => {
      assert.equal((await send({ counts: { 'day.old': 1, 'move.start': 1, 'page.learn': 2, 'ai.start.easy': 1, 'ai.end.easy.win': 1, 'lesson.done.3': 1, 'lesson.done.4': 2, 'puzzle.solved.k106-107': 1 } })).status, 200);
      const many = Object.fromEntries(Array.from({ length: 51 }, (_, i) => ['lesson.open.' + i, 1]));
      for (const counts of [undefined, null, [], {}, many, { 'start.random': 1 }, { 'account.new': 1 }, { 'page.learn': 0 }, { 'page.learn': 1e6 }, { 'page.learn': '1' }, { 'item.lesson.done.3': 1 }, { 'lesson.done.x': 1 }, { 'puzzle.solved.<b>': 1 }, { 'page.learn': 1, bad: 1 }])
        assert.equal((await send({ counts })).status, 400);
      for (let i = 0; i < 2; i++) assert.equal((await send({ id: 'same-message', counts: { 'move.done': 1 } })).status, 200);
      assert.equal((await send({ id: '<b>', counts: { 'move.done': 1 } })).status, 400);
      assert.equal((await http('POST', '/count', { body: { counts: { 'page.learn': 1 } }, origin: 'https://evil.example' })).status, 403);
    });
    assert.deepEqual(c, { 'day.old': 1, 'move.start': 1, 'move.done': 1, 'page.learn': 2, 'ai.start.easy': 1, 'ai.end.easy.win': 1, 'lesson.done': 3, 'puzzle.solved': 1 });
    assert.deepEqual((await http('GET', '/stats', { token: KEY })).items, { 'lesson.done.3': 1, 'lesson.done.4': 2, 'puzzle.solved.k106-107': 1 });
  });

  test('daily totals count games, waiting and accounts, and name nobody', async () => {
    let c = await counted(async () => {
      const a = await signIn('count-a'), b = await signIn('count-b');
      await signIn('count-a');
      const g = await matched(a, b);
      await play(g, XP.minMoves);
      g.black.send({ t: 'resign' });
      await g.red.state(s => s.phase === 'over');
      const quits = await connect({ t: 'match', session: a });
      await quits.got('queued');
      quits.send({ t: 'match', session: a }); // asking again is not giving up
      quits.send({ t: 'leave' });
      await http('DELETE', '/account', { token: b });
    });
    assert.equal(Object.entries(c).filter(([k]) => k.startsWith('hour.')).reduce((n, [, v]) => n + v, 0), 1);
    assert.deepEqual(noHour(c), {
      'start.random': 1, 'end.random.resign': 1, 'won.red': 1, full: 1, moves: XP.minMoves, timed: 1,
      'wait.matched': 2, 'wait.gaveup': 1, 'account.new': 2, 'account.deleted': 1
    });
    c = await counted(async () => {
      const host = await connect({ t: 'create', side: 0 });
      const { code } = await host.state(() => true);
      const guest = await connect({ t: 'join', code });
      await play({ red: host, black: guest }, 1);
      host.send({ t: 'draw' });
      guest.send({ t: 'draw' });
      await host.state(s => s.phase === 'over');
    });
    assert.deepEqual(noHour(c), { 'start.friend': 1, 'end.friend.draw': 1 }, 'a short game counts only as started and ended');
  });

  const game = (id, at, more) => ({ id, at, mode: 'ai', side: 0, level: 'easy', start: Array(64).fill(0), moves: [100, 200], result: { winner: 0, why: 'byMate' }, ...more });
  const sync = (token, body) => http('POST', '/sync', { token, body });

  test('progress and games come back on another device', async () => {
    const a = await signIn('saver'), b = await signIn('saver'), t = Date.now();
    const first = await sync(a, { lessons: [0, 2], puzzles: ['371-2'], games: [game('d1', t), game('X-1', t + 1, { mode: 'online', name: 'Ko Ko', xp: 30 })] });
    assert.deepEqual(first.ids, ['X-1', 'd1']);
    const second = await sync(b, { owner: first.owner, lessons: [1, 2], games: [game('d2', t + 2)], have: ['d2'] }); // as the app up to v120 did
    assert.deepEqual([second.owner, second.lessons, second.puzzles, second.ids], [first.owner, [0, 2, 1], ['371-2'], ['d2', 'X-1', 'd1']]);
    assert.deepEqual(second.games.map(g => g.id), ['X-1', 'd1']);
    assert.deepEqual(second.games[0], { id: 'X-1', at: t + 1, mode: 'online', side: 0, start: Array(64).fill(0), moves: [100, 200], result: { winner: 0, why: 'byMate' }, name: 'Ko Ko', xp: 30 });
    assert.deepEqual((await sync(a, { removed: ['d1'] })).ids, ['d2', 'X-1']);
    assert.deepEqual((await sync(a, { clear: true, games: [game('d3', t + 3)] })).ids, ['d3'], 'games sent with a clearing are newer than it');
    assert.deepEqual((await sync(b, {})).lessons, [0, 2, 1], 'clearing games leaves the lessons');
  });

  test('a long history is kept, listed only when needed and fetched in parts', async () => {
    const a = await signIn('many'), b = await signIn('many'), t = Date.now() - 1000;
    let r = { rev: null }, count = 0;
    for (let k = 0; k < 3; k++) {
      r = await sync(a, { rev: r.rev, count: count += 100, games: Array.from({ length: 100 }, (_, i) => game(`g${k}-${i}`, t + k * 100 + i)) });
      assert.equal(r.ids?.length, k ? undefined : 100);
    }
    assert.equal((await sync(a, { rev: r.rev, count })).ids, undefined);
    assert.equal((await sync(a, { rev: r.rev, count: 299 })).ids.length, 300, 'a device that lost a game finds out');
    const other = await sync(b, {});
    assert.deepEqual([other.ids.length, other.ids[0], other.games], [300, 'g2-99', undefined]);
    const { games } = await http('POST', '/games', { token: b, body: { ids: ['g0-0', 'g2-99', 'nope'] } });
    assert.deepEqual(games.map(g => g.id).sort(), ['g0-0', 'g2-99']);
    assert.deepEqual((await http('POST', '/games', { token: await signIn('nosy'), body: { ids: ['g0-0'] } })).games, []);
    assert.equal((await http('POST', '/games', { body: { ids: [] } })).error, 'signin');
    assert.equal((await http('POST', '/games', { token: b, body: {} })).error, 'badmessage');
    await sync(b, { removed: ['g0-0'] });
    assert.equal((await sync(a, { rev: r.rev, count })).ids.length, 299, 'and so does one that missed a change');
    const old = await sync(a, { have: ['g2-99'] }); // the app up to v120
    assert.deepEqual([old.ids.length, old.games.length], [100, 99]);
  });

  test('two devices saving at once lose nothing', async () => {
    const a = await signIn('both');
    await Promise.all(Array.from({ length: 8 }, (_, i) => sync(a, { lessons: [i], games: [game('p' + i, Date.now())] })));
    const r = await sync(a, {});
    assert.equal(r.lessons.length, 8);
    assert.equal(r.ids.length, 8);
  });

  test('saved data belongs to one account and is checked', async () => {
    const a = await signIn('mine'), b = await signIn('other');
    const { owner } = await sync(a, { lessons: [5], games: [game('m1', 1)] });
    assert.equal((await sync(b, { owner, lessons: [5] })).error, 'otherplayer');
    const theirs = await sync(b, {});
    assert.deepEqual([theirs.lessons, theirs.ids], [[], []]);
    assert.equal((await sync(null, {})).error, 'signin');
    for (const bad of [{ lessons: ['x'] }, { puzzles: ['<b>'] }, { games: 5 }, { have: [1] }, { removed: 'm1' }])
      assert.equal((await sync(a, bad)).error, 'badmessage');
    const odd = [game('<i>', 1), game('o1', 1, { start: [1] }), game('o2', 1, { result: { winner: 0, why: '<b>' } }), game('o3', 1, { moves: [-1] }), null];
    assert.deepEqual((await sync(a, { games: [...odd, game('fine', 2, { extra: 'x', name: 'x' })] })).ids, ['fine', 'm1']);
    assert.ok(!('extra' in (await http('POST', '/games', { token: a, body: { ids: ['fine'] } })).games[0]));
    assert.equal((await sync(a, { games: [game('big', 1, { note: 'x'.repeat(600000) })] })).error, 'badmessage');
  });

  test('deleting an account removes everything and gives up the game', async () => {
    const a = await signIn('gone'), a2 = await signIn('gone'), b = await signIn('stays');
    await sync(a, { lessons: [1], games: [game('gone1', 1)] });
    const g = await matched(a, b);
    assert.equal((await http('DELETE', '/account', { token: a })).status, 200);
    const st = await g.two.state(s => s.phase === 'over');
    assert.equal(st.result.winner, st.side);
    assert.equal(st.players[1 - st.side], null);
    for (const token of [a, a2]) {
      assert.equal((await http('GET', '/info', { token })).player, null);
      assert.equal((await http('DELETE', '/account', { token })).status, 401);
    }
    if (store.pool) {
      const { rows } = await store.pool.query(`SELECT count(*)::int n FROM sessions s LEFT JOIN players p ON p.id = s.player_id WHERE p.id IS NULL`);
      assert.equal(rows[0].n, 0);
      for (const table of ['progress', 'saved_games'])
        assert.equal((await store.pool.query(`SELECT count(*)::int n FROM ${table} x LEFT JOIN players p ON p.id = x.player_id WHERE p.id IS NULL`)).rows[0].n, 0);
    }
    const back = await signIn('gone');
    assert.equal(await xp(back), 0, 'signing in again starts afresh');
    const { lessons, ids } = await sync(back, {});
    assert.deepEqual([lessons, ids], [[], []]);
  });
});

test('without accounts the server still answers', async () => {
  const app = createServer();
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  assert.deepEqual(await (await fetch(base + '/info')).json(), { google: null, player: null });
  assert.equal((await fetch(base + '/signin', { method: 'POST', body: '{}' })).status, 503);
  await app.stop();
});

test('time runs out against a lone king', () => {
  const b = new Int8Array(64);
  b[0] = S.pc(0, S.K); b[1] = S.pc(0, S.R); b[63] = S.pc(1, S.K);
  assert.equal(S.timeout(new S.Position(b, 0), 0).winner, -1);
  assert.equal(S.timeout(new S.Position(b, 0), 1).winner, 0);
});

test('days and hours are in Myanmar time', () => {
  const now = Date.parse('2026-12-31T17:45:00Z');
  assert.equal(dayOf(now), '2027-01-01');
  assert.equal(hourOf(now), '00');
});

test('nicknames', () => {
  assert.equal(cleanName('Ko Ko_1.'), 'Ko Ko_1.');
  assert.equal(cleanName('ကို\u200Bကို'), 'ကိုကို');
  assert.equal(cleanName('.x'), null);
});
