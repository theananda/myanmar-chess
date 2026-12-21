/* Flat, material-style piece tokens inspired by carved Myanmar chess pieces.
 * Each glyph sits on a round token; colours come from CSS custom properties
 * (--face, --edge, --ink, --accent) so one set of symbols serves both sides. */
(function () {
  'use strict';
  const INK = 'style="fill:var(--ink)"';
  const ACC = 'style="fill:var(--accent)"';
  const ACC_STROKE = 'style="fill:none;stroke:var(--accent);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round"';
  const INK_STROKE = 'style="fill:none;stroke:var(--ink);stroke-width:3.6;stroke-linecap:round"';

  const GLYPHS = {
    // Min-gyi · King: a tiered pyatthat roof crowned with a hti finial
    1: `
      <rect x="35" y="63" width="30" height="9" rx="1.5" ${INK}/>
      <rect x="44" y="65.5" width="12" height="6.5" rx="1" ${ACC}/>
      <path d="M24 63 L35 53.5 L65 53.5 L76 63 Z" ${INK}/>
      <path d="M30.5 53.5 L39.5 45.5 L60.5 45.5 L69.5 53.5 Z" ${INK}/>
      <path d="M36.5 45.5 L43.5 38.5 L56.5 38.5 L63.5 45.5 Z" ${INK}/>
      <path d="M45 38.5 L50 23 L55 38.5 Z" ${INK}/>
      <circle cx="50" cy="20.5" r="2.6" ${INK}/>
      <path d="M33 58 H67 M38.5 49.5 H61.5 M43 42 H57" ${ACC_STROKE}/>`,
    // Sit-ke · General: a royal parasol (hti) above a slender stand
    2: `
      <path d="M26 48 Q50 24 74 48 Q68 45 62 48 Q56 45 50 48 Q44 45 38 48 Q32 45 26 48 Z" ${INK}/>
      <path d="M46.5 33 L50 21 L53.5 33 Z" ${INK}/>
      <circle cx="50" cy="19" r="2.4" ${INK}/>
      <rect x="47.8" y="47" width="4.4" height="20" rx="1.5" ${INK}/>
      <rect x="37" y="66" width="26" height="7" rx="2" ${INK}/>
      <path d="M36 41 Q50 32 64 41" ${ACC_STROKE}/>`,
    // Sin · Elephant: side view carrying a small howdah
    3: `
      <path d="M24 64 L24 48 Q24 39 34 38.5 L58 38.5 Q62 32 69 34.5 Q77 38 77 47 L77 59 Q77 66 72.5 66 Q69.5 66 69.5 63 L71.5 62 Q73 60 72.5 56 L71.5 52.5 Q68 55.5 64.5 54 L64.5 66 L57.5 66 L57.5 57 L38 57 L38 66 L31 66 L31 57.5 Q27 59 24 64 Z" ${INK}/>
      <path d="M33 38.5 L33 33 L53 33 L53 38.5 Z" ${INK}/>
      <path d="M30.5 33 L43 24.5 L55.5 33 Z" ${INK}/>
      <path d="M59 41.5 Q66 40 66.5 46.5 Q65 52 59 50.5 Z" ${ACC}/>
      <circle cx="70.5" cy="42.5" r="1.7" ${ACC}/>
      <path d="M36.5 34.5 V38 M49.5 34.5 V38" ${ACC_STROKE}/>`,
    // Myin · Horse: arched head with a plumed headdress
    4: `
      <path d="M65 72 L35 72 Q34 62 43 55 Q37 55 33 51.5 Q29.5 47.5 32 43.5 L44 33 Q46.5 26 54 25 Q67 26 70.5 41 Q73 56 65 72 Z" ${INK}/>
      <path d="M53 25.5 L55.5 15 L60.5 26.5 Z" ${INK}/>
      <circle cx="56" cy="14" r="2.6" ${INK}/>
      <circle cx="47.5" cy="38" r="2" ${ACC}/>
      <path d="M58.5 31 Q66 40 64 58 M36.5 47 L40 46" ${ACC_STROKE}/>`,
    // Yahhta · Chariot: a canopied war chariot on a spoked wheel
    5: `
      <path d="M29 39 L50 25 L71 39 Z" ${INK}/>
      <circle cx="50" cy="23" r="2.4" ${INK}/>
      <rect x="33" y="38" width="4" height="10" ${INK}/>
      <rect x="63" y="38" width="4" height="10" ${INK}/>
      <path d="M26 47.5 L74 47.5 L70 56.5 L30 56.5 Z" ${INK}/>
      <circle cx="50" cy="64" r="10.5" ${INK}/>
      <circle cx="50" cy="64" r="6.5" ${ACC_STROKE}/>
      <path d="M50 57.5 V70.5 M43.5 64 H56.5" ${ACC_STROKE}/>
      <path d="M74 52 L82 52" ${INK_STROKE}/>`,
    // Ne · Pawn: a small bell-shaped stupa
    6: `
      <path d="M33 65 Q33 47 50 43 Q67 47 67 65 Z" ${INK}/>
      <path d="M45 43.5 L50 29 L55 43.5 Z" ${INK}/>
      <circle cx="50" cy="26.5" r="2.6" ${INK}/>
      <rect x="29" y="64" width="42" height="7" rx="2" ${INK}/>
      <path d="M38 56 H62" ${ACC_STROKE}/>`
  };

  // Inject one shared <svg> of symbols.
  const defs = Object.keys(GLYPHS).map(t => `<symbol id="sg-${t}" viewBox="0 0 100 100">${GLYPHS[t]}</symbol>`).join('');
  const holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  holder.setAttribute('aria-hidden', 'true');
  holder.setAttribute('width', '0'); holder.setAttribute('height', '0');
  holder.style.position = 'absolute';
  holder.innerHTML = `<defs>${defs}
    <symbol id="sg-token" viewBox="0 0 100 100">
      <circle cx="50" cy="53" r="44" style="fill:var(--edge)"/>
      <circle cx="50" cy="50" r="44" style="fill:var(--face)"/>
      <circle cx="50" cy="50" r="38" style="fill:none;stroke:var(--ring);stroke-width:1.6"/>
    </symbol>
    <symbol id="sg-star" viewBox="0 0 100 100">
      <path d="M50 18 L59.5 39 L82 41.5 L65 56.5 L70 79 L50 67.5 L30 79 L35 56.5 L18 41.5 L40.5 39 Z"/>
    </symbol></defs>`;
  document.body.prepend(holder);

  window.pieceSVG = function (p, extraClass) {
    const t = p & 7, side = p >> 3;
    return `<svg class="pc side${side} ${extraClass || ''}" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <use href="#sg-token"/><use href="#sg-${t}" x="-6" y="-5" width="112" height="112"/></svg>`;
  };
})();
