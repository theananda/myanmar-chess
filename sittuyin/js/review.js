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
    const close = i => {
      const best = look(at[i], slow), then = -look(at[i + 1], slow).score;
      return { i, best: best.move, before: best.score, then, drop: best.move === g.moves[i] ? 0 : chance(best.score) - chance(then), canMate: best.score > MATE - 200 };
    };
    const seen = mine.slice(0, 3).map((x, k) => { tell(.7 + (k + 1) * .08); return close(x.i); }).sort((a, b) => b.drop - a.drop);
    const big = seen.filter(x => x.drop >= BIG);
    // The first forced checkmate the player had and let go, even when still winning after it.
    const slip = mine.map(x => x.i).sort((a, b) => a - b).find(i => sc[i] > MATE - 200 && -sc[i + 1] < MATE - 200);
    let mate = slip === undefined || big.some(x => x.i === slip) ? null : close(slip);
    if (mate && !(mate.canMate && mate.then < MATE - 200 && mate.best !== g.moves[slip])) mate = null;
    // What the app keeps as puzzles: at most two mistakes and one missed checkmate.
    const puzzles = big.slice(0, 2).concat(mate || []).map(({ i, best, before, then, canMate }) => ({ i, best, before, then, mate: canMate && then < MATE - 200 }));
    const top = big[0];
    if (opt.only) return { puzzles };
    if (!top) return { none: true, puzzles };
    return Object.assign(top, turn(g, top.i), { puzzles, why: why(at[top.i], g.moves[top.i], 450), missed: gain(at[top.i], top.best, 450) });
  }
  // The position before one of the player's moves, as judge() needs it.
  function turn(g, i) {
    let p = new S.Position(Int8Array.from(g.start), 0);
    for (const m of g.moves.slice(0, i)) p = after(p, m);
    return { board: Array.from(p.b), side: g.side, played: g.moves[i], n: (i >> 1) + 1 };
  }
  // The player's new try at the turning point. With r.mate, only a move that still forces checkmate will do.
  function judge(r, m) {
    const pos = new S.Position(Int8Array.from(r.board), r.side);
    if (m === r.best) return { ok: true, best: true, why: { line: line(pos, m, 200) } };
    const v = -look(after(pos, m), 900).score, ok = r.mate ? v > MATE - 200 : chance(r.before) - chance(v) < GOOD;
    return { ok, best: false, score: v, why: ok ? { line: line(pos, m, 200) } : why(pos, m, 250) };
  }
  root.SittuyinReview = { review, turn, judge, chance, after, look };
})(typeof self !== 'undefined' ? self : this);
