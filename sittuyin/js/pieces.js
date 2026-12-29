/* Sittuyin pieces: pictures of traditional carved red and black pieces
 * (img/pieces). The drawn glyph symbols below are kept for the app mark. */
(function () {
  'use strict';
  const BASE_LAP = 'M3.4 21.4c0-2.5 1.8-4.3 4.2-4.5h8.8c2.4.2 4.2 2 4.2 4.5z';
  const GLYPHS = {
  // Min-gyi · King: seated figure, tall tiered spire crown, hands joined
  1: `<path d="M12 .6 13.1 3.2h-2.2z"/>
      <path d="M10.6 3.8h2.8l.7 1.6h-4.2z"/>
      <path d="M9.6 6h4.8l.5 1.4H9.1z"/>
      <circle cx="12" cy="9.6" r="2.1"/>
      <path fill-rule="evenodd" d="M7.4 16.9c0-2.8 1.5-4.7 3.4-5h2.4c1.9.3 3.4 2.2 3.4 5zm3.6-3a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z"/>
      <path d="${BASE_LAP}"/>`,
  // Sit-ke · General: seated figure, rounded crown with knob and side flaps
  2: `<circle cx="12" cy="2.9" r="1"/>
      <path d="M9.3 7.4c0-2 1.2-3.5 2.7-3.5s2.7 1.5 2.7 3.5z"/>
      <path d="M8.3 7.8 9.4 6.9V8.9zM15.7 7.8l-1.1-.9v2z"/>
      <circle cx="12" cy="9.9" r="2"/>
      <path fill-rule="evenodd" d="M7.4 16.9c0-2.8 1.5-4.7 3.4-5h2.4c1.9.3 3.4 2.2 3.4 5zm2.4-2.6h2.4v1.6h-2.4z"/>
      <path d="${BASE_LAP}"/>`,
  // Sin · Elephant with a rider
  3: `<circle cx="14.6" cy="2.6" r="1.3"/>
      <path d="M12.8 8V5.9c0-1 .8-1.8 1.8-1.8s1.8.8 1.8 1.8V8z"/>
      <path fill-rule="evenodd" d="M19 17.4V21h-2.6v-3.4h-5.8V21H8v-4c-1.1-.7-1.8-1.8-2-3l-.4 2.8c-.1 1-.7 1.6-1.6 1.6-.6 0-1-.4-1-.9s.3-.7.7-.7c.3 0 .4-.3.4-.6l.3-4.6c.2-1.8 1.7-3.2 3.6-3.2h7.6c2.8 0 5 2.2 5 5v2.2c0 .8-.7 1.4-1.6 1.8zM8.6 10.4c1.3.4 2 1.4 2 2.6s-.7 2.2-2 2.6l-.3-.9c.8-.3 1.2-.9 1.2-1.7s-.4-1.4-1.2-1.7zM5.7 10.9a.6.6 0 1 0 0 1.2.6.6 0 0 0 0-1.2z"/>`,
  // Myin · Horse with a rider
  4: `<circle cx="14.2" cy="2.7" r="1.3"/>
      <path d="M12.4 9.9V6c0-1 .8-1.8 1.8-1.8S16 5 16 6v3.9z"/>
      <path fill-rule="evenodd" d="M3.4 10.2 6.6 5.8c.7-1 2.1-.9 2.6.2l1.4 3.4c.4.6 1 .9 1.7.9h4.9c2 0 3.6 1.6 3.6 3.6v1.5c0 .5.3 1 .8 1.3l-.6 1.1c-.9-.4-1.5-1.1-1.8-1.9V21h-1.8l-.3-4.6h-5.2l-.6 4.6H9.4l.2-5.3c-.9-.9-1.4-2.1-1.5-3.4l-.3-1.5c-.7.5-1.7.7-2.6.5zM7.3 7.4a.7.7 0 1 0 0 1.4.7.7 0 0 0 0-1.4z"/>`,
  // Yahhta · Chariot: tiered shrine (pyatthat) on a stepped plinth
  5: `<circle cx="12" cy="1.6" r="1.1"/>
      <path d="M12 2.9 13.6 6.2h-3.2z"/>
      <path d="M9.6 6.9h4.8l1.9 2.2H7.7z"/>
      <path d="M7.4 9.8h9.2l2 2.3H5.4z"/>
      <path fill-rule="evenodd" d="M7 12.8h10v5.6H7zm3.8 1.6v4h2.4v-4a1.2 1.2 0 0 0-2.4 0z"/>
      <rect x="5.4" y="19" width="13.2" height="1.4"/>
      <rect x="3.8" y="21" width="16.4" height="1.6"/>`,
  // Ne · Pawn: seated soldier, cone helmet, round shield held in front
  6: `<path d="M12 3.2 14.6 7.4H9.4z"/>
      <circle cx="12" cy="9.6" r="2.1"/>
      <path fill-rule="evenodd" d="M7.4 16.9c0-2.8 1.5-4.7 3.4-5h2.4c1.9.3 3.4 2.2 3.4 5zM12 11.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4z"/>
      <path fill-rule="evenodd" d="${BASE_LAP}M12 11.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4z"/>
      <path fill-rule="evenodd" d="M12 12.9a3.1 3.1 0 1 1 0 6.2 3.1 3.1 0 0 1 0-6.2zm0 2.1a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/>`
  };

  const defs = Object.keys(GLYPHS).map(t => `<symbol id="sg-${t}" viewBox="0 0 24 24">${GLYPHS[t]}</symbol>`).join('');
  const holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  holder.setAttribute('aria-hidden', 'true');
  holder.setAttribute('width', '0'); holder.setAttribute('height', '0');
  holder.style.position = 'absolute';
  holder.innerHTML = `<defs>${defs}
    <symbol id="sg-star" viewBox="0 0 24 24"><path d="m12 17.3 4.9 3-1.3-5.6L20 11l-5.7-.5L12 5.2 9.7 10.5 4 11l4.4 3.7-1.3 5.6z"/></symbol></defs>`;
  document.body.prepend(holder);

  const IMG = { 1: 'K', 2: 'G', 3: 'E', 4: 'N', 5: 'R', 6: 'P' };
  // Piece sets players can choose by name: carved pieces with gold details,
  // Konbaung-era court and army figures, modern red-and-black icon pieces, or line-drawn
  // figures on plinths named after Shwe Kyin U Bha.
  const SETS = {
    carved: { dir: 'img/pieces/', disc: false },
    konbaung: { dir: 'img/pieces/konbaung/', disc: false },
    modern: { dir: 'img/pieces/modern/', darkDir: 'img/pieces/modern-dark/', disc: false },
    ubha: { dir: 'img/pieces/ubha/', disc: false }
  };
  window.PIECE_SETS = Object.keys(SETS);
  let current = 'carved';
  try { let v = localStorage.getItem('sittuyin-set'); if (v === 'line') v = 'modern'; if (SETS[v]) current = v; } catch (e) { /* storage blocked */ }
  window.getPieceSet = () => current;
  window.setPieceSet = name => {
    if (!SETS[name]) return;
    current = name;
    try { localStorage.setItem('sittuyin-set', name); } catch (e) { /* ignore */ }
  };
  window.pieceSVG = function (p, extraClass, setName) {
    const t = p & 7, side = p >> 3, set = SETS[setName] || SETS[current];
    const file = `${side ? 'b' : 'r'}${IMG[t]}.webp?v=129`;
    const img = (dir, cls) => `<image${cls ? ` class="${cls}"` : ''} href="${dir}${file}" x="${set.disc ? 3 : 0}" y="${set.disc ? 3 : 0}" width="${set.disc ? 42 : 48}" height="${set.disc ? 42 : 48}" preserveAspectRatio="xMidYMid meet"/>`;
    // a set may ship a dark-theme version (white outlines), shown when the device is in dark mode
    const pics = set.darkDir ? img(set.dir, 'pc-img-light') + img(set.darkDir, 'pc-img-dark') : img(set.dir);
    const body = set.disc ? `<circle class="pc-disc" cx="24" cy="24" r="22.5"/>${pics}` : pics;
    return `<svg class="pc side${side} pc-${setName && SETS[setName] ? setName : current} ${extraClass || ''}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${body}</svg>`;
  };
})();
