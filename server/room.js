/* One online game: two seats, the arranging phase, the moves and the result.
 * No network code here. Every move is checked with the app's own rules engine. */
'use strict';
const crypto = require('node:crypto');
const S = require('../sittuyin/js/engine.js').Sittuyin;

class Refused extends Error {
  constructor(code) { super(code); this.code = code; }
}
// Game clock: each player has the same total time, and gets a little back for
// every move. With a clock, arranging the army is timed too.
const MINUTE = 60 * 1000;
const TIMES = { setup: 3 * MINUTE, perMove: 5000, choices: [5, 10, 30], matched: 10, away: 90 * 1000 };
// Matched games between strangers earn XP, and leaving one for too long loses it.
const XP = { win: 30, draw: 15, loss: 10, minMoves: 10 };

const need = (ok, code) => { if (!ok) throw new Refused(code); };

class Room {
  // player: { id, name, xp }, or null for someone who is not signed in
  constructor(code, side, player = null, matched = false, minutes = 0) {
    this.code = code;
    this.matched = matched;
    this.minutes = matched ? TIMES.matched : TIMES.choices.includes(minutes) ? minutes : 0; // 0: no clock
    this.seats = [null, null]; // index = side: 0 Red, 1 Black
    this.gameNo = 0;
    this.phase = 'waiting';
    this.touched = Date.now();
    this.startedAt = 0;
    this.onStart = this.onFinish = null; // called with this room, for the daily totals
    this.clearGame();
    this.takeSeat(side, player);
  }

  clearGame() {
    this.setupSide = 0;
    this.start = S.emptyBoardWithPawns();
    this.game = null;
    this.moves = [];
    this.result = null;
    this.draw = -1;
    this.again = [false, false];
    this.deadline = 0;
    this.turnStart = 0;
    this.left = [this.minutes * MINUTE, this.minutes * MINUTE];
    this.settled = false;
    for (const seat of this.seats) if (seat) seat.gained = 0;
  }

  // Whose turn it is, to arrange or to move.
  get turn() { return this.phase === 'setup' ? this.setupSide : this.phase === 'play' ? this.game.pos.side : -1; }
  startTurn() {
    if (!this.minutes) return;
    this.turnStart = Date.now();
    this.deadline = this.turnStart + (this.phase === 'setup' ? TIMES.setup : this.left[this.turn]);
  }
  // Ends the game if the player to act is out of time, or a matched player has gone.
  checkTime(now = Date.now()) {
    if (this.turn < 0) return false;
    if (this.deadline && now >= this.deadline) {
      if (this.phase === 'play') this.left[this.turn] = 0;
      this.deadline = 0;
      this.finish(S.timeout(this.game && this.game.pos, this.turn));
      return true;
    }
    const gone = this.matched ? this.seats.findIndex(s => !s.socket && s.awaySince && now - s.awaySince >= TIMES.away) : -1;
    if (gone < 0) return false;
    this.finish({ winner: 1 - gone, why: 'byLeft' });
    return true;
  }
  timesNow() {
    if (!this.minutes) return null;
    const left = this.left.slice();
    if (this.phase === 'play') left[this.turn] = Math.max(0, this.deadline - Date.now());
    return left;
  }

  newGame() {
    this.clearGame();
    this.gameNo++;
    this.phase = 'setup';
    this.startedAt = Date.now();
    this.startTurn();
    if (this.onStart) this.onStart(this);
  }

  takeSeat(side, player) {
    const seat = { token: crypto.randomBytes(18).toString('base64url'), socket: null, awaySince: 0, player, gained: 0 };
    this.seats[side] = seat;
    return seat;
  }

  join(player = null) {
    const side = this.seats.indexOf(null);
    need(side >= 0, 'full');
    const seat = this.takeSeat(side, player);
    this.newGame();
    return seat;
  }

  seatFor(token) {
    return this.seats.find(s => s && typeof token === 'string' && s.token === token) || null;
  }
  sideOf(seat) { return this.seats.indexOf(seat); }

  // pieces: eight [type, square] pairs. Red arranges first, then Black.
  setup(side, pieces) {
    need(this.phase === 'setup' && this.setupSide === side, 'notyourturn');
    if (this.checkTime()) return;
    need(Array.isArray(pieces) && pieces.length === S.ARMY.length, 'badsetup');
    const left = S.ARMY.slice(), used = new Set();
    for (const p of pieces) {
      need(Array.isArray(p) && p.length === 2, 'badsetup');
      const [type, sq] = p, i = left.indexOf(type);
      need(i >= 0 && !used.has(sq) && S.setupSquares(side, type).includes(sq), 'badsetup');
      left.splice(i, 1);
      used.add(sq);
    }
    for (const [type, sq] of pieces) this.start[sq] = S.pc(side, type);
    if (side === 0) { this.setupSide = 1; this.startTurn(); return; }
    const pos = new S.Position(this.start, 0);
    this.game = { pos, keys: [pos.key()], half: 0, count: null };
    this.phase = 'play';
    this.startTurn();
    this.finish(S.outcome(this.game));
  }

  // ply: how many moves the player had seen, so a repeated message is harmless.
  move(side, m, ply) {
    need(this.phase === 'play' && this.game.pos.side === side && ply === this.moves.length, 'notyourturn');
    if (this.checkTime()) return;
    need(Number.isInteger(m) && S.legalMoves(this.game.pos).includes(m), 'badmove');
    S.advance(this.game, m);
    this.moves.push(m);
    if (this.minutes) this.left[side] = Math.max(0, this.deadline - Date.now()) + TIMES.perMove;
    this.startTurn();
    if (this.draw === 1 - side) this.draw = -1; // playing on declines the offer
    this.finish(S.outcome(this.game));
  }

  resign(side) {
    need(this.phase === 'play' || this.phase === 'setup', 'notplaying');
    this.finish({ winner: 1 - side, why: 'byResign' });
  }

  offerDraw(side) {
    need(this.phase === 'play', 'notplaying');
    if (this.draw === 1 - side) this.finish({ winner: -1, why: 'drawAgreed' });
    else this.draw = side;
  }
  declineDraw(side) {
    if (this.draw === 1 - side) this.draw = -1;
  }

  finish(result) {
    if (!result) return;
    this.result = result;
    if (this.phase === 'play' && this.deadline) this.left = this.timesNow();
    this.phase = 'over';
    this.draw = -1;
    this.deadline = 0;
    if (this.onFinish) this.onFinish(this);
  }

  // XP to give for a finished game, once: [[seat, points], ...]. Very short
  // games give none, and neither does leaving a game.
  settle() {
    if (!this.matched || this.phase !== 'over' || this.settled) return [];
    this.settled = true;
    if (this.moves.length < XP.minMoves) return [];
    const { winner, why } = this.result;
    return this.seats
      .map((seat, side) => [seat, winner < 0 ? XP.draw : winner === side ? XP.win : why === 'byLeft' ? 0 : XP.loss])
      .filter(([seat, points]) => seat.player && points);
  }

  // Both players must ask. They swap sides for the next game.
  playAgain(side) {
    need(this.phase === 'over', 'notover');
    this.again[side] = true;
    if (!this.again[0] || !this.again[1]) return;
    this.seats.reverse();
    this.newGame();
  }

  view(side) {
    return {
      t: 'state', code: this.code, side, gameNo: this.gameNo, phase: this.phase, setupSide: this.setupSide,
      start: Array.from(this.start), moves: this.moves, result: this.result, draw: this.draw, again: this.again,
      online: this.seats.map(s => !!(s && s.socket)),
      players: this.seats.map(s => (s && s.player ? { name: s.player.name, xp: s.player.xp } : null)),
      matched: this.matched, gained: this.seats[side].gained,
      minutes: this.minutes, perMove: TIMES.perMove, times: this.timesNow(),
      arrangeLeft: this.phase === 'setup' && this.deadline ? Math.max(0, this.deadline - Date.now()) : null
    };
  }
}

module.exports = { Room, Refused, TIMES, XP };
