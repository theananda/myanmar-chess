/* Daily totals for the owner's stats page: plain counts such as "random games
 * started on this day". No player, room or address is ever part of a name.
 *
 *   start.<kind>          games begun; kind is random or friend
 *   hour.<00-23>          the same games by the hour they began
 *   end.<kind>.<how>      mate, resign, time, left or draw
 *   won.<who>             red, black or draw, full games only
 *   full, moves           full games, and the moves of both players in them
 *   timed, seconds        full games with a clock, and how long they took
 *   wait.matched, wait.seconds   players who got a random opponent, and their waiting
 *   wait.gaveup           players who stopped waiting or lost the connection
 *   account.new, account.deleted
 *
 * Sent by the app, as these happen on the player's device (counts.js):
 *   day.new, day.old             devices that opened the app that day, at www.sittuyin.org and at the
 *                                old GitHub Pages address
 *   move.start, move.done        players who left the old address, and who added their progress at the new one
 *   page.learn, page.puzzles     the lessons or puzzles screen opened
 *   ai.start.<level>             games against the computer; easy, medium or hard
 *   ai.end.<level>.<result>      win, loss or draw for the player
 *   lesson.open, lesson.done     lessons opened and finished
 *   puzzle.tried, puzzle.solved, puzzle.shown   puzzles with a move tried, solved, or given up
 *   item.lesson.done.<number>, item.puzzle.solved.<id> ...   the same for each lesson and puzzle
 *
 * Days and hours are in Myanmar time.
 */
'use strict';
const { XP } = require('./room.js');

const OFFSET = 6.5 * 60 * 60 * 1000;
const local = now => new Date(now + OFFSET).toISOString(); // Myanmar has no daylight saving
const dayOf = now => local(now).slice(0, 10);
const hourOf = now => local(now).slice(11, 13);
const HOW = { byMate: 'mate', byResign: 'resign', byTime: 'time', byLeft: 'left' };

// What the app may send. A lesson or puzzle is counted in the day's total and by itself.
const FROM_APP = /^(?:day\.(?:new|old)|move\.(?:start|done)|page\.(?:learn|puzzles)|ai\.start\.(?:easy|medium|hard)|ai\.end\.(?:easy|medium|hard)\.(?:win|loss|draw))$/;
const ITEM = /^(lesson\.(?:open|done))\.(?:0|[1-9]\d{0,2})$|^(puzzle\.(?:tried|solved|shown))\.[\w-]{1,24}$/;
const MAX_NAMES = 50, MAX_COUNT = 100; // in one message
const MAX_ITEMS = 2000; // different lesson and puzzle names in a day, against made-up ones

// Returns null when the message is not one the app sends.
function cleanCounts(sent) {
  if (!sent || typeof sent !== 'object' || Array.isArray(sent)) return null;
  const list = Object.entries(sent), out = {};
  if (!list.length || list.length > MAX_NAMES) return null;
  for (const [name, n] of list) {
    if (!Number.isInteger(n) || n < 1 || n > MAX_COUNT) return null;
    const item = ITEM.exec(name);
    if (!item && !FROM_APP.test(name)) return null;
    if (item) { const all = item[1] || item[2]; out[all] = (out[all] || 0) + n; }
    out[item ? 'item.' + name : name] = n;
  }
  return out;
}

function createTotals(store) {
  let itemDay = '', items = new Set();
  // Counting must never hold up or break a game, so failures are only logged.
  const add = (counts, now = Date.now()) => {
    if (store) store.count(dayOf(now), counts).catch(e => console.error('Totals not saved:', e.message));
  };
  const kind = room => (room.matched ? 'random' : 'friend');
  return {
    started: room => {
      const now = Date.now();
      add({ ['start.' + kind(room)]: 1, ['hour.' + hourOf(now)]: 1 }, now);
    },
    finished(room) {
      const { winner, why } = room.result;
      const counts = { [`end.${kind(room)}.${winner < 0 ? 'draw' : HOW[why]}`]: 1 };
      // Games given up early would only blur the averages.
      if (room.moves.length >= XP.minMoves) {
        counts['won.' + (winner < 0 ? 'draw' : winner ? 'black' : 'red')] = 1;
        counts.full = 1;
        counts.moves = room.moves.length;
        if (room.minutes) {
          counts.timed = 1;
          counts.seconds = Math.round((Date.now() - room.startedAt) / 1000);
        }
      }
      add(counts);
    },
    matched: waits => add({ 'wait.matched': waits.length, 'wait.seconds': Math.round(waits.reduce((a, b) => a + b, 0) / 1000) }),
    gaveUp: () => add({ 'wait.gaveup': 1 }),
    accountMade: () => add({ 'account.new': 1 }),
    accountDeleted: () => add({ 'account.deleted': 1 }),
    fromApp(counts) {
      const now = Date.now();
      if (dayOf(now) !== itemDay) { itemDay = dayOf(now); items = new Set(); }
      for (const name in counts) {
        if (!name.startsWith('item.') || items.has(name)) continue;
        if (items.size < MAX_ITEMS) items.add(name); else delete counts[name];
      }
      add(counts, now);
    }
  };
}

module.exports = { createTotals, cleanCounts, dayOf, hourOf };
