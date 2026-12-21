/* Sittuyin computer opponent: iterative-deepening alpha-beta with
 * quiescence search, a transposition table and simple move ordering. */
(function (root) {
  'use strict';
  const S = root.Sittuyin;
  const { K, G, E, N, R, P, typeOf, sideOf, mFrom, mTo, mPromo } = S;
  const VAL = [0, 0, 190, 290, 320, 520, 100];
  const MATE = 100000;

  // Piece-square bonuses from Green's point of view; Black uses the rotated square.
  const center = s => { const r = s >> 3, f = s & 7; return 7 - (Math.abs(3.5 - r) + Math.abs(3.5 - f)); };
  const PST = [];
  for (let t = 0; t <= 6; t++) PST.push(new Int16Array(64));
  for (let s = 0; s < 64; s++) {
    const r = s >> 3, c = center(s);
    PST[N][s] = Math.round(c * 7) - 15;
    PST[E][s] = Math.round(c * 4) + r * 2 - 10;
    PST[G][s] = Math.round(c * 4) + r * 2 - 8;
    PST[R][s] = r === 6 ? 12 : 0;
    PST[P][s] = r * 7 + Math.round(c * 2);
    PST[K][s] = -r * 9 + (r === 0 ? 4 : 0);
  }

  function evaluate(pos) {
    const b = pos.b;
    let score = 0, mat = [0, 0], count = [0, 0], pawns = [0, 0], gen = [false, false];
    for (let s = 0; s < 64; s++) {
      const p = b[s]; if (!p) continue;
      const t = typeOf(p), side = sideOf(p), ps = side === 0 ? s : 63 - s;
      let v = VAL[t] + PST[t][ps];
      if (t !== K) { mat[side] += VAL[t]; count[side]++; }
      if (t === P) pawns[side]++;
      if (t === G) gen[side] = true;
      score += side === 0 ? v : -v;
    }
    // pawns sitting on promotion squares are valuable while the general is gone
    for (let s = 0; s < 64; s++) {
      const p = b[s]; if (!p || typeOf(p) !== P) continue;
      const side = sideOf(p);
      if (!gen[side] && S.isPromoSquare(side, s)) score += side === 0 ? 45 : -45;
    }
    // Endgame: drive a lone king to the edge and bring our king close.
    for (let strong = 0; strong < 2; strong++) {
      const weak = 1 - strong;
      if (count[weak] === 0 && count[strong] > 0 && pos.king[weak] >= 0 && pos.king[strong] >= 0) {
        const wk = pos.king[weak], sk = pos.king[strong];
        const edge = 7 - center(wk);
        const dist = Math.max(Math.abs((wk >> 3) - (sk >> 3)), Math.abs((wk & 7) - (sk & 7)));
        const bonus = Math.round(edge * 18 + (7 - dist) * 10);
        score += strong === 0 ? bonus : -bonus;
      }
    }
    return pos.side === 0 ? score : -score;
  }

  const TT_SIZE = 1 << 19, TT_MASK = TT_SIZE - 1;
  const ttKey = new Int32Array(TT_SIZE), ttMove = new Int32Array(TT_SIZE), ttScore = new Int32Array(TT_SIZE);
  const ttDepth = new Int8Array(TT_SIZE), ttFlag = new Int8Array(TT_SIZE);

  function search(pos, opts) {
    const timeMs = opts.timeMs || 1000, maxDepth = opts.maxDepth || 64;
    const start = Date.now();
    let nodes = 0, stop = false;
    const killers = [];
    const history = opts.history || {}; // repetition keys already seen in the game

    function capValue(m) {
      const c = pos.b[mTo(m)];
      if (!c || mFrom(m) === mTo(m)) return 0;
      return VAL[typeOf(c)] * 10 - VAL[typeOf(pos.b[mFrom(m)])] / 10 + 1000;
    }
    function order(moves, ttm, ply) {
      const k = killers[ply] || [];
      const sc = moves.map(m => m === ttm ? 1e7 : capValue(m) || (m === k[0] ? 900 : m === k[1] ? 800 : 0) + (mPromo(m) ? 950 : 0));
      const idx = moves.map((_, i) => i).sort((a, b) => sc[b] - sc[a]);
      return idx.map(i => moves[i]);
    }

    function quiesce(alpha, beta, ply) {
      if ((++nodes & 2047) === 0 && Date.now() - start > timeMs) stop = true;
      if (stop) return 0;
      if (pos.king[pos.side] < 0) return -MATE + ply;
      const stand = evaluate(pos);
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      const moves = order(S.genPseudo(pos, [], true), 0, 63);
      for (const m of moves) {
        const u = S.make(pos, m);
        if (!S.isLegalAfterMake(pos, m)) { S.unmake(pos, u); continue; }
        const v = -quiesce(-beta, -alpha, ply + 1);
        S.unmake(pos, u);
        if (stop) return 0;
        if (v >= beta) return v;
        if (v > alpha) alpha = v;
      }
      return alpha;
    }

    function negamax(depth, alpha, beta, ply) {
      if ((++nodes & 2047) === 0 && Date.now() - start > timeMs) stop = true;
      if (stop) return 0;
      if (ply > 0 && history[pos.key()]) return 0; // avoid repeating, treat as draw
      const check = S.inCheck(pos, pos.side);
      if (check) depth++;
      if (depth <= 0) return quiesce(alpha, beta, ply);
      const i = pos.h1 & TT_MASK;
      let ttm = 0;
      if (ttKey[i] === pos.h2) {
        ttm = ttMove[i];
        if (ply > 0 && ttDepth[i] >= depth) {
          const v = ttScore[i], f = ttFlag[i];
          if (f === 0) return v;
          if (f === 1 && v >= beta) return v;
          if (f === 2 && v <= alpha) return v;
        }
      }
      const moves = order(S.genPseudo(pos, []), ttm, ply);
      let best = -MATE * 2, bestMove = 0, legal = 0;
      const a0 = alpha;
      for (const m of moves) {
        const u = S.make(pos, m);
        if (!S.isLegalAfterMake(pos, m)) { S.unmake(pos, u); continue; }
        legal++;
        let v;
        if (legal === 1) v = -negamax(depth - 1, -beta, -alpha, ply + 1);
        else {
          v = -negamax(depth - 1, -alpha - 1, -alpha, ply + 1);
          if (v > alpha && v < beta) v = -negamax(depth - 1, -beta, -alpha, ply + 1);
        }
        S.unmake(pos, u);
        if (stop) return 0;
        if (v > best) { best = v; bestMove = m; }
        if (v > alpha) alpha = v;
        if (alpha >= beta) {
          if (!capValue(m)) { const k = killers[ply] || (killers[ply] = [0, 0]); if (k[0] !== m) { k[1] = k[0]; k[0] = m; } }
          break;
        }
      }
      if (!legal) return check ? -MATE + ply : 0;
      ttKey[i] = pos.h2; ttMove[i] = bestMove; ttScore[i] = best; ttDepth[i] = depth;
      ttFlag[i] = best <= a0 ? 2 : best >= beta ? 1 : 0;
      return best;
    }

    const rootMoves = S.legalMoves(pos);
    if (!rootMoves.length) return { move: 0, score: 0, depth: 0 };
    let bestMove = rootMoves[0], bestScore = 0, done = 0;

    // Easy level: shallow search with noise, so it makes human mistakes.
    if (opts.noise) {
      const scored = rootMoves.map(m => {
        const u = S.make(pos, m);
        const v = -negamax(opts.maxDepth - 1, -MATE * 2, MATE * 2, 1);
        S.unmake(pos, u);
        return { m, v: v + Math.random() * opts.noise };
      });
      scored.sort((a, b) => b.v - a.v);
      return { move: scored[0].m, score: scored[0].v, depth: opts.maxDepth };
    }

    for (let d = 1; d <= maxDepth; d++) {
      const v = negamax(d, -MATE * 2, MATE * 2, 0);
      if (stop) break;
      const i = pos.h1 & TT_MASK;
      if (ttKey[i] === pos.h2 && ttMove[i]) { bestMove = ttMove[i]; bestScore = v; done = d; }
      if (Math.abs(v) > MATE - 200) break;
      if (Date.now() - start > timeMs * 0.55) break;
    }
    return { move: bestMove, score: bestScore, depth: done, nodes };
  }

  const LEVELS = {
    easy: { maxDepth: 2, noise: 140, timeMs: 3000 },
    medium: { maxDepth: 6, timeMs: 700 },
    hard: { maxDepth: 30, timeMs: 2200 }
  };

  root.SittuyinAI = { search, evaluate, LEVELS };
})(typeof self !== 'undefined' ? self : this);
