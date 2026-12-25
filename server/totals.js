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
 * Days and hours are in Myanmar time.
 */
'use strict';
const { XP } = require('./room.js');

const OFFSET = 6.5 * 60 * 60 * 1000;
const local = now => new Date(now + OFFSET).toISOString(); // Myanmar has no daylight saving
const dayOf = now => local(now).slice(0, 10);
const hourOf = now => local(now).slice(11, 13);
const HOW = { byMate: 'mate', byResign: 'resign', byTime: 'time', byLeft: 'left' };

function createTotals(store) {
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
    accountDeleted: () => add({ 'account.deleted': 1 })
  };
}

module.exports = { createTotals, dayOf, hourOf };
