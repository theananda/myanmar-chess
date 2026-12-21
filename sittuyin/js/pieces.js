/* Sittuyin pieces drawn in the Material icon style: filled geometric glyphs on a
 * 24-unit grid with rounded joins and negative-space detail, set on a round token.
 * Motifs follow traditional Myanmar pieces. Colours come from CSS custom
 * properties (--face, --ink), so one set of symbols serves both sides. */
(function () {
  'use strict';
  const GLYPHS = {
    // Min-gyi · King: tiered pyatthat roof with a hti finial
    1: `<circle cx="12" cy="3.4" r="1.25"/>
        <path d="M12 5.2 14.6 8.6H9.4z"/>
        <path d="M9.1 9.6h5.8l2.3 2.6H6.8z"/>
        <path d="M6.3 13.2h11.4l2.3 2.6H4z"/>
        <path fill-rule="evenodd" d="M6.5 16.8h11v4.2h-11zm4.2 1.4v2.8h2.6v-2.8a1.3 1.3 0 0 0-2.6 0z"/>`,
    // Sit-ke · General: royal parasol
    2: `<circle cx="12" cy="3.2" r="1.25"/>
        <rect x="11.2" y="4" width="1.6" height="2.4" rx=".6"/>
        <path d="M3.5 12.6C4.3 8.6 7.8 5.8 12 5.8s7.7 2.8 8.5 6.8c-1-.6-2-.6-2.9 0-.9-.6-2-.6-2.9 0-.9-.6-2-.6-2.7 0-.8-.6-1.8-.6-2.7 0-.9-.6-2-.6-2.9 0-.9-.6-1.9-.6-2.9 0z"/>
        <rect x="11.1" y="12" width="1.8" height="6.6" rx=".7"/>
        <rect x="7" y="18.4" width="10" height="2.6" rx="1.3"/>`,
    // Sin · Elephant: side view carrying a howdah
    3: `<path d="M5.5 7.6 8.6 5l3.1 2.6z"/>
        <rect x="6" y="7.4" width="5.2" height="1.6" rx=".4"/>
        <path fill-rule="evenodd" d="M3 18.6v-6.2C3 10.5 4.6 9 6.5 9h8.2c.6-.9 1.6-1.4 2.7-1.4 2 0 3.6 1.6 3.6 3.6v6.3c0 .9-.7 1.5-1.5 1.5s-1.4-.6-1.4-1.4v-2.3l-.6.3V21h-2.6v-3.6H8.4V21H5.8v-3.3c-.9.3-1.9.6-2.8.9zm14.3-7.7a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8zM13 10.6c-1 0-1.8.9-1.8 2s.8 2.1 1.8 2.1h1.1v-4.1z"/>`,
    // Myin · Horse: arched head with a plume
    4: `<path d="M12.6 2.2 14.4 1l.3 3.4-1.6.6z"/>
        <path fill-rule="evenodd" d="M6.5 21h11.2c0-3.1-.8-5.2-.8-7.7 0-4.5-2.6-8-6.2-8.6l-.6-1.5-1.7 1.8-3.6 4.9c-.7 1 -.4 2.3.6 2.9l.6.4c.8.5 1.8.3 2.4-.4l1.6-1.6c.2 1.9-.8 3.2-2.2 4.6-1 1-1.5 2.6-1.3 5.2zm4.2-11.9a1 1 0 1 0 0-2 1 1 0 0 0 0 2z"/>`,
    // Yahhta · Chariot: canopied chariot on a spoked wheel
    5: `<circle cx="12" cy="2.9" r="1.2"/>
        <path d="M12 4 20 8.6H4z"/>
        <rect x="5.4" y="8.4" width="1.8" height="3" rx=".4"/>
        <rect x="16.8" y="8.4" width="1.8" height="3" rx=".4"/>
        <path d="M3 11.6h18l-1.6 3.6H4.6z"/>
        <path fill-rule="evenodd" d="M12 15.2a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8zm0 2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z"/>`,
    // Ne · Pawn: bell-shaped stupa
    6: `<circle cx="12" cy="3.6" r="1.25"/>
        <path d="M12 5.4 13.6 10h-3.2z"/>
        <path d="M5.6 16.6C5.6 13 8.3 10.6 12 10.6s6.4 2.4 6.4 6z"/>
        <rect x="4.5" y="17.6" width="15" height="3.2" rx="1.2"/>`
  };

  const defs = Object.keys(GLYPHS).map(t => `<symbol id="sg-${t}" viewBox="0 0 24 24">${GLYPHS[t]}</symbol>`).join('');
  const holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  holder.setAttribute('aria-hidden', 'true');
  holder.setAttribute('width', '0'); holder.setAttribute('height', '0');
  holder.style.position = 'absolute';
  holder.innerHTML = `<defs>${defs}
    <symbol id="sg-star" viewBox="0 0 24 24"><path d="m12 17.3 4.9 3-1.3-5.6L20 11l-5.7-.5L12 5.2 9.7 10.5 4 11l4.4 3.7-1.3 5.6z"/></symbol></defs>`;
  document.body.prepend(holder);

  window.pieceSVG = function (p, extraClass) {
    const t = p & 7, side = p >> 3;
    return `<svg class="pc side${side} ${extraClass || ''}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <circle class="pc-face" cx="24" cy="24" r="21.5"/>
      <use class="pc-ink" href="#sg-${t}" x="8.5" y="8" width="31" height="31"/></svg>`;
  };
})();
