/* Sittuyin (Myanmar chess) rules engine.
 * Board: 64 squares, index = rank * 8 + file, rank 0 = Red's back row.
 * Side 0 = Red (moves first), side 1 = Black.
 * Piece code = type | (side << 3).
 */
(function (root) {
  'use strict';
  const K = 1, G = 2, E = 3, N = 4, R = 5, P = 6;
  const TYPES = [K, G, E, N, R, P];
  const pc = (side, t) => t | (side << 3);
  const typeOf = p => p & 7;
  const sideOf = p => p >> 3;
  const FILES = 'abcdefgh';
  const sqName = s => FILES[s & 7] + ((s >> 3) + 1);
  const sqFrom = n => (parseInt(n[1], 10) - 1) * 8 + FILES.indexOf(n[0]);

  // ---------- precomputed step tables ----------
  function steps(list) {
    const t = [];
    for (let s = 0; s < 64; s++) {
      const r = s >> 3, f = s & 7, out = [];
      for (const [dr, df] of list) {
        const rr = r + dr, ff = f + df;
        if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) out.push(rr * 8 + ff);
      }
      t.push(out);
    }
    return t;
  }
  const KING = steps([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
  const FERZ = steps([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
  const KNIGHT = steps([[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]);
  const ELEPHANT = [steps([[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0]]), steps([[1, 1], [1, -1], [-1, 1], [-1, -1], [-1, 0]])];
  const PAWN_CAP = [steps([[1, 1], [1, -1]]), steps([[-1, 1], [-1, -1]])];
  const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const RAYS = []; // RAYS[s][d] = squares along direction d
  for (let s = 0; s < 64; s++) {
    RAYS.push(ROOK_DIRS.map(([dr, df]) => {
      const out = []; let r = (s >> 3) + dr, f = (s & 7) + df;
      while (r >= 0 && r < 8 && f >= 0 && f < 8) { out.push(r * 8 + f); r += dr; f += df; }
      return out;
    }));
  }

  // Promotion squares: the long diagonals, in the opponent's half.
  function isPromoSquare(side, s) {
    const r = s >> 3, f = s & 7;
    if (f !== r && f !== 7 - r) return false;
    return side === 0 ? r >= 4 : r <= 3;
  }

  // ---------- setup (deployment) rules ----------
  const PAWN_START = [
    ['a3', 'b3', 'c3', 'd3', 'e4', 'f4', 'g4', 'h4'],
    ['a5', 'b5', 'c5', 'd5', 'e6', 'f6', 'g6', 'h6']
  ];
  const ARMY = [K, G, E, E, N, N, R, R];
  // Squares behind a side's own pawns, inside its own half.
  function setupSquares(side, type) {
    const out = [];
    for (let s = 0; s < 64; s++) {
      const r = s >> 3, f = s & 7;
      if (side === 0) {
        const pawnRank = f < 4 ? 2 : 3;
        if (r >= pawnRank) continue;
        if (type === R && r !== 0) continue;
      } else {
        const pawnRank = f < 4 ? 4 : 5;
        if (r <= pawnRank) continue;
        if (type === R && r !== 7) continue;
      }
      out.push(s);
    }
    return out;
  }
  // Red arrangements; Black uses the same shape rotated 180°.
  // The first four are the app's starter setups. The rest are named
  // traditional arrangements from tournament games and old books
  // (sources are listed in the tutorial and README).
  const TEMPLATES = [
    { id: 'starter1', K: 'f2', G: 'e3', E: ['d2', 'g3'], N: ['c2', 'g2'], R: ['a1', 'h1'] },
    { id: 'starter2', K: 'g2', G: 'e3', E: ['d2', 'h3'], N: ['a2', 'f3'], R: ['b1', 'h1'] },
    { id: 'starter3', K: 'g2', G: 'e3', E: ['c2', 'h3'], N: ['b2', 'f2'], R: ['a1', 'g1'] },
    { id: 'starter4', K: 'f2', G: 'f3', E: ['d2', 'g3'], N: ['b2', 'e2'], R: ['a1', 'h1'] },
    // Myin Set Pyin Kwet: the two horses guard each other (Tun Aung, Burmese Championship 1983)
    { id: 'myinset', K: 'f2', G: 'e3', E: ['c2', 'f3'], N: ['e2', 'g3'], R: ['b1', 'd1'] },
    // Myin Set Pyin Kwet as Black played it (Maung Maung Latt, Burmese Championship 1986)
    { id: 'myinset2', K: 'f2', G: 'e3', E: ['d2', 'f3'], N: ['e2', 'g3'], R: ['c1', 'e1'] },
    // Salin Kwet Pyaung (Thein Zaw, Burmese Championship 1986)
    { id: 'salin', K: 'f2', G: 'e3', E: ['d2', 'f3'], N: ['c2', 'g3'], R: ['b1', 'd1'] },
    // Min Gyi Pone, the hidden king (Thein Zaw, Yangon Division Championship 1986)
    { id: 'hiddenking', book: 1, K: 'c2', G: 'e3', E: ['b2', 'd2'], N: ['e2', 'f3'], R: ['f1', 'g1'] },
    // Myin Htat: first setup in Shwegyin U Bha's book (about 1924)
    { id: 'uba', book: 5, K: 'g2', G: 'e3', E: ['d2', 'g3'], N: ['f2', 'f3'], R: ['c1', 'e1'] },
    // The other standard setups of U Bha's book, chapter 9 (Red's view)
    { id: 'b_myinset', book: 2, K: 'f2', G: 'e3', E: ['d2', 'f3'], N: ['e2', 'g3'], R: ['b1', 'c1'] },
    { id: 'b_myinshin', book: 3, K: 'f2', G: 'e3', E: ['c2', 'f3'], N: ['d2', 'e2'], R: ['b1', 'd1'] },
    { id: 'b_myinchate', book: 4, K: 'g2', G: 'e3', E: ['d2', 'g3'], N: ['e2', 'f3'], R: ['c1', 'f1'] },
    { id: 'b_myinkhwa', book: 6, K: 'f2', G: 'e3', E: ['d2', 'f3'], N: ['c2', 'e2'], R: ['b1', 'd1'] },
    { id: 'b_innerpauk', book: 7, K: 'f1', G: 'f3', E: ['b2', 'f2'], N: ['e2', 'e3'], R: ['c1', 'd1'] },
    { id: 'b_sinshin', book: 8, K: 'g2', G: 'e3', E: ['f3', 'g3'], N: ['d2', 'f2'], R: ['d1', 'f1'] }
  ];
  function templateSquares(side, idx) {
    const t = TEMPLATES[idx % TEMPLATES.length];
    const list = [[K, t.K], [G, t.G], [E, t.E[0]], [E, t.E[1]], [N, t.N[0]], [N, t.N[1]], [R, t.R[0]], [R, t.R[1]]];
    return list.map(([type, n]) => {
      let s = sqFrom(n);
      if (side === 1) s = 63 - s;
      return { type, sq: s };
    });
  }
  function emptyBoardWithPawns() {
    const b = new Int8Array(64);
    for (let side = 0; side < 2; side++) for (const n of PAWN_START[side]) b[sqFrom(n)] = pc(side, P);
    return b;
  }
  function applyTemplate(b, side, idx) {
    for (const { type, sq } of templateSquares(side, idx)) b[sq] = pc(side, type);
    return b;
  }
  function randomSetup(b, side, rnd) {
    rnd = rnd || Math.random;
    // Mostly sensible: start from a random template, then shuffle a few minor pieces.
    applyTemplate(b, side, Math.floor(rnd() * TEMPLATES.length));
    return b;
  }

  // ---------- zobrist ----------
  let seed = 0x9e3779b9;
  function rand32() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; }
  const Z1 = new Int32Array(16 * 64), Z2 = new Int32Array(16 * 64);
  for (let i = 0; i < Z1.length; i++) { Z1[i] = rand32(); Z2[i] = rand32(); }
  const ZS1 = rand32(), ZS2 = rand32();

  // ---------- position ----------
  function Position(b, side) {
    this.b = b ? Int8Array.from(b) : new Int8Array(64);
    this.side = side || 0;
    this.king = [-1, -1];
    this.h1 = 0; this.h2 = 0;
    this.recompute();
  }
  Position.prototype.recompute = function () {
    this.king = [-1, -1]; this.h1 = 0; this.h2 = 0;
    for (let s = 0; s < 64; s++) {
      const p = this.b[s];
      if (!p) continue;
      if (typeOf(p) === K) this.king[sideOf(p)] = s;
      this.h1 ^= Z1[p * 64 + s]; this.h2 ^= Z2[p * 64 + s];
    }
    if (this.side) { this.h1 ^= ZS1; this.h2 ^= ZS2; }
  };
  Position.prototype.clone = function () { return new Position(this.b, this.side); };
  Position.prototype.key = function () { return (this.h1 >>> 0).toString(36) + '.' + (this.h2 >>> 0).toString(36); };

  // Is square s attacked by any piece of `by`?
  function attacked(pos, s, by) {
    const b = pos.b;
    // pawns
    for (const x of PAWN_CAP[1 - by][s]) if (b[x] === pc(by, P)) return true;
    // knights
    for (const x of KNIGHT[s]) if (b[x] === pc(by, N)) return true;
    // king
    for (const x of KING[s]) if (b[x] === pc(by, K)) return true;
    // general & elephant diagonals
    for (const x of FERZ[s]) { const p = b[x]; if (p === pc(by, G) || p === pc(by, E)) return true; }
    // elephant straight forward: an elephant of `by` sitting directly behind s (from by's view)
    const back = by === 0 ? s - 8 : s + 8;
    if (back >= 0 && back < 64 && b[back] === pc(by, E)) return true;
    // chariots
    const rook = pc(by, R);
    for (let d = 0; d < 4; d++) {
      for (const x of RAYS[s][d]) { const p = b[x]; if (p) { if (p === rook) return true; break; } }
    }
    return false;
  }
  function inCheck(pos, side) {
    const k = pos.king[side];
    return k >= 0 && attacked(pos, k, 1 - side);
  }

  // Move encoding: from | to << 6 | promo << 12
  const mv = (f, t, pr) => f | (t << 6) | (pr ? 4096 : 0);
  const mFrom = m => m & 63, mTo = m => (m >> 6) & 63, mPromo = m => (m & 4096) !== 0;

  function hasGeneral(pos, side) {
    const g = pc(side, G);
    for (let s = 0; s < 64; s++) if (pos.b[s] === g) return true;
    return false;
  }
  function pawnCount(pos, side) {
    const p = pc(side, P); let n = 0;
    for (let s = 0; s < 64; s++) if (pos.b[s] === p) n++;
    return n;
  }

  function genPseudo(pos, out, capturesOnly) {
    const b = pos.b, side = pos.side;
    const own = s => b[s] && sideOf(b[s]) === side;
    const enemy = s => b[s] && sideOf(b[s]) !== side;
    let promoOk = null; // computed lazily
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if (!p || sideOf(p) !== side) continue;
      const t = typeOf(p);
      let table = null;
      if (t === K) table = KING[s];
      else if (t === G) table = FERZ[s];
      else if (t === E) table = ELEPHANT[side][s];
      else if (t === N) table = KNIGHT[s];
      if (table) {
        for (const x of table) {
          if (own(x)) continue;
          if (capturesOnly && !b[x]) continue;
          out.push(mv(s, x));
        }
      } else if (t === R) {
        for (let d = 0; d < 4; d++) {
          for (const x of RAYS[s][d]) {
            if (b[x]) { if (enemy(x)) out.push(mv(s, x)); break; }
            if (!capturesOnly) out.push(mv(s, x));
          }
        }
      } else if (t === P) {
        for (const x of PAWN_CAP[side][s]) if (enemy(x)) out.push(mv(s, x));
        if (capturesOnly) continue;
        const fwd = side === 0 ? s + 8 : s - 8;
        if (fwd >= 0 && fwd < 64 && !b[fwd]) out.push(mv(s, fwd));
        // promotion
        if (promoOk === null) promoOk = !hasGeneral(pos, side) ? (pawnCount(pos, side) === 1 ? 2 : 1) : 0;
        if (promoOk && (promoOk === 2 || isPromoSquare(side, s))) {
          out.push(mv(s, s, true));
          for (const x of FERZ[s]) if (!b[x]) out.push(mv(s, x, true));
        }
      }
    }
    return out;
  }

  function make(pos, m) {
    const f = mFrom(m), t = mTo(m), b = pos.b;
    const p = b[f], cap = f === t ? 0 : b[t];
    const np = mPromo(m) ? pc(sideOf(p), G) : p;
    pos.h1 ^= Z1[p * 64 + f]; pos.h2 ^= Z2[p * 64 + f];
    if (cap) { pos.h1 ^= Z1[cap * 64 + t]; pos.h2 ^= Z2[cap * 64 + t]; }
    pos.h1 ^= Z1[np * 64 + t]; pos.h2 ^= Z2[np * 64 + t];
    pos.h1 ^= ZS1; pos.h2 ^= ZS2;
    b[f] = 0; b[t] = np;
    if (typeOf(p) === K) pos.king[sideOf(p)] = t;
    if (cap && typeOf(cap) === K) pos.king[sideOf(cap)] = -1;
    pos.side ^= 1;
    return { m, p, cap };
  }
  function unmake(pos, u) {
    const f = mFrom(u.m), t = mTo(u.m), b = pos.b;
    const np = b[t];
    pos.side ^= 1;
    pos.h1 ^= ZS1; pos.h2 ^= ZS2;
    pos.h1 ^= Z1[np * 64 + t]; pos.h2 ^= Z2[np * 64 + t];
    if (u.cap) { pos.h1 ^= Z1[u.cap * 64 + t]; pos.h2 ^= Z2[u.cap * 64 + t]; }
    pos.h1 ^= Z1[u.p * 64 + f]; pos.h2 ^= Z2[u.p * 64 + f];
    b[t] = u.cap; b[f] = u.p;
    if (typeOf(u.p) === K) pos.king[sideOf(u.p)] = f;
    if (u.cap && typeOf(u.cap) === K) pos.king[sideOf(u.cap)] = t;
  }

  // A promotion is legal only if the new general attacks no enemy piece
  // and the move does not uncover a check on the enemy king.
  function promoAllowed(pos, m) {
    // called after make(); pos.side is now the opponent
    const t = mTo(m), me = 1 - pos.side;
    for (const x of FERZ[t]) { const q = pos.b[x]; if (q && sideOf(q) !== me) return false; }
    if (inCheck(pos, pos.side)) return false;
    return true;
  }

  function isLegalAfterMake(pos, m) {
    const me = 1 - pos.side;
    if (inCheck(pos, me)) return false;
    if (mPromo(m) && !promoAllowed(pos, m)) return false;
    return true;
  }

  function legalMoves(pos) {
    const pseudo = genPseudo(pos, []);
    const out = [];
    for (const m of pseudo) {
      const u = make(pos, m);
      if (isLegalAfterMake(pos, m)) out.push(m);
      unmake(pos, u);
    }
    return out;
  }

  // Only kings left → no checkmate possible.
  function onlyKings(pos) {
    for (let s = 0; s < 64; s++) { const p = pos.b[s]; if (p && typeOf(p) !== K) return false; }
    return true;
  }
  // Counting rule: lone king vs a side without pawns.
  function countingInfo(pos) {
    const pieces = [[], []];
    for (let s = 0; s < 64; s++) { const p = pos.b[s]; if (p) pieces[sideOf(p)].push(typeOf(p)); }
    for (let weak = 0; weak < 2; weak++) {
      const strong = 1 - weak;
      if (pieces[weak].length === 1 && pieces[strong].length > 1 && !pieces[strong].includes(P)) {
        const st = pieces[strong];
        const limit = st.includes(R) ? 16 : st.includes(E) ? 44 : 64;
        return { strong, weak, limit };
      }
    }
    return null;
  }

  // ---------- game record (shared by the app and the online server) ----------
  // A game record holds { pos, keys, half, count }. advance() plays a legal
  // move on it; outcome() says whether the game has ended.
  function advance(g, m) {
    const pos = g.pos, from = mFrom(m), to = mTo(m);
    const piece = pos.b[from], cap = from === to ? 0 : pos.b[to];
    make(pos, m);
    g.half = (cap || typeOf(piece) === P) ? 0 : g.half + 1;
    g.keys.push(pos.key());
    const ci = countingInfo(pos);
    if (ci) {
      if (!g.count || g.count.strong !== ci.strong) g.count = { strong: ci.strong, limit: ci.limit, n: 0 };
      else g.count.limit = Math.min(g.count.limit, ci.limit);
      if (sideOf(piece) === ci.strong) g.count.n++;
    } else g.count = null;
    return { m, piece, cap, side: sideOf(piece), promo: mPromo(m) };
  }
  function outcome(g) {
    const pos = g.pos, key = g.keys[g.keys.length - 1];
    if (!legalMoves(pos).length) return inCheck(pos, pos.side) ? { winner: 1 - pos.side, why: 'byMate' } : { winner: -1, why: 'drawStalemate' };
    if (onlyKings(pos)) return { winner: -1, why: 'drawKings' };
    if (g.keys.filter(k => k === key).length >= 3) return { winner: -1, why: 'drawRepetition' };
    if (g.half >= 100) return { winner: -1, why: 'drawFifty' };
    if (g.count && g.count.n >= g.count.limit) return { winner: -1, why: 'drawCount' };
    return null;
  }

  // Endings that neither side can win, by the pieces beside the two kings.
  // Found by solving every position of each ending with these rules. NEVER has
  // no checkmate at all. RARELY has one only in a few corner positions or after
  // a mistake, so there the players are asked only once things have been quiet.
  const NEVER = ['G-', 'N-', 'P-'];
  const RARELY = ['E-', 'NN-', 'G-G', 'E-E', 'E-G', 'E-N', 'E-P', 'G-N', 'G-P', 'N-N', 'N-P', 'P-P', 'GP-', 'PP-', 'R-R'];
  // null, or { sure, key }: key names the pieces that are left.
  function noWinner(g) {
    const left = ['', ''];
    for (const p of g.pos.b) if (p && typeOf(p) !== K) left[sideOf(p)] += ' KGENRP'[typeOf(p)];
    const [a, b] = left.map(x => x.split('').sort().join(''));
    const is = list => list.includes(a + '-' + b) || list.includes(b + '-' + a);
    const sure = is(NEVER);
    return sure || (g.half >= 8 && is(RARELY)) ? { sure, key: a + '-' + b } : null;
  }

  // Result when `loser` runs out of time: a draw if the other side has only its king.
  function timeout(pos, loser) {
    const bare = pos && !pos.b.some(p => p && sideOf(p) !== loser && typeOf(p) !== K);
    return bare ? { winner: -1, why: 'drawTime' } : { winner: 1 - loser, why: 'byTime' };
  }

  root.Sittuyin = {
    K, G, E, N, R, P, TYPES, ARMY, PAWN_START, TEMPLATES,
    pc, typeOf, sideOf, sqName, sqFrom,
    KING, FERZ, KNIGHT, ELEPHANT, PAWN_CAP, RAYS,
    isPromoSquare, setupSquares, templateSquares, emptyBoardWithPawns, applyTemplate, randomSetup,
    Position, attacked, inCheck, genPseudo, make, unmake, isLegalAfterMake, legalMoves,
    mv, mFrom, mTo, mPromo, hasGeneral, pawnCount, onlyKings, countingInfo,
    advance, outcome, noWinner, timeout
  };
})(typeof self !== 'undefined' ? self : this);
