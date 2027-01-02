/* Finds the turning point of a finished game: the player's move that cost the
 * most winning chances. Uses the app's own rules (engine.js) and computer player
 * (ai.js) without changing them. No interface code here. */
(function (root) {
  'use strict';
  const S = root.Sittuyin, A = root.SittuyinAI;
  const MATE = 100000, VAL = [0, 0, 190, 290, 320, 520, 100];
  const isMate = v => Math.abs(v) > MATE - 200;
  // A score as a share of winning chances, 0 to 1. Losing a piece when the game is
  // already lost or won hardly moves it, so such moves are not picked.
  const chance = v => 1 / (1 + Math.exp(-Math.max(-3000, Math.min(3000, v)) / 260));
  const BIG = .15;  // a smaller loss than this is not called a mistake
  const GOOD = .07; // a retry this close to the best move counts as good

  // Score for the side to move, and its best move.
  function look(pos, ms) {
    if (!S.legalMoves(pos).length) return { move: 0, score: S.inCheck(pos, pos.side) ? -MATE : 0 };
    return A.search(pos, { timeMs: ms, maxDepth: 30 });
  }
  const after = (pos, m) => { const p = new S.Position(Int8Array.from(pos.b), pos.side); S.make(p, m); return p; };

  // What follows a move if both sides play well.
  function line(pos, first, ms, len = 7) {
    const out = []; let p = pos, m = first;
    for (let i = 0; i < len && m; i++) {
      const cap = S.mFrom(m) === S.mTo(m) ? 0 : p.b[S.mTo(m)];
      out.push({ m, piece: S.typeOf(p.b[S.mFrom(m)]), cap: cap ? S.typeOf(cap) : 0 });
      p = after(p, m); m = look(p, ms).move;
    }
    return out;
  }
  // Why a move was bad: { mate } or { lost: piece } or {}.
  function why(pos, m, ms) {
    const v = look(after(pos, m), ms * 2).score;
    if (v > MATE - 200) return { mate: true, line: line(pos, m, ms, 19) };
    const l = line(pos, m, ms);
    let net = 0, lost = 0;
    l.forEach((x, i) => { net += (i % 2 ? -1 : 1) * VAL[x.cap]; if (i % 2 && VAL[x.cap] > VAL[lost]) lost = x.cap; });
    return net <= -90 && lost ? { lost, line: l } : { line: l };
  }

  // The piece a move wins, if it takes one and keeps the gain.
  function gain(pos, m, ms) {
    const l = line(pos, m, ms);
    return l[0].cap && l.reduce((n, x, i) => n + (i % 2 ? -1 : 1) * VAL[x.cap], 0) >= 90 ? l[0].cap : 0;
  }

  function review(g, opt) {
    const quick = opt.quick || Math.max(30, Math.min(80, 9000 / g.moves.length)), slow = opt.slow || 900, tell = opt.progress || (() => {});
    const at = []; let pos = new S.Position(Int8Array.from(g.start), 0);
    for (const m of g.moves) { at.push(pos); pos = after(pos, m); }
    at.push(pos);
    const sc = at.map((p, i) => { tell((i + 1) / at.length * .7); return look(p, quick).score; });
    const mine = [];
    for (let i = g.side; i < g.moves.length; i += 2) mine.push({ i, drop: chance(sc[i]) - chance(-sc[i + 1]) });
    mine.sort((a, b) => b.drop - a.drop);
    // The quick look can be wrong, so the three worst are looked at again for longer.
    const top = mine.slice(0, 3).map((x, k) => {
      const best = look(at[x.i], slow), then = -look(at[x.i + 1], slow).score;
      tell(.7 + (k + 1) * .1);
      return { i: x.i, best: best.move, before: best.score, then, drop: best.move === g.moves[x.i] ? 0 : chance(best.score) - chance(then) };
    }).sort((a, b) => b.drop - a.drop)[0];
    if (!top || top.drop < BIG) return { none: true };
    const p = at[top.i];
    return Object.assign(top, {
      board: Array.from(p.b), side: g.side, played: g.moves[top.i], n: (top.i >> 1) + 1,
      why: why(p, g.moves[top.i], 450), canMate: top.before > MATE - 200, missed: gain(p, top.best, 450)
    });
  }
  // The player's new try at the turning point.
  function judge(r, m) {
    const pos = new S.Position(Int8Array.from(r.board), r.side);
    if (m === r.best) return { ok: true, best: true, why: { line: line(pos, m, 200) } };
    const v = -look(after(pos, m), 900).score, ok = chance(r.before) - chance(v) < GOOD;
    return { ok, best: false, score: v, why: ok ? { line: line(pos, m, 200) } : why(pos, m, 250) };
  }
  root.SittuyinReview = { review, judge, chance, after, look };
})(typeof self !== 'undefined' ? self : this);
