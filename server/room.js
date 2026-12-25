/* One online game: two seats, the arranging phase, the moves and the result.
 * No network code here. Every move is checked with the app's own rules engine. */
'use strict';
const crypto = require('node:crypto');
const S = require('../sittuyin/js/engine.js').Sittuyin;

class Refused extends Error {
  constructor(code) { super(code); this.code = code; }
}
const need = (ok, code) => { if (!ok) throw new Refused(code); };

class Room {
  constructor(code, side) {
    this.code = code;
    this.seats = [null, null]; // index = side: 0 Red, 1 Black
    this.gameNo = 0;
    this.phase = 'waiting';
    this.touched = Date.now();
    this.clearGame();
    this.takeSeat(side);
  }

  clearGame() {
    this.setupSide = 0;
    this.start = S.emptyBoardWithPawns();
    this.game = null;
    this.moves = [];
    this.result = null;
    this.draw = -1;
    this.again = [false, false];
  }

  newGame() {
    this.clearGame();
    this.gameNo++;
    this.phase = 'setup';
  }

  takeSeat(side) {
    const seat = { token: crypto.randomBytes(18).toString('base64url'), socket: null };
    this.seats[side] = seat;
    return seat;
  }

  join() {
    const side = this.seats.indexOf(null);
    need(side >= 0, 'full');
    const seat = this.takeSeat(side);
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
    if (side === 0) { this.setupSide = 1; return; }
    const pos = new S.Position(this.start, 0);
    this.game = { pos, keys: [pos.key()], half: 0, count: null };
    this.phase = 'play';
    this.finish(S.outcome(this.game));
  }

  // ply: how many moves the player had seen, so a repeated message is harmless.
  move(side, m, ply) {
    need(this.phase === 'play' && this.game.pos.side === side && ply === this.moves.length, 'notyourturn');
    need(Number.isInteger(m) && S.legalMoves(this.game.pos).includes(m), 'badmove');
    S.advance(this.game, m);
    this.moves.push(m);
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
    this.phase = 'over';
    this.draw = -1;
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
      online: this.seats.map(s => !!(s && s.socket))
    };
  }
}

module.exports = { Room, Refused };
