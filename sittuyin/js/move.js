/* Takes a player's progress from the old address of the app to the new one.
 * A browser keeps saved data apart for each address, so the link itself carries
 * it, after the "#": that part of an address stays in the browser and is not
 * sent to any server. What arrives is checked, shown to the player, and only
 * ever added to what is there. */
(function () {
  'use strict';
  const MARK = '#move=';
  const LONGEST = 60000; // characters; much longer links are cut off by some browsers
  const KEEP = ['lang', 'set', 'board', 'size']; // choices, taken only where the new address has none
  const S = window.Sittuyin;
  const read = k => { try { return localStorage.getItem('sittuyin-' + k); } catch (e) { return null; } };
  const list = k => { try { const v = JSON.parse(read(k)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };

  async function pipe(bytes, through) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer());
  }
  // The first letter says whether it is compressed: older browsers can't.
  async function pack(data) {
    let bytes = new TextEncoder().encode(JSON.stringify(data)), kind = 'j';
    if (window.CompressionStream) { bytes = await pipe(bytes, new CompressionStream('deflate')); kind = 'z'; }
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return kind + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function unpack(text) {
    let bytes = Uint8Array.from(atob(text.slice(1).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    if (text[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate'));
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  // The link to the new address, with the progress on this device. The newest games go first.
  async function link(home) {
    const data = { lessons: list('lessons'), puzzles: list('puzzles') };
    for (const k of KEEP) if (read(k)) data[k] = read(k);
    const past = list('history').map(({ sync, ...h }) => h);
    if (!data.lessons.length && !data.puzzles.length && !past.length) return home;
    for (let n = past.length; ; n = Math.floor(n * .7)) {
      const text = await pack({ ...data, past: past.slice(0, n), left: past.length - n });
      if (text.length <= LONGEST || !n) return home + MARK + text;
    }
  }

  // A finished game as the app saves it, or null. Its moves are played through with the rules.
  function goodGame(h) {
    try {
      const word = v => typeof v === 'string' && /^[A-Za-z]{1,24}$/.test(v);
      if (!/^[\w-]{1,40}$/.test(h.id) || !Number.isSafeInteger(h.at) || h.at < 0 || h.at > Date.now() + 864e5) return null;
      if (!['ai', 'pvp', 'online'].includes(h.mode) || ![-1, 0, 1].includes(h.side) || !word(h.result.why) || ![-1, 0, 1].includes(h.result.winner)) return null;
      if (h.mode === 'ai' && !['easy', 'medium', 'hard'].includes(h.level)) return null;
      const okPiece = p => p === 0 || (Number.isInteger(p) && p > 0 && p < 16 && S.typeOf(p) >= S.K && S.typeOf(p) <= S.P);
      if (h.start.length !== 64 || !h.start.every(okPiece) || !h.moves.length || h.moves.length > 2000) return null;
      if ([0, 1].some(side => h.start.filter(p => p === S.pc(side, S.K)).length !== 1)) return null;
      const g = { pos: new S.Position(Int8Array.from(h.start), 0), keys: [], half: 0, count: null };
      for (const m of h.moves) { if (!S.legalMoves(g.pos).includes(m)) return null; S.advance(g, m); }
      return {
        id: h.id, at: h.at, mode: h.mode, side: h.side, level: h.mode === 'ai' ? h.level : undefined,
        name: typeof h.name === 'string' && h.name ? [...h.name].slice(0, 24).join('') : undefined,
        xp: Number.isInteger(h.xp) && h.xp > 0 && h.xp <= 1000 ? h.xp : undefined,
        start: h.start, moves: h.moves, result: { winner: h.result.winner, why: h.result.why }
      };
    } catch (e) { return null; }
  }

  // What a link has brought that is not here yet, or null. known: { lessons: how many there are, puzzles: ids }
  async function arrived(hash, known) {
    if (!hash.startsWith(MARK)) return null;
    try {
      const d = await unpack(hash.slice(MARK.length)), arr = v => (Array.isArray(v) ? v : []);
      const fresh = (got, here, ok) => [...new Set(arr(got))].filter(x => ok(x) && !here.includes(x));
      const here = new Set(list('history').map(h => h.id));
      const past = arr(d.past).slice(0, 5000).map(goodGame).filter(h => h && !here.has(h.id) && here.add(h.id));
      const out = {
        lessons: fresh(d.lessons, list('lessons'), i => Number.isInteger(i) && i >= 0 && i < known.lessons),
        puzzles: fresh(d.puzzles, list('puzzles'), id => known.puzzles.includes(id)),
        past, left: Number.isInteger(d.left) && d.left > 0 ? d.left : 0, choices: {}
      };
      for (const k of KEEP) if (!read(k) && typeof d[k] === 'string' && /^[a-z]{1,12}$/.test(d[k])) out.choices[k] = d[k];
      return out;
    } catch (e) { return null; } // a link that was cut short or changed
  }
  // Saves it on this device. The app reads it when it starts again.
  function add(got) {
    const put = (k, v) => localStorage.setItem('sittuyin-' + k, v);
    try {
      for (const k in got.choices) put(k, got.choices[k]);
      put('lessons', JSON.stringify([...list('lessons'), ...got.lessons]));
      put('puzzles', JSON.stringify([...list('puzzles'), ...got.puzzles]));
      if (got.past.length) put('history', JSON.stringify([...list('history'), ...got.past].sort((a, b) => b.at - a.at)));
      return true;
    } catch (e) { return false; }
  }
  window.SittuyinMove = { link, arrived, add };
})();
