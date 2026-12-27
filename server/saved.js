/* What a signed-in player's devices save with the account: finished lessons,
 * solved puzzles and past games. Everything here comes from a browser, so each
 * record is rebuilt from the fields the app uses, and nothing else is kept. */
'use strict';

// Every game is kept. The limit is far above what a person plays, and only stops
// a broken or hostile client from filling the database.
const GAMES_KEPT = 20000;
const OLD_APP = 100; // the app up to v120 kept this many, and sends "have"
const MAX_SENT = 100, MAX_ASKED = 200; // games in one message
const MAX_LESSONS = 200, MAX_PUZZLES = 1000, MAX_MOVES = 2000;
const DAY = 864e5;

const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const listOf = (v, max, ok) => Array.isArray(v) && v.length <= max && v.every(ok);
const WORD = /^[A-Za-z][A-Za-z0-9]{0,23}$/; // a key of the app's texts, such as byMate
const PUZZLE = /^[\w-]{1,24}$/;
const GAME_ID = /^[\w-]{1,40}$/;
const word = v => typeof v === 'string' && WORD.test(v);
const gameId = v => typeof v === 'string' && GAME_ID.test(v);

function cleanGame(g, now) {
  if (!g || typeof g !== 'object' || !gameId(g.id) || !whole(g.at, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!['ai', 'pvp', 'online'].includes(g.mode) || !whole(g.side, -1, 1)) return null;
  if (!listOf(g.start, 64, p => whole(p, -128, 127)) || g.start.length !== 64) return null;
  if (!listOf(g.moves, MAX_MOVES, m => whole(m, 0, 0xffff)) || !g.moves.length) return null;
  const r = g.result;
  if (!r || !whole(r.winner, -1, 1) || !word(r.why)) return null;
  const out = { id: g.id, at: Math.min(g.at, now + DAY), mode: g.mode, side: g.side, start: g.start, moves: g.moves, result: { winner: r.winner, why: r.why } };
  if (g.mode === 'ai') { if (!word(g.level)) return null; out.level = g.level; }
  if (g.mode === 'online') {
    if (typeof g.name === 'string' && g.name) out.name = [...g.name].slice(0, 24).join('').replace(/\0/g, '');
    if (whole(g.xp, 1, 1000)) out.xp = g.xp;
  }
  return out;
}

// Returns null when the message is not one the app sends. A damaged game is only
// left out, so that it cannot hold up the others.
function cleanSaved(msg, now = Date.now()) {
  const { lessons = [], puzzles = [], games = [], have = null, removed = [], clear = false, owner = null, rev = null, count = null } = msg;
  if (!listOf(lessons, MAX_LESSONS, v => whole(v, 0, MAX_LESSONS - 1))) return null;
  if (!listOf(puzzles, MAX_PUZZLES, v => typeof v === 'string' && PUZZLE.test(v))) return null;
  if ((have !== null && !listOf(have, 2 * OLD_APP, gameId)) || !listOf(removed, 1000, gameId)) return null;
  if (!Array.isArray(games) || games.length > MAX_SENT || (owner !== null && typeof owner !== 'string')) return null;
  const good = new Map();
  for (const g of games) { const c = cleanGame(g, now); if (c) good.set(c.id, c); }
  return { lessons, puzzles, games: [...good.values()], have, removed, clear: clear === true, owner, rev, count };
}

// The ids of a request for games, or null.
const cleanIds = msg => (listOf(msg.ids, MAX_ASKED, gameId) ? msg.ids : null);

const union = (a, b, max) => [...new Set([...a, ...b])].slice(0, max);
const mergeLessons = (a, b) => union(a, b, MAX_LESSONS);
const mergePuzzles = (a, b) => union(a, b, MAX_PUZZLES);

module.exports = { cleanSaved, cleanIds, mergeLessons, mergePuzzles, GAMES_KEPT, OLD_APP };
