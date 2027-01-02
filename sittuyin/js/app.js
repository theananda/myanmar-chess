/* Sittuyin app: home, tutorial and play views. */
(function () {
  'use strict';
  const S = window.Sittuyin;
  const { K, G, E, N, R, P, pc, typeOf, sideOf, sqName, sqFrom, mFrom, mTo, mPromo } = S;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const TYPE_KEY = { 1: 'K', 2: 'G', 3: 'E', 4: 'N', 5: 'R', 6: 'P' };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- language ----------
  let lang = 'my';
  try { lang = localStorage.getItem('sittuyin-lang') || 'my'; } catch (e) { /* storage blocked */ }
  const t = (k, vars) => {
    let s = (I18N[lang] && I18N[lang][k]) ?? I18N.en[k] ?? k;
    if (vars) for (const v in vars) s = s.replace('{' + v + '}', vars[v]);
    return s;
  };
  const sideName = side => t(side === 0 ? 'green' : 'black');

  function applyLang() {
    document.documentElement.lang = lang;
    $$('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
    $$('[data-t-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.tAria)));
    $$('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    renderPiecesGrid();
    renderSetSwitches();
    renderLesson();
    renderArrangements();
    renderHome();
    const used = [6, 11, 12, 14, 15, 16, 17];
    $('#book-toc').innerHTML = I18N[lang].toc.map((x, i) => `<li${used.includes(i + 1) ? ' class="in-app"' : ''}><span class="tn">${lang === 'my' ? toMyNum(i + 1) : i + 1}</span>${x}</li>`).join('');
    gamesBoard.refresh(); renderGames(true);
    renderReview(); renderMine();
    if (pzPos) renderPuzzle();
    renderOnlineDialog();
    renderKept();
    if (account) showGoogleButton();
    if (game) { if (game.phase === 'over') showResultBanner(); renderStrips(); renderStatus(); renderTray(); renderMoveList(); renderActions(); }
  }
  $$('.lang button').forEach(b => b.addEventListener('click', () => {
    lang = b.dataset.lang;
    try { localStorage.setItem('sittuyin-lang', lang); } catch (e) { /* ignore */ }
    applyLang();
  }));

  // ---------- views ----------
  let view = 'home';
  const NEW_HOME = window.SITTUYIN_NEW_HOME || ''; // set only at the old address on GitHub Pages
  const counts = window.SITTUYIN_SERVER ? createCounts(window.SITTUYIN_SERVER) : { add() {}, once() {}, today() {}, async now() {} };
  function show(v) {
    if (here) scrolls[here.i] = window.scrollY;
    if (v !== view && (v === 'learn' || v === 'puzzles')) counts.add('page.' + v);
    view = v;
    const panel = v === 'history' ? 'games' : v; // past games use the same replay screen
    $$('[data-viewpanel]').forEach(p => { p.hidden = p.dataset.viewpanel !== panel; });
    $$('.nav button').forEach(b => { if (b.dataset.view === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (v === 'play' && !game) openNewGame();
    if (game) renderDrawDialog();
    if (v === 'learn') { renderLesson(); showPick('learn'); countLesson(); }
    if (v === 'puzzles' && typeof renderPuzzle === 'function') { pzBoard.refresh(); renderPuzzle(); }
    if (v === 'home') renderHome();
    if (v === 'review') showReview(); else stopReview();
    if (v === 'mine' || v === 'puzzles') renderMine();
    if (v === 'games' || v === 'history') openReplays(v === 'history'); else if (typeof stopAuto === 'function' && gTimer) stopAuto();
    queueSync();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // ---------- back button and back gesture ----------
  // Every screen, and every dialog open on top of it, is one step in the browser's history,
  // so the phone's back gesture closes the dialog or returns to the screen before.
  // Home is always the first step: back from there leaves the app.
  // A step is { i: screens below this one, v: view, d: dialogs open }, at position i + d.
  const VIEWS = ['home', 'learn', 'games', 'history', 'play', 'book', 'puzzles', 'mine', 'review'];
  const scrolls = []; // where each earlier screen was scrolled to
  const dialogs = []; // open dialogs, the top one last
  let here = null, moving = false, syncQueued = false;
  function step(how, i, v, d) { here = { i, v, d }; history[how](here, '', '#' + v); }
  function move(n) { moving = true; history.go(n); }
  // Runs once after a tap is fully handled, so closing a dialog and changing screen count as one step.
  function queueSync() {
    if (syncQueued) return;
    syncQueued = true;
    queueMicrotask(() => { syncQueued = false; syncHistory(); });
  }
  function syncHistory() {
    if (!here || moving) return; // when moving, popstate calls this again
    const open = dialogs.length;
    if (view === 'home' && here.i > 0) { move(-here.i - here.d); return; }
    if (view !== here.v) {
      if (here.d > 1) { move(1 - here.d); return; }
      step(here.d ? 'replaceState' : 'pushState', here.i + 1, view, 0);
    }
    if (open < here.d) { move(open - here.d); return; }
    while (here.d < open) step('pushState', here.i, view, here.d + 1);
  }
  window.addEventListener('popstate', e => {
    const s = e.state;
    if (!s || !VIEWS.includes(s.v)) { // the address was edited by hand
      const v = location.hash.slice(1);
      step('replaceState', here.i + here.d + 1, VIEWS.includes(v) ? v : view, 0);
    } else here = s;
    if (moving) { moving = false; syncHistory(); return; }
    while (dialogs.length > here.d) {
      const d = dialogs.pop();
      if (d.open && d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close();
    }
    if (here.v !== view) {
      const top = scrolls[here.i] || 0;
      show(here.v);
      window.scrollTo({ top, behavior: 'auto' });
    }
    queueSync();
  });
  const dialogWatch = new MutationObserver(list => {
    for (const { target: d } of list) {
      const at = dialogs.indexOf(d);
      if (d.open && at < 0) { d.returnValue = ''; dialogs.push(d); } // forget the last answer, or going back would repeat it
      else if (!d.open && at >= 0) dialogs.splice(at, 1);
    }
    queueSync();
  });
  $$('dialog').forEach(d => dialogWatch.observe(d, { attributes: true, attributeFilter: ['open'] }));
  function bootHistory() {
    history.scrollRestoration = 'manual';
    const s = history.state;
    if (s && VIEWS.includes(s.v)) here = s; // reloaded, or back from another page
    else step('replaceState', 0, 'home', 0);
  }
  $$('.nav button').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-go]');
    if (!b) return;
    if (b.dataset.lesson != null) { show('learn'); openLesson(+b.dataset.lesson); return; }
    if (b.dataset.puzzle != null) { show('puzzles'); openPuzzle(+b.dataset.puzzle); return; }
    if (b.dataset.game != null) { show('games'); loadGame(GAMES.findIndex(x => x.g.id === b.dataset.game)); return; }
    show(b.dataset.go);
    if (b.dataset.anchor) $('#' + b.dataset.anchor).scrollIntoView();
  });

  // ---------- board component ----------
  function makeBoard(host, opts) {
    opts = opts || {};
    host.innerHTML = `<div class="board-frame"><div class="board-inner">
      <div class="squares"></div>
      <svg class="lines" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" y1="0" x2="8" y2="8"/><line x1="8" y1="0" x2="0" y2="8"/></svg>
      <div class="pieces"></div></div></div>`;
    if (opts.static) host.classList.add('static');
    const inner = $('.board-inner', host), sqWrap = $('.squares', host), layer = $('.pieces', host);
    const btns = new Array(64), els = new Array(64).fill(null);
    let flipped = false, cur = new Int8Array(64);

    const disp = s => { const r = s >> 3, f = s & 7; return flipped ? { col: 7 - f, row: r } : { col: f, row: 7 - r }; };
    function buildSquares() {
      sqWrap.innerHTML = '';
      for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
        const f = flipped ? 7 - col : col, r = flipped ? row : 7 - row, s = r * 8 + f;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'sq'; b.dataset.sq = s;
        if (opts.static) b.tabIndex = -1;
        let coords = '';
        if (row === 7) coords += `<span class="coord file">${'abcdefgh'[f]}</span>`;
        if (col === 0) coords += `<span class="coord rank">${r + 1}</span>`;
        b.innerHTML = coords;
        b.addEventListener('click', () => opts.onSquare && opts.onSquare(s));
        sqWrap.appendChild(b); btns[s] = b;
      }
      labelSquares();
    }
    function labelSquares() {
      for (let s = 0; s < 64; s++) {
        const p = cur[s];
        const name = p ? `${t(sideOf(p) === 0 ? 'green' : 'black')} ${t('piece' + TYPE_KEY[typeOf(p)])}` : '';
        btns[s].setAttribute('aria-label', sqName(s) + (name ? ', ' + name : ''));
      }
    }
    function place(el, s) { const d = disp(s); el.style.transform = `translate(${d.col * 100}%, ${d.row * 100}%)`; }
    function makeEl(p, s, animate) {
      const el = document.createElement('div');
      el.className = 'piece' + (animate ? ' enter' : '');
      el.dataset.p = p; el.innerHTML = pieceSVG(p);
      place(el, s); layer.appendChild(el); return el;
    }
    function render(b, move) {
      if (move && !reduceMotion) {
        const f = move.from, to = move.to;
        const el = els[f];
        if (el && f !== to) {
          if (els[to]) { els[to].remove(); }
          els[to] = el; els[f] = null; place(el, to);
          el.style.zIndex = 6; setTimeout(() => { el.style.zIndex = ''; }, 220);
        }
      }
      for (let s = 0; s < 64; s++) {
        const p = b[s], el = els[s];
        if (p && el && +el.dataset.p === p) continue;
        if (el) { el.remove(); els[s] = null; }
        if (p) els[s] = makeEl(p, s, !!move);
      }
      cur = Int8Array.from(b);
      labelSquares();
    }
    function hardRender(b) { layer.innerHTML = ''; els.fill(null); render(b); }
    function refresh() { hardRender(cur); }
    function mark(m) {
      for (let s = 0; s < 64; s++) {
        const b = btns[s];
        const cls = ['sq'];
        for (const k in m) { const v = m[k]; if (v && (v instanceof Set ? v.has(s) : v === s)) cls.push(k); }
        b.className = cls.join(' ');
        const wantStar = (m.star && m.star.has(s)) || (m.promosq && m.promosq.has(s));
        const star = $('.star', b);
        if (wantStar && !star) b.insertAdjacentHTML('beforeend', '<svg class="star" viewBox="0 0 100 100" aria-hidden="true"><use href="#sg-star"/></svg>');
        else if (!wantStar && star) star.remove();
      }
    }
    function setFlipped(v) { if (v === flipped) return; flipped = v; buildSquares(); hardRender(cur); }
    function banner(html) {
      const old = $('.board-banner', inner); if (old) old.remove();
      if (html) inner.insertAdjacentHTML('beforeend', `<div class="board-banner" role="status">${html}</div>`);
      return $('.board-banner', inner);
    }
    buildSquares();
    return { render, hardRender, refresh, mark, setFlipped, banner, get flipped() { return flipped; }, focusSquare: s => btns[s] && btns[s].focus() };
  }

  // ---------- home ----------
  const heroBoard = makeBoard($('#hero-board'), { static: true });
  (function () {
    const b = S.emptyBoardWithPawns(); S.applyTemplate(b, 0, 0); S.applyTemplate(b, 1, 0);
    heroBoard.hardRender(b);
  })();
  // ---------- board look and size ----------
  // Two separate choices, kept on the device. Both are CSS only, through data-board and data-size on <html>.
  const LOOKS = { board: ['wood', 'white'], size: ['normal', 'big'] };
  const look = { board: 'wood', size: 'normal' };
  try {
    const b = localStorage.getItem('sittuyin-board'), z = localStorage.getItem('sittuyin-size');
    if (LOOKS.board.includes(b)) look.board = b;
    // the white board first came as one large option (v108-v109): keep it large for those who chose it
    look.size = LOOKS.size.includes(z) ? z : b === 'white' ? 'big' : 'normal';
  } catch (e) { /* storage blocked */ }
  Object.assign(document.documentElement.dataset, look);
  function setLook(kind, v) {
    look[kind] = v;
    document.documentElement.dataset[kind] = v;
    try { for (const k in look) localStorage.setItem('sittuyin-' + k, look[k]); } catch (e) { /* ignore */ }
  }
  // ---------- piece set and board switches ----------
  function renderSetSwitches() {
    $$('[data-king]').forEach(el => { el.innerHTML = pieceSVG(pc(+el.dataset.king, K)); });
    $$('[data-set-host]').forEach(host => {
      const name = 'pset-' + host.dataset.setHost;
      host.innerHTML = `<p class="label">${t('pieceSet')}</p><div class="seg seg-sets" role="radiogroup" aria-label="${t('pieceSet')}">` +
        PIECE_SETS.map(st => `<label><input type="radio" name="${name}" value="${st}" ${st === getPieceSet() ? 'checked' : ''}>
          <span>${pieceSVG(pc(0, K), '', st)}${t('set_' + st)}</span></label>`).join('') + '</div>' +
        Object.keys(LOOKS).map(kind => `<p class="label">${t('look_' + kind)}</p><div class="seg" role="radiogroup" aria-label="${t('look_' + kind)}">` +
          LOOKS[kind].map(v => `<label><input type="radio" name="${kind}-${host.dataset.setHost}" data-look="${kind}" value="${v}" ${v === look[kind] ? 'checked' : ''}>
            <span><i class="look-mini ${v}" aria-hidden="true">${pieceSVG(pc(0, K))}</i>${t('look_' + v)}</span></label>`).join('') + '</div>').join('');
      $$('[data-look]', host).forEach(inp => inp.addEventListener('change', () => setLook(inp.dataset.look, inp.value)));
      $$('input[name^="pset-"]', host).forEach(inp => inp.addEventListener('change', () => {
        setPieceSet(inp.value);
        [heroBoard, lessonBoard, gameBoard, gamesBoard, pzBoard].forEach(bd => bd && bd.refresh());
        if (pzPos) renderPuzzle();
        renderPiecesGrid(); renderSetSwitches(); renderLesson(); renderHome();
        if (game) renderAll();
      }));
    });
  }

  function renderPiecesGrid() {
    const grid = $('#pieces-grid');
    if (!grid) return;
    const order = [K, G, E, N, R, P];
    grid.innerHTML = order.map((ty, i) => {
      const k = TYPE_KEY[ty];
      return `<div class="card piece-card">${pieceSVG(pc(i % 2, ty))}<div>
        <h3 lang="my">${I18N.my['piece' + k]}</h3>
        <p class="en" lang="en">${I18N.my['piece' + k + 'en']}</p>
        <p class="move">${t('move' + k)}</p></div></div>`;
    }).join('');
  }

  // ---------- tutorial ----------
  // Progress is saved by a lesson's place in this list (its number), so add new lessons at the end and never move one.
  // The order in which they are shown is LESSON_CHAPTERS in i18n.js.
  const LESSONS = [
    { icon: 0, pieces: {}, promoStars: 0 },
    { icon: K, pieces: { d4: [0, K] }, goal: { type: 'reach', piece: K, sq: 'f6' } },
    { icon: G, pieces: { c1: [0, G] }, goal: { type: 'reach', piece: G, sq: 'f4' } },
    { icon: E, pieces: { d2: [0, E] }, goal: { type: 'reach', piece: E, sq: 'f5' } },
    { icon: N, pieces: { b1: [0, N], a2: [0, P], b2: [0, P], c2: [0, P], d2: [0, P] }, goal: { type: 'reach', piece: N, sq: 'd5' } },
    { icon: R, pieces: { a1: [0, R], a6: [1, P], h6: [1, P] }, goal: { type: 'capture' } },
    { icon: P, pieces: { d3: [0, P], e4: [1, N], f5: [1, E] }, goal: { type: 'capture' } },
    { icon: 0, setup: true },
    { icon: G, pieces: { d5: [0, P], b1: [0, K], h8: [1, K], a7: [1, P] }, goal: { type: 'promote' } },
    { icon: K, pieces: { b6: [0, K], h1: [0, R], a8: [1, K] }, goal: { type: 'mate' } },
    { icon: 0, pieces: { e1: [0, K], h2: [0, R], e5: [1, K] } },
    { icon: R, pieces: { a1: [0, R], c1: [0, E], e1: [0, N], g1: [0, G], a3: [0, P], b3: [0, P], c3: [0, P] } },
    { icon: 0, template: 4 },
    // From 13: advice for beginners (U Bha's book, chapters 6 and 14)
    { bk: 14, icon: P, pieces: { b4: [0, P], c3: [0, P], a5: [1, P], c5: [1, P], d6: [1, P] }, goal: { type: 'reach', piece: P, sq: 'c5' } },
    { bk: 6, icon: 0, template: [8, 12] },
    { bk: 14, icon: N, pieces: { d4: [0, N], g2: [0, K], e6: [1, P], d7: [1, P], c7: [1, K] }, zone: ['e6', 'd7'] },
    { bk: 14, icon: K, pieces: { e4: [0, K], c5: [1, N], g6: [1, E], b8: [1, K] }, zone: ['d4', 'e4', 'd5', 'e5'] },
    { bk: 14, icon: R, pieces: { d1: [0, R], g2: [0, K], a3: [0, P], b3: [0, P], c3: [0, P], e4: [0, P], f4: [0, P], g4: [0, P], a6: [1, P], b6: [1, P], c6: [1, P], e5: [1, P], f5: [1, P], g5: [1, P], c7: [1, K] }, zone: ['d2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8'] },
    { bk: 14, icon: N, pieces: { a1: [0, N], e5: [0, N], d4: [0, P], g2: [0, K], c7: [1, K] }, zone: ['a1', 'b1', 'a2', 'b2', 'g1', 'h1', 'g2', 'h2', 'a7', 'b7', 'a8', 'b8', 'g7', 'h7', 'g8', 'h8'] },
    { bk: 14, icon: K, pieces: { g2: [0, K], e3: [0, G], f3: [0, E], b7: [1, R], e8: [1, R], c7: [1, K] } },
    // From 20: strategies (chapters 11, 12, 16 and 17)
    { bk: 11, icon: E, pieces: { c4: [0, E], f4: [0, N] }, zone: ['b5', 'c5', 'd5', 'b3', 'd3', 'e6', 'g6', 'd5', 'h5', 'd3', 'h3', 'e2', 'g2'] },
    { bk: 12, icon: P, pieces: { d4: [0, P], e4: [0, P], a3: [0, P], a4: [0, P], g2: [0, K], d5: [1, P], c7: [1, K] }, zone: ['a3', 'a4'] },
    { bk: 12, icon: G, pieces: { e3: [0, G], b1: [0, K], c5: [1, R], e5: [1, N], h8: [1, K] }, goal: { type: 'reach', piece: G, sq: 'd4' } },
    { bk: 12, icon: P, pieces: { e3: [0, K], d4: [0, P], e5: [0, P], b8: [1, R], g7: [1, K] } },
    { bk: 11, icon: E, pieces: { a6: [0, K], c7: [0, G], c6: [0, E], a8: [1, K] }, goal: { type: 'mate' } },
    { bk: 16, icon: N, pieces: { b2: [0, K], e5: [0, N], h8: [1, K], g8: [1, R], g7: [1, P], h7: [1, P] }, goal: { type: 'mate' } },
    // From 26: checks and setups. src: k = U Kyin Maung and U Tun Hla (1965), m = Maung Maung Aye (1989), with page numbers
    { src: { m: '100–102' }, icon: 0, template: [9, 10], zone: ['d4', 'e4', 'd5', 'e5'] },
    { src: { m: '48' }, icon: R, pieces: { b1: [0, K], e1: [0, R], e3: [0, N], e7: [1, K], a5: [1, R] }, goal: { type: 'check', by: [R], hits: 'a5' } },
    { src: { m: '51' }, icon: N, pieces: { g2: [0, K], b1: [0, R], b3: [0, N], b7: [1, K], d6: [1, P] }, goal: { type: 'check', by: [N, R] } },
    { src: { m: '56' }, icon: N, pieces: { e1: [0, K], c3: [0, N], d3: [0, P], e8: [1, R], c5: [1, K] }, goal: { type: 'check', by: [N] } },
    { src: { m: '52' }, icon: R, pieces: { b1: [0, K], a1: [0, R], d4: [1, K], g4: [1, R] }, goal: { type: 'reach', piece: R, sq: 'a4' } },
    { src: { m: '65' }, icon: K, pieces: { d3: [0, K], d4: [1, N], g8: [1, K] }, zone: ['c4', 'e4', 'd5', 'd3'] },
    { src: { m: '116–117' }, icon: 0, template: [7, 9] },
    { src: { k: '264–266' }, icon: 0, template: [8, 12], shift: ['c7', 'b6'], line: 'e4-d5 e6-d5 b3-b4 a5-b4 a3-b4 c5-c4 e3-d4 e7-e6 g4-g5 e6-f5' },
    // From 34: catching the king: step through the book's moves, then play the last one
    { src: { m: '108–109' }, icon: R, pieces: { f5: [0, K], f3: [0, G], c1: [0, R], d5: [1, K] }, goal: { type: 'mate' }, line: 'f3-e4 d5-d4 c1-c6 d4-e3 c6-d6 e3-f2 f5-f4 f2-e2 e4-f3 e2-f2 d6-d8 f2-e1 f4-g3 e1-f1' },
    { src: { m: '105–106', k: '75–84' }, icon: R, pieces: { e3: [0, K], a1: [0, R], d5: [1, K] }, goal: { type: 'mate' }, line: 'a1-a5 d5-e6 e3-e4 e6-d6 a5-e5 d6-c6 e5-d5 c6-b6 e4-d4 b6-c6 d4-c4 c6-b6 d5-c5 b6-a6 c5-b5 a6-a7 c4-c5 a7-a6 c5-c6 a6-a7 b5-a5 a7-b8 a5-a4 b8-c8' },
    { src: { m: '109–110' }, icon: E, pieces: { b2: [0, K], c4: [0, E], d4: [0, N], b6: [1, K] }, goal: { type: 'mate' }, line: 'b2-c3 b6-c7 c4-d5 c7-d7 d4-f5 d7-c7 c3-c4 c7-d7 c4-c5 d7-c8 d5-c6 c8-b8 f5-d6 b8-a7 c5-b5 a7-b8 b5-b6 b8-a8' },
    { src: { m: '106–108' }, icon: E, pieces: { d2: [0, K], d3: [0, G], c2: [0, E], a3: [1, K] }, goal: { type: 'mate' }, line: 'c2-c3 a3-a4 d3-c4 a4-a3 d2-c2 a3-a4 c4-b3 a4-a3 c3-b2 a3-b4 c2-d3 b4-c5 d3-e4 c5-d6 e4-f5 d6-e7 b2-c3 e7-f7 c3-d4 f7-g7 f5-g5 g7-f7 b3-c4 f7-e6 c4-d5 e6-f7 d4-c5 f7-e7 g5-g6 e7-d7 g6-f7 d7-c7 d5-c6 c7-d8 c5-b6 d8-c8 f7-e7 c8-b8 c6-d7 b8-a8 e7-d6 a8-b8 d6-c6 b8-a8 c6-b5 a8-b8 b5-a6 b8-a8' },
    { src: { m: '103–104' }, icon: N, pieces: { b2: [0, K], e6: [0, G], d5: [0, N], b7: [1, K] }, goal: { type: 'mate' }, line: 'e6-d7 b7-a6 d7-c6 a6-a5 b2-b3 a5-a6 b3-b4 a6-a7 b4-a5 a7-b8 c6-d7 b8-b7 a5-b5 b7-a7 d5-c7 a7-b7 c7-a6 b7-a8 a6-c5 a8-b8 b5-c6 b8-a7 c6-c7 a7-a8 c7-b6 a8-b8 c5-a6 b8-a8 a6-c7 a8-b8 c7-b5 b8-a8 b5-a7 a8-b8 d7-c8 b8-a8 c8-b7 a8-b8' },
    { src: { m: '134–135' }, icon: N, pieces: { d4: [0, K], c3: [0, N], f3: [0, N], e6: [1, K] } },
    // From 40: starting positions, the eight standard setups, each against its answer, then the swapped general.
    { bk: 6, src: { m: '113–114' }, icon: K, template: [7, 9], goal: { type: 'place', piece: K } },
    { bk: 6, src: { m: '114' }, icon: N, template: [9, 10], goal: { type: 'place', piece: N } },
    { bk: 6, src: { m: '114' }, icon: N, template: [10, 11], goal: { type: 'place', piece: N } },
    { bk: 6, src: { m: '117' }, icon: N, template: [11, 8], goal: { type: 'place', piece: N } },
    { bk: 6, src: { m: '115', k: '264–265' }, icon: N, template: [8, 12], goal: { type: 'place', piece: N } },
    { bk: 6, src: { m: '117–120' }, icon: N, template: [12, 13], goal: { type: 'place', piece: N } },
    { bk: 6, src: { m: '115' }, icon: G, template: [13, 14], goal: { type: 'place', piece: G } },
    { bk: 6, src: { m: '117' }, icon: E, template: [14, 8], goal: { type: 'place', piece: E } },
    { src: { m: '118', k: '267' }, icon: G, template: ['f1 f3 e3 f2 e2 g3 c1 d1', 8], goal: { type: 'place', piece: G } },
    // From 49: openings and gambits. Misprints in the 1965 book, read from the position and its diagrams:
    // p. 269 move 6 prints h5–h4 for h6–h5; p. 270 prints c5 for d5 at move 3 and d5 for d4 at move 7.
    { src: { m: '120–122, 136' }, icon: P, template: [8, 12], zone: ['d4', 'e4', 'd5', 'e5'], goal: { type: 'reach', piece: P, sq: 'g5' } },
    { src: { k: '267' }, icon: 0, template: ['f1 f3 e3 f2 e2 g3 c1 d1', 8], line: 'e4-d5 e6-d5 c3-c4 d5-d4 e3-e4 b5-b4 e4-d5 f6-f5 g4-g5 h6-h5' },
    { src: { k: '268' }, icon: 0, template: [4, 'c8 c6 b6 c7 d6 d7 e8 f8'], line: 'a3-a4 b5-b4 e4-d5 e6-d5 d3-d4 b4-c3 c2-c3 f6-f5 d4-c5 b6-c5' },
    { src: { k: '269' }, icon: 0, template: [10, 'b7 c6 b6 e7 d7 f7 d8 f8'], line: 'e4-d5 e6-d5 b3-b4 a5-b4 a3-b4 c5-c4 e3-d4 e7-e6 e2-g3 c4-d3 c2-d3 h6-h5' },
    { src: { k: '270' }, icon: 0, template: ['f1 f3 e3 f2 e2 g3 b1 d1', 'b7 d6 b6 c6 c7 e7 d8 f8'], line: 'd3-d4 e6-e5 f4-e5 f6-e5 e4-d5 c6-d5 f3-e4 e5-d4 c3-d4 c5-d4 e3-d4 d5-d4 e2-d4 d6-e5' },
    { bk: 15, src: { m: '136–138' }, icon: 0, template: [8, 12], line: 'g4-g5 e6-e5 g5-f6 e7-e6 e4-d5 c6-d5 f4-e5 d6-e5 d3-d4 c5-c4 d4-e5 e6-e5 f3-e5 d7-e5 e3-d4 e5-d7 a3-a4 b5-a4 b3-c4 d5-c4' },
    { src: { k: '273–274', m: '131' }, icon: 0, template: [8, 'b6 d6 c6 e7 d7 f7 e8 g8'], line: 'g4-g5 d5-e4 d3-e4 e6-e5 g5-f6 e7-e6 f4-e5 d6-e5 e3-f4 e5-f6 b3-b4 a5-b4 a3-b4 c5-c4 d2-e3 g6-g5 h4-g5 h6-g5 g2-f1 g5-f4 g3-f4 e8-f8' },
    { src: { m: '122, 124' }, icon: P, pieces: { f2: [0, K], d4: [0, G], e5: [0, P], h4: [0, P], b7: [1, K], b6: [1, E], c5: [1, P], h6: [1, P] }, line: 'd4-c5 b6-c5', goal: { type: 'promote' } }
  ];
  LESSONS.forEach(L => { if (L.line) L.line = L.line.split(' ').map(x => x.split('-').map(sqFrom)); });
  const toMyNum = n => String(n).replace(/\d/g, d => '၀၁၂၃၄၅၆၇၈၉'[d]);
  const CHAPTERS = window.LESSON_CHAPTERS, ORDER = CHAPTERS.flat(); // lesson numbers, in the order shown
  const lessonAt = p => p < ORDER.length ? ORDER[p] : LESSONS.length; // past the last one: the closing page
  const placeOf = i => i < LESSONS.length ? ORDER.indexOf(i) : ORDER.length;
  let lessonIdx = 0, lessonDone = new Set((() => { try { return JSON.parse(localStorage.getItem('sittuyin-lessons') || '[]'); } catch (e) { return []; } })()), lpos = null, lsel = -1, llegal = [], lsolved = false, llast = null, lstep = 0, lwrong = ''; // lwrong: the text to show after a wrong answer
  const lessonBoard = makeBoard($('#lesson-board'), { onSquare: onLessonSquare });

  // A setup by its number in S.TEMPLATES, or as squares in the order king, general, elephants, horses, chariots.
  function layArmy(b, side, a) {
    if (typeof a === 'number') S.applyTemplate(b, side, a);
    else a.split(' ').forEach((n, i) => { b[sqFrom(n)] = pc(side, [K, G, E, E, N, N, R, R][i]); });
  }
  // Lessons where the reader adds Red's missing pieces: where they belong, on a board with the whole army.
  let lplace = [];
  function placeSquares(b) {
    const p = pc(0, LESSONS[lessonIdx].goal.piece);
    return (lplace = [...b.keys()].filter(s => b[s] === p));
  }

  function loadLesson(i) {
    lessonIdx = Math.max(0, Math.min(LESSONS.length, i));
    const L = LESSONS[lessonIdx];
    lsel = -1; llegal = []; lsolved = false; llast = null; lstep = 0; lwrong = '';
    let b;
    if (!L) b = new Int8Array(64);
    else if (L.setup) b = S.emptyBoardWithPawns();
    else if (L.template != null) { const tp = [].concat(L.template); b = S.emptyBoardWithPawns(); layArmy(b, 0, tp[0]); layArmy(b, 1, tp[tp.length - 1]); if (L.shift) { const [a, z] = L.shift.map(sqFrom); b[z] = b[a]; b[a] = 0; } }
    else { b = new Int8Array(64); for (const n in L.pieces) { const [sd, ty] = L.pieces[n]; b[sqFrom(n)] = pc(sd, ty); } }
    if (L && L.goal && L.goal.type === 'place') for (const s of placeSquares(b)) b[s] = 0;
    lpos = new S.Position(b, 0);
    lessonBoard.hardRender(lpos.b);
    lessonBoard.banner('');
    renderLesson();
  }
  // Scroll the list beside the board so that the current lesson or puzzle can be seen.
  function showPick(name) {
    const panel = $('#view-' + name), side = $('.a-side', panel), cur = $('.lesson-list [aria-current]', panel);
    if (cur && side.scrollHeight > side.clientHeight) {
      const a = cur.getBoundingClientRect(), b = side.getBoundingClientRect();
      if (a.top < b.top || a.bottom > b.bottom) side.scrollTop += a.top - b.top - (b.height - a.height) / 2;
    }
  }
  // After picking a lesson or puzzle: back to its heading and board, with the list still showing the pick.
  function showFromTop(name) {
    const panel = $('#view-' + name);
    window.scrollTo({ top: 0, behavior: 'auto' });
    $('.a-main', panel).scrollTop = 0;
    showPick(name);
    $('h2', panel).focus({ preventScroll: true });
  }
  function openLesson(i) { loadLesson(i); keepPlace(); showFromTop('learn'); countLesson(); }
  // The lesson opened last, by its number, so that the lessons open there next time.
  function keepPlace() {
    try { localStorage.setItem('sittuyin-lesson-last', String(lessonIdx)); } catch (e) { /* ignore */ }
  }
  function keptPlace() {
    let n = null;
    try { n = localStorage.getItem('sittuyin-lesson-last'); } catch (e) { /* ignore */ }
    return n !== null && /^\d+$/.test(n) && +n <= LESSONS.length ? +n : -1;
  }
  // Where the lessons open: the one opened last; if none is kept on this device, the one after the
  // furthest finished. From the closing page they start again at the first.
  function startLesson() {
    const kept = keptPlace();
    const i = kept >= 0 ? kept : lessonAt(Math.max(-1, ...[...lessonDone].map(d => ORDER.indexOf(d))) + 1);
    return i < LESSONS.length ? i : ORDER[0];
  }
  // Later, as a link to a lesson first shows the screen and then picks the lesson.
  function countLesson() { queueMicrotask(() => { if (view === 'learn' && LESSONS[lessonIdx]) counts.once('lesson.open.' + lessonIdx); }); }
  // Lessons with a line: play the book's moves up to number n.
  function lessonStep(n) {
    const L = LESSONS[lessonIdx], fwd = n === lstep + 1;
    if (!fwd) loadLesson(lessonIdx);
    while (lstep < n) {
      const [a, z] = L.line[lstep++];
      S.make(lpos, S.mv(a, z)); llast = { from: a, to: z };
    }
    if (fwd) lessonBoard.render(lpos.b, llast); else lessonBoard.hardRender(lpos.b);
    if (lstep === L.line.length && !L.goal) markLessonDone(lessonIdx);
    renderLesson();
  }
  // The types of Red's pieces that are giving check.
  function checkers() {
    const p = new S.Position(lpos.b, 0), k = p.king[1];
    return S.genPseudo(p, []).filter(m => mTo(m) === k).map(m => typeOf(p.b[mFrom(m)])).sort();
  }
  function lessonMarks() {
    const L = LESSONS[lessonIdx], m = {};
    if (!L) return m;
    if (lessonIdx === 0 || lessonIdx === 8) {
      m.promosq = new Set(); for (let s = 0; s < 64; s++) if (S.isPromoSquare(0, s)) m.promosq.add(s);
    }
    if (L.setup) {
      m.zone = new Set(S.setupSquares(0, G));
      m['zone-rook'] = new Set(S.setupSquares(0, R));
      for (const s of m['zone-rook']) m.zone.add(s);
    }
    if (L.zone) m.zone = new Set(L.zone.map(sqFrom));
    if (L.goal && L.goal.type === 'place' && !lsolved) m.zone = new Set(S.setupSquares(0, L.goal.piece).filter(s => !lpos.b[s]));
    if (L.goal && L.goal.type === 'reach' && !lsolved) m.star = new Set([sqFrom(L.goal.sq)]);
    if (llast) m.last = new Set([llast.from, llast.to]);
    if (lsel >= 0) {
      m.sel = lsel;
      m.target = new Set(); m.capture = new Set(); m.promo = new Set(); m['promo-here'] = new Set();
      for (const mv of llegal) {
        const to = mTo(mv);
        if (mPromo(mv)) { if (to === lsel) m['promo-here'].add(to); else m.promo.add(to); }
        else if (lpos.b[to]) m.capture.add(to); else m.target.add(to);
      }
    }
    if (lpos.king[1] >= 0 && S.inCheck(lpos, 1)) m.check = lpos.king[1];
    return m;
  }
  function renderLesson() {
    if (!lpos) return;
    const L = LESSONS[lessonIdx];
    const num = x => lang === 'my' ? toMyNum(x) : x;
    $('#lesson-progress').innerHTML = CHAPTERS.map((ch, c) => `<li class="ch-head">${t('chapter')} ${num(c + 1)} · ${t('ch' + c)}</li>` + ch.map((i, n) =>
      `<li><button type="button" class="${lessonDone.has(i) ? 'done' : ''}" ${i === lessonIdx ? 'aria-current="step"' : ''} data-i="${i}">
        <span class="ln">${lessonDone.has(i) ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 18-5.7-5.7 1.4-1.4 4.3 4.3 9.2-9.2 1.4 1.4z"/></svg>' : n + 1}</span><span class="lt">${I18N[lang].lessons[i].title}</span></button></li>`).join('')).join('');
    $$('#lesson-progress button').forEach(b => b.addEventListener('click', () => openLesson(+b.dataset.i)));
    const prev = $('#lesson-prev'), next = $('#lesson-next'), reset = $('#lesson-reset');
    prev.textContent = t('prev'); reset.textContent = t('tryAgain');
    prev.disabled = placeOf(lessonIdx) === 0;
    const task = $('#lesson-task'), actions = $('#lesson-actions');
    actions.innerHTML = '';
    if (!L) {
      $('#lesson-num').textContent = '';
      $('#lesson-src').hidden = true;
      $('#lesson-title').textContent = t('finishTitle');
      $('#lesson-text').textContent = t('finishText');
      task.hidden = true; reset.hidden = true;
      next.textContent = t('ctaPlay');
      lessonBoard.mark({});
      return;
    }
    const txt = I18N[lang].lessons[lessonIdx];
    const c = CHAPTERS.findIndex(ch => ch.includes(lessonIdx));
    $('#lesson-num').textContent = `${t('ch' + c)} · ${t('lesson')} ${CHAPTERS[c].indexOf(lessonIdx) + 1} ${t('of')} ${CHAPTERS[c].length}`;
    const src = $('#lesson-src');
    src.hidden = !L.bk && !L.src;
    if (!src.hidden) {
      const from = Object.keys(L.src || {}).map(k => t(k === 'k' ? 'srcK' : 'srcM', { p: num(L.src[k]) }));
      if (L.bk) from.unshift(t('lessonSrc', { n: num(L.bk) }));
      src.innerHTML = `${from.join(' ')} <button type="button" class="linkish" data-go="book"${L.bk ? '' : ' data-anchor="more-books"'}>${t('bookOpen')}</button>`;
    }
    $('#lesson-title').innerHTML = (L.icon ? pieceSVG(pc(0, L.icon)) : '') + `<span>${txt.title}</span>`;
    $('#lesson-text').textContent = txt.text;
    reset.hidden = !L.goal && !L.line;
    if (L.goal) {
      task.hidden = false;
      task.classList.toggle('ok', lsolved);
      $('#lesson-task-label').textContent = t('taskLabel');
      $('#lesson-task-text').textContent = lsolved ? t('wellDone') : (lwrong && !L.line ? t(lwrong, { n: num(1) }) + ' ' : '') + txt.task;
    } else task.hidden = true;
    next.textContent = placeOf(lessonIdx) === ORDER.length - 1 ? t('finishTitle') : t('next');
    if (L.line) renderLine(L, actions);
    // in-place promotion button
    if (lsel >= 0 && llegal.some(m => mPromo(m) && mTo(m) === lsel)) {
      actions.innerHTML = `<button class="btn btn-primary" type="button">${pieceSVG(pc(0, G))}${t('promoteHere')}</button><span class="note">${t('promoteHint')}</span>`;
      const btn = $('button', actions);
      $('svg', btn).style.cssText = 'width:24px;height:24px';
      btn.addEventListener('click', () => lessonMove(llegal.find(m => mPromo(m) && mTo(m) === lsel)));
    }
    lessonBoard.mark(lessonMarks());
  }
  function renderLine(L, box) {
    const n = L.line.length, num = x => lang === 'my' ? toMyNum(x) : x, last = lstep && L.line[lstep - 1];
    const msg = lsolved ? t('wellDone') : lwrong ? t(lwrong, { n: num(1) }) : !lstep ? t('lnStart', { n: num(Math.ceil(n / 2)) })
      : `${t('rpMove')} ${num(Math.ceil(lstep / 2))} · ${sideName((lstep - 1) % 2)} ${sqName(last[0])}–${sqName(last[1])}` + (lstep === n && L.goal ? ` · ${t(L.goal.type === 'mate' ? 'lnYour' : 'lnTurn')}` : '');
    box.innerHTML = `<div class="line-nav"><button class="btn btn-secondary" type="button" data-d="-1"${lstep ? '' : ' disabled'}>${t('lnPrev')}</button><button class="btn btn-primary" type="button" data-d="1"${lstep < n ? '' : ' disabled'}>${t('lnNext')}</button></div><p class="${lsolved ? 'pz-status ok' : lwrong ? 'pz-status bad' : 'note'}" role="status">${msg}</p>`;
    $$('button', box).forEach(b => b.addEventListener('click', () => {
      const d = +b.dataset.d; lessonStep(lstep + d);
      const again = $(`#lesson-actions [data-d="${d}"]`); if (again && !again.disabled) again.focus();
    }));
  }
  function onLessonSquare(s) {
    const L = LESSONS[lessonIdx];
    if (!L || !L.goal || lsolved || (L.line && lstep < L.line.length)) return;
    if (L.goal.type === 'place') {
      if (lpos.b[s]) return;
      lwrong = lplace.includes(s) ? '' : 'plWrong';
      if (!lwrong) {
        lpos.b[s] = pc(0, L.goal.piece); lpos.recompute();
        lessonBoard.render(lpos.b, null);
        if (lplace.every(x => lpos.b[x])) { lsolved = true; markLessonDone(lessonIdx); }
      }
      renderLesson();
      return;
    }
    if (lsel >= 0) {
      const cand = llegal.filter(m => mTo(m) === s && !(mPromo(m) && s === lsel));
      if (cand.length) { lessonMove(cand[0]); return; }
    }
    const p = lpos.b[s];
    if (p && sideOf(p) === 0 && s !== lsel) {
      lpos.side = 0;
      lsel = s; llegal = S.legalMoves(lpos).filter(m => mFrom(m) === s);
    } else { lsel = -1; llegal = []; }
    renderLesson();
  }
  function lessonMove(m) {
    const L = LESSONS[lessonIdx];
    // Not checkmate: say why and leave the piece where it was, as the puzzles do.
    if (L.goal.type === 'mate') {
      const q = lpos.clone(); S.make(q, m);
      const stuck = !S.legalMoves(q).length;
      lwrong = stuck && S.inCheck(q, 1) ? '' : stuck ? 'pzStale' : 'pzWrongQ';
      if (lwrong) { lsel = -1; llegal = []; renderLesson(); return; }
    }
    S.make(lpos, m);
    llast = { from: mFrom(m), to: mTo(m) };
    lessonBoard.render(lpos.b, llast);
    lsel = -1; llegal = [];
    const g = L.goal;
    let ok = false;
    if (g.type === 'reach') ok = lpos.b[sqFrom(g.sq)] === pc(0, g.piece);
    else if (g.type === 'capture') ok = !Array.from(lpos.b).some(p => p && sideOf(p) === 1);
    else if (g.type === 'promote') ok = S.hasGeneral(lpos, 0);
    else if (g.type === 'check') {
      const hit = g.hits && sqFrom(g.hits);
      ok = String(checkers()) === String(g.by.slice().sort()) && (!g.hits || S.genPseudo(new S.Position(lpos.b, 0), []).some(x => mTo(x) === hit));
    }
    else if (g.type === 'mate') ok = S.inCheck(lpos, 1) && S.legalMoves(lpos).length === 0;
    if (ok) { lsolved = true; markLessonDone(lessonIdx); }
    lpos.side = 0; lpos.recompute();
    renderLesson();
  }
  function markLessonDone(i) {
    counts.once('lesson.done.' + i);
    if (lessonDone.has(i)) return;
    lessonDone.add(i); storeLessons();
    if (sync) sync.changed();
  }
  function storeLessons() {
    try { localStorage.setItem('sittuyin-lessons', JSON.stringify([...lessonDone])); } catch (e) { /* ignore */ }
  }
  $('#lesson-prev').addEventListener('click', () => openLesson(lessonAt(placeOf(lessonIdx) - 1)));
  $('#lesson-reset').addEventListener('click', () => loadLesson(lessonIdx));
  $('#lesson-next').addEventListener('click', () => {
    if (!LESSONS[lessonIdx]) { show('play'); return; }
    if (!LESSONS[lessonIdx].goal) markLessonDone(lessonIdx);
    openLesson(lessonAt(placeOf(lessonIdx) + 1));
  });

  // A tap on a dimmed button does nothing. Without this, Chrome on Android takes it as a tap on
  // plain text and offers a Google search for the word.
  document.addEventListener('touchend', e => {
    if (e.cancelable && e.target.closest && e.target.closest('button:disabled')) e.preventDefault();
  }, { passive: false });

  // ---------- AI worker ----------
  let worker = null;
  try { worker = new Worker('js/ai-worker.js?v=133'); } catch (e) { worker = null; }
  let aiSeq = 0;
  const aiWaiting = {};
  if (worker) {
    worker.onmessage = e => { const cb = aiWaiting[e.data.id]; delete aiWaiting[e.data.id]; if (cb) cb(e.data.move); };
    worker.onerror = () => { worker = null; };
  }
  function askAI(pos, level, history, cb) {
    const id = ++aiSeq;
    if (worker) {
      aiWaiting[id] = cb;
      worker.postMessage({ id, board: Array.from(pos.b), side: pos.side, level, history });
    } else {
      setTimeout(() => {
        const opts = Object.assign({}, SittuyinAI.LEVELS[level]);
        opts.history = {}; history.forEach(k => { opts.history[k] = 1; });
        cb(SittuyinAI.search(pos.clone(), opts).move);
      }, 30);
    }
    return id;
  }

  // ---------- game ----------
  let game = null;
  let past = []; // finished games, see "past games" below
  try { past = JSON.parse(localStorage.getItem('sittuyin-history')) || []; } catch (e) { /* storage blocked */ }
  const gameBoard = makeBoard($('#game-board'), { onSquare: onGameSquare });
  const dlgNew = $('#dlg-new'), formNew = $('#form-new');

  function openNewGame() {
    syncNewForm();
    if (typeof dlgNew.showModal === 'function') dlgNew.showModal();
    else startGame({ mode: 'ai', human: 0, level: 'easy' });
  }
  function syncNewForm() {
    const ai = formNew.mode.value === 'ai';
    $('#fs-side').hidden = !ai; $('#fs-level').hidden = !ai; $('#fs-clock').hidden = ai;
    const up = ai && nextLevel(formNew.level.value), note = $('#nl-note');
    note.hidden = !up; note.textContent = up ? nextLevelText(up) : '';
  }
  // The next level, for a player who has won the last games at this one and has not yet won at the
  // next. Worked out from the past games on this device. Very short games are left out.
  const NL_WINS = 3, NL_LEVELS = ['easy', 'medium', 'hard'];
  function nextLevel(level) {
    const to = NL_LEVELS[NL_LEVELS.indexOf(level) + 1];
    const at = l => past.filter(h => h.mode === 'ai' && h.level === l && h.moves.length >= 10), won = h => h.result.winner === h.side;
    if (!to || at(to).some(won)) return null;
    const games = at(level), lost = games.findIndex(h => !won(h)), n = lost < 0 ? games.length : lost; // newest first
    return n >= NL_WINS ? { from: level, to, n } : null;
  }
  const nextLevelText = up => t('nlWon', { n: num(up.n), l: t(up.from), m: t(up.to) });
  formNew.addEventListener('change', syncNewForm);
  dlgNew.addEventListener('close', () => {
    if (dlgNew.returnValue === 'start') {
      startGame({ mode: formNew.mode.value, human: +formNew.side.value, level: formNew.level.value, minutes: formNew.mode.value === 'pvp' ? +formNew.minutes.value : 0 });
      if (view !== 'play') show('play');
    } else if (!game && view === 'play') show('home');
  });
  $('#btn-new').addEventListener('click', openNewGame);

  function startGame(o) {
    aiSeq++; // cancel pending AI
    if (net) net.close(); // an online game keeps its seat and can be opened again from the home screen
    const b = S.emptyBoardWithPawns();
    game = {
      id: 'd' + Date.now(), mode: o.mode, human: o.mode === 'ai' ? o.human : -1, level: o.level,
      phase: 'setup', setupSide: 0, setupBoard: b, trayPick: 0,
      pos: null, hist: [], moves: [], keys: [], half: 0, count: null,
      sel: -1, legal: [], last: null, result: null, thinking: false, hint: null,
      times: o.minutes ? [o.minutes * 60000, o.minutes * 60000] : null, perMove: 5000, turnAt: 0, arrangeBy: 0
    };
    if (game.mode === 'ai' && game.human === 1) {
      S.randomSetup(b, 0); game.setupSide = 1;
    }
    gameBoard.setFlipped(game.mode === 'ai' && game.human === 1);
    gameBoard.banner('');
    gameBoard.hardRender(b);
    game.trayPick = remaining(game.setupSide)[0] || 0;
    arrIdx = null; renderArrPick();
    renderAll();
  }

  // --- setup phase ---
  function remaining(side) {
    const left = S.ARMY.slice();
    const b = game.setupBoard;
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if (p && sideOf(p) === side && typeOf(p) !== P) { const i = left.indexOf(typeOf(p)); if (i >= 0) left.splice(i, 1); }
    }
    return left;
  }
  const canArrange = () => game.mode !== 'online' || (game.setupSide === game.human && !game.sent);
  function setupSquaresFor(side, type) { return S.setupSquares(side, type).filter(s => !game.setupBoard[s]); }
  function onSetupSquare(s) {
    const side = game.setupSide, b = game.setupBoard, p = b[s];
    if (p && sideOf(p) === side && typeOf(p) !== P) {
      b[s] = 0; game.trayPick = typeOf(p);
    } else if (!p && game.trayPick && setupSquaresFor(side, game.trayPick).includes(s)) {
      b[s] = pc(side, game.trayPick);
      const left = remaining(side);
      game.trayPick = left.includes(game.trayPick) ? game.trayPick : (left[0] || 0);
    } else return;
    if (arrIdx != null) { arrIdx = null; renderArrPick(); }
    gameBoard.render(b);
    renderAll();
  }
  function clearSide(side) {
    const b = game.setupBoard;
    for (let s = 0; s < 64; s++) { const p = b[s]; if (p && sideOf(p) === side && typeOf(p) !== P) b[s] = 0; }
  }
  // --- named arrangements (picker dialog) ---
  let arrIdx = null, arrTab = 'book';
  const ARR_GROUPS = [
    { key: 'book', label: 'arrBook', short: 'arrTabBook', test: tp => !!tp.book, sort: (a, b) => a.tp.book - b.tp.book },
    { key: 'trad', label: 'arrTraditional', short: 'arrTabTrad', test: tp => !tp.book && !tp.id.startsWith('starter') },
    { key: 'starter', label: 'arrStarter', short: 'arrTabStarter', test: tp => tp.id.startsWith('starter') }
  ];
  const arrGroupOf = i => ARR_GROUPS.find(g => g.test(S.TEMPLATES[i]));
  const arrName = i => t('arr_' + S.TEMPLATES[i].id) || (lang === 'my' ? 'ခင်းကျင်းပုံ ' + toMyNum(+S.TEMPLATES[i].id.replace(/\D/g, '')) : 'Starter ' + S.TEMPLATES[i].id.replace(/\D/g, ''));
  const arrNote = i => { const id = S.TEMPLATES[i].id; return id.startsWith('starter') ? t('arrNote_starter') : t('arrNote_' + id); };
  // a small picture of the arrangement, always seen from the player's own side (ranks 1–4)
  function arrMini(i, side) {
    const b = S.emptyBoardWithPawns();
    if (i >= 0) S.applyTemplate(b, 0, i);
    let html = '';
    for (let r = 3; r >= 0; r--) for (let f = 0; f < 8; f++) {
      const p = b[r * 8 + f];
      const shown = p ? pc(side, typeOf(p)) : 0;
      html += `<i class="${(r + f) % 2 ? 'lt' : ''}${p && typeOf(p) === P ? ' pawn' : ''}">${shown ? pieceSVG(shown) : ''}</i>`;
    }
    return html;
  }
  function renderArrPick() {
    if (!game) return;
    const side = game.setupSide || 0;
    $('#arr-pick-mini').innerHTML = arrIdx == null ? arrMini(-1, side) : arrMini(arrIdx, side);
    $('#arr-pick-name').textContent = arrIdx == null ? t('arrChoose') : arrName(arrIdx);
    $('#arr-pick-group').textContent = arrIdx == null ? t('arrPickSub') : t(arrGroupOf(arrIdx).label);
    $('#arr-pick').classList.toggle('empty', arrIdx == null);
    const note = $('#arr-note'), txt = arrIdx == null ? '' : arrNote(arrIdx);
    note.textContent = txt; note.hidden = !txt;
  }
  function renderArrDialog() {
    const side = game ? game.setupSide : 0;
    $('#arr-tabs').innerHTML = ARR_GROUPS.map(g => {
      const n = S.TEMPLATES.filter(g.test).length;
      return `<button type="button" role="tab" data-tab="${g.key}" aria-selected="${g.key === arrTab}">${t(g.short)} <span class="n">${lang === 'my' ? toMyNum(n) : n}</span></button>`;
    }).join('');
    const g = ARR_GROUPS.find(x => x.key === arrTab);
    let list = S.TEMPLATES.map((tp, i) => ({ tp, i })).filter(x => g.test(x.tp));
    if (g.sort) list.sort(g.sort);
    $('#arr-grid').innerHTML = `<p class="arr-group-note">${t(g.key === 'book' ? 'arrBookNote' : g.key === 'trad' ? 'arrTradNote' : 'arrStarterNote')}</p>` + list.map(({ tp, i }) => `
      <button type="button" class="arr-card" data-i="${i}" aria-pressed="${i === arrIdx}">
        <span class="arr-mini" aria-hidden="true">${arrMini(i, side)}</span>
        <span class="arr-card-txt">
          <b>${tp.book ? `<span class="arr-num">${lang === 'my' ? toMyNum(tp.book) : tp.book}</span>` : ''}${arrName(i)}</b>
          <small>${arrNote(i)}</small>
        </span>
        <span class="arr-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m9.5 18-5.7-5.7 1.4-1.4 4.3 4.3 9.2-9.2 1.4 1.4z"/></svg></span>
      </button>`).join('');
  }
  function openArrDialog() {
    if (arrIdx != null) arrTab = arrGroupOf(arrIdx).key;
    renderArrDialog();
    const d = $('#dlg-arr');
    if (typeof d.showModal === 'function') d.showModal();
    const cur = $('#arr-grid .arr-card[aria-pressed="true"]') || $('#arr-tabs [aria-selected="true"]');
    if (cur) { cur.focus(); if (cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' }); }
  }
  $('#arr-pick').addEventListener('click', openArrDialog);
  $('#arr-tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    arrTab = b.dataset.tab; renderArrDialog(); $('#arr-grid').scrollTop = 0;
    const nb = $(`#arr-tabs [data-tab="${arrTab}"]`); if (nb) nb.focus();
  });
  $('#arr-tabs').addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const k = ARR_GROUPS.findIndex(g => g.key === arrTab), n = ARR_GROUPS.length;
    arrTab = ARR_GROUPS[(k + (e.key === 'ArrowRight' ? 1 : n - 1)) % n].key;
    renderArrDialog(); $(`#arr-tabs [data-tab="${arrTab}"]`).focus(); e.preventDefault();
  });
  $('#arr-grid').addEventListener('click', e => {
    const b = e.target.closest('.arr-card'); if (!b) return;
    useArrangement(+b.dataset.i);
    $('#dlg-arr').close();
  });
  function renderArrangements() { renderArrPick(); if ($('#dlg-arr').open) renderArrDialog(); }
  function useArrangement(i) {
    clearSide(game.setupSide);
    S.applyTemplate(game.setupBoard, game.setupSide, i);
    arrIdx = i;
    renderArrPick();
    game.trayPick = 0; gameBoard.render(game.setupBoard); renderAll();
  }
  $('#btn-shuffle').addEventListener('click', () => {
    let i; do { i = Math.floor(Math.random() * S.TEMPLATES.length); } while (S.TEMPLATES.length > 1 && i === arrIdx);
    useArrangement(i);
  });
  $('#btn-clear').addEventListener('click', () => { clearSide(game.setupSide); arrIdx = null; renderArrPick(); game.trayPick = S.ARMY[0]; gameBoard.render(game.setupBoard); renderAll(); });
  $('#btn-ready').addEventListener('click', () => {
    if (remaining(game.setupSide).length) return;
    if (game.mode === 'online') { sendSetup(); return; }
    if (game.mode === 'pvp' && game.setupSide === 0) {
      game.setupSide = 1; game.trayPick = S.ARMY[0]; arrIdx = null; renderArrPick(); renderAll(); return;
    }
    if (game.mode === 'ai' && game.human === 0) S.randomSetup(game.setupBoard, 1);
    beginPlay();
  });
  function renderTray() {
    if (!game || game.phase !== 'setup' || !canArrange()) return;
    const left = remaining(game.setupSide), tray = $('#tray');
    const groups = [];
    for (const ty of left) { const g = groups.find(x => x.ty === ty); if (g) g.n++; else groups.push({ ty, n: 1 }); }
    tray.innerHTML = groups.length ? groups.map(g => `<button type="button" data-ty="${g.ty}" aria-pressed="${g.ty === game.trayPick}">
        ${pieceSVG(pc(game.setupSide, g.ty))}<span>${t('piece' + TYPE_KEY[g.ty])}${g.n > 1 ? ' ×' + g.n : ''}</span></button>`).join('')
      : `<p class="done">${t('allPlaced')}</p>`;
    $$('button', tray).forEach(b => b.addEventListener('click', () => { game.trayPick = +b.dataset.ty; renderTray(); renderMarks(); }));
    $('#btn-ready').disabled = left.length > 0;
  }

  // --- play phase ---
  function beginPlay() {
    game.phase = 'play'; game.turnAt = Date.now();
    if (game.mode === 'ai') counts.add('ai.start.' + game.level);
    game.pos = new S.Position(game.setupBoard, 0);
    game.keys = [game.pos.key()];
    gameBoard.hardRender(game.pos.b);
    renderAll();
    maybeAI();
  }
  const isHumanTurn = () => game && game.phase === 'play' && (game.mode === 'pvp' || game.pos.side === game.human);

  function onGameSquare(s) {
    if (!game) return;
    if (game.phase === 'setup') { if (canArrange()) onSetupSquare(s); return; }
    if (!isHumanTurn() || game.thinking) return;
    if (game.sel >= 0) {
      const m = game.legal.find(m => mTo(m) === s && !(mPromo(m) && s === game.sel));
      if (m) { playMove(m); return; }
    }
    const p = game.pos.b[s];
    if (p && sideOf(p) === game.pos.side && s !== game.sel) {
      game.sel = s; game.legal = S.legalMoves(game.pos).filter(m => mFrom(m) === s);
    } else { game.sel = -1; game.legal = []; }
    game.hint = null;
    renderMarks(); renderActions();
  }

  function playMove(m) {
    const ply = game.moves.length, left = game.times && timeLeft(game.pos.side);
    game.hist.push({ b: Int8Array.from(game.pos.b), side: game.pos.side, half: game.half, count: game.count && Object.assign({}, game.count), keysLen: game.keys.length, last: game.last, times: game.times && game.times.slice() });
    applyMove(m);
    if (game.times) { game.times[1 - game.pos.side] = left + game.perMove; game.turnAt = Date.now(); }
    if (game.mode === 'online') { game.pending = { m, ply }; net.send({ t: 'move', m, ply }); }
    gameBoard.render(game.pos.b, game.last);
    checkResult();
    renderAll();
    maybeAI();
  }
  function applyMove(m) {
    game.moves.push(S.advance(game, m));
    game.sel = -1; game.legal = []; game.hint = null;
    game.last = { from: mFrom(m), to: mTo(m) };
  }

  function checkResult() {
    const r = S.outcome(game);
    if (r) endGame(r);
  }
  function endGame(r) {
    if (game.times && game.phase === 'play') game.times[game.pos.side] = timeLeft(game.pos.side);
    game.result = r; game.phase = 'over'; saveHistory(); showResultBanner();
    // Once, also when the player takes a move back after the end and goes on.
    if (game.mode === 'ai' && !game.counted) {
      game.counted = true;
      counts.add(`ai.end.${game.level}.${r.winner < 0 ? 'draw' : r.winner === game.human ? 'win' : 'loss'}`);
    }
  }
  function resultText() {
    const r = game.result;
    if (r.why === 'onLost') return { title: t('onLostTitle'), sub: t('onLost') };
    if (r.winner < 0) return { title: t('draw'), sub: t(r.why) };
    let title;
    if (game.mode === 'ai') title = r.winner === game.human ? t('youWin') : t('youLose');
    else if (game.mode === 'online') title = r.winner === game.human ? t('youWin') : t('onYouLose');
    else title = t(r.winner === 0 ? 'winsGreen' : 'winsBlack');
    return { title, sub: (game.mode !== 'pvp' ? t(r.winner === 0 ? 'winsGreen' : 'winsBlack') + ' · ' : '') + t(r.why) };
  }
  function showResultBanner() {
    if (game.mode === 'online') { showOnlineBanner(); return; }
    const { title, sub } = resultText();
    // After every third win in a row, so that it is not said after each game.
    const won = game.mode === 'ai' && game.result.winner === game.human && nextLevel(game.level), up = won && won.n % NL_WINS === 0 ? won : null;
    const again = `<button class="btn ${up ? 'btn-secondary' : 'btn-primary'}" type="button" data-again>${t('playAgain')}</button>${reviewButton()}`;
    // With a suggestion, how the game ended is left to the text beside the board, as a phone's board is small.
    const el = gameBoard.banner(`<h2>${title}</h2>` + (up ? `<p class="nl">${nextLevelText(up)}</p><div class="nl-btns"><button class="btn btn-primary" type="button" data-nl>${t('nlPlay', { m: t(up.to) })}</button>${again}</div>` : `<p>${sub}</p>${again}`));
    el.classList.toggle('has-nl', !!up);
    $('[data-again]', el).addEventListener('click', openNewGame);
    if (up) $('[data-nl]', el).addEventListener('click', () => {
      formNew.querySelector(`input[name=level][value=${up.to}]`).checked = true; // also what the next new game offers
      startGame({ mode: 'ai', human: game.human, level: up.to });
    });
  }

  function maybeAI() {
    if (!game || game.phase !== 'play' || game.mode !== 'ai' || game.pos.side === game.human) return;
    game.thinking = true; renderStatus(); renderActions();
    const started = Date.now();
    const id = askAI(game.pos, game.level, game.keys.slice(0, -1), m => {
      if (id !== aiSeq || !game || game.phase !== 'play') return;
      const wait = Math.max(0, 350 - (Date.now() - started)); // give the eye a beat
      setTimeout(() => {
        if (id !== aiSeq) return;
        game.thinking = false;
        if (m) playMove(m); else renderAll();
      }, wait);
    });
  }

  $('#btn-undo').addEventListener('click', () => {
    if (!game || !game.hist.length || game.mode === 'online') return;
    aiSeq++; game.thinking = false;
    const popOne = () => {
      const h = game.hist.pop();
      game.pos = new S.Position(h.b, h.side);
      game.half = h.half; game.count = h.count; game.keys.length = h.keysLen; game.last = h.last;
      if (h.times) { game.times = h.times; game.turnAt = Date.now(); }
      game.moves.pop();
    };
    popOne();
    if (game.mode === 'ai') while (game.hist.length && game.pos.side !== game.human) popOne();
    if (game.phase === 'over') { dropHistory(game.id); game.id = 'd' + Date.now(); } // the game goes on as a new one
    game.result = null; game.phase = 'play'; game.sel = -1; game.legal = []; game.hint = null;
    gameBoard.banner(''); gameBoard.hardRender(game.pos.b);
    renderAll(); maybeAI();
  });
  $('#btn-hint').addEventListener('click', () => {
    if (!isHumanTurn() || game.thinking || game.mode === 'online') return;
    const btn = $('#btn-hint'); btn.disabled = true;
    const seq = aiSeq;
    askAI(game.pos, 'medium', game.keys.slice(0, -1), m => {
      aiSeq = seq; btn.disabled = false;
      if (!m || !isHumanTurn()) return;
      game.hint = { from: mFrom(m), to: mTo(m) };
      game.sel = mFrom(m); game.legal = S.legalMoves(game.pos).filter(x => mFrom(x) === game.sel);
      renderMarks(); renderActions();
    });
  });
  $('#btn-flip').addEventListener('click', () => { gameBoard.setFlipped(!gameBoard.flipped); renderAll(); });
  $('#btn-resign').addEventListener('click', () => { if (game && canResign()) $('#dlg-resign').showModal(); });
  const canResign = () => game.phase === 'play' || (game.mode === 'online' && game.phase === 'setup');
  $('#dlg-resign').addEventListener('close', () => {
    if ($('#dlg-resign').returnValue !== 'yes' || !game || !canResign()) return;
    if (game.mode === 'online') { net.send({ t: 'resign' }); return; }
    aiSeq++; game.thinking = false;
    const loser = game.mode === 'ai' ? game.human : game.pos.side;
    endGame({ winner: 1 - loser, why: 'byResign' }); renderAll();
  });

  // ---------- rendering ----------
  function renderMarks() {
    if (!game) return;
    const m = {};
    if (game.phase === 'setup') {
      if (game.trayPick && canArrange()) {
        const ok = setupSquaresFor(game.setupSide, game.trayPick);
        if (game.trayPick === R) m['zone-rook'] = new Set(ok);
        m.zone = new Set(ok);
      }
      gameBoard.mark(m); return;
    }
    const pos = game.pos;
    if (game.last) m.last = new Set([game.last.from, game.last.to]);
    if (pos.king[pos.side] >= 0 && S.inCheck(pos, pos.side)) m.check = pos.king[pos.side];
    if (game.hint) m.hint = new Set([game.hint.from, game.hint.to]);
    if (game.sel >= 0) {
      m.sel = game.sel; m.target = new Set(); m.capture = new Set(); m.promo = new Set(); m['promo-here'] = new Set();
      for (const mv of game.legal) {
        const to = mTo(mv);
        if (mPromo(mv)) { if (to === game.sel) m['promo-here'].add(to); else m.promo.add(to); }
        else if (pos.b[to]) m.capture.add(to); else m.target.add(to);
      }
    }
    gameBoard.mark(m);
  }
  const VAL = { 1: 0, 2: 2, 3: 3, 4: 3, 5: 5, 6: 1 };
  function renderStrips() {
    if (!game) return;
    const bottomSide = gameBoard.flipped ? 1 : 0;
    const caps = [[], []];
    for (const mv of game.moves) if (mv.cap) caps[mv.side].push(mv.cap);
    const score = caps.map(c => c.reduce((a, p) => a + VAL[typeOf(p)], 0));
    const active = game.phase === 'play' ? game.pos.side : (game.phase === 'setup' ? game.setupSide : -1);
    for (const [id, side] of [['#strip-top', 1 - bottomSide], ['#strip-bottom', bottomSide]]) {
      const el = $(id);
      const isCpu = game.mode === 'ai' && side !== game.human;
      const isTurn = active === side;
      el.className = 'plate ' + (id === '#strip-top' ? 'a-top' : 'a-bot') + (isTurn ? ' turn' : '');
      const online = game.mode === 'online', isOpp = online && side !== game.human, them = online && game.net.players[side];
      const name = game.mode === 'ai' ? (isCpu ? t('vsComputer') : t('you')) : online ? (isOpp && them ? esc(them.name) : t(isOpp ? 'opponent' : 'you')) : sideName(side);
      const away = isOpp && game.phase !== 'over' && net.connected && !game.net.online[side];
      const sub = online ? sideName(side) + (them ? ` · ${t('acLevel')} ${num(levelOf(them.xp))}` : '') + (away ? ` · <span class="away">${t('onAway')}</span>` : '') : isCpu ? `<span class="chip">${t(game.level)}</span>` : (game.mode === 'ai' ? sideName(side) : (side === 0 ? t('sideGreen') : ''));
      const adv = score[side] - score[1 - side];
      let right = '';
      if (isTurn && game.phase === 'setup') right = `<span class="turnpill">${t('arranging')}${arrangeHTML()}</span>`;
      else if (isTurn && isCpu && game.thinking) right = '<span class="think" aria-label="' + t('thinking') + '"><b></b><b></b><b></b></span>';
      else if (isTurn && isOpp) right = `<span class="turnpill">${t('onTheirTurn')}</span>`;
      else if (isTurn && game.phase === 'play') right = `<span class="turnpill">${t('yourTurn')}</span>`;
      if (game.times && game.phase !== 'setup') right = clockHTML(side, isTurn);
      const res = game.phase === 'over' && game.result && game.result.winner === side ? `<span class="turnpill win">★</span>` : '';
      el.innerHTML = `<span class="av side${side}">${pieceSVG(pc(side, K))}</span>
        <span class="pmeta"><span class="pname">${name}</span>${sub ? `<span class="psub">${sub}</span>` : ''}
        <span class="caps" aria-label="${t('captured')}">${caps[side].map(p => pieceSVG(p)).join('')}${adv > 0 ? `<span class="adv">+${adv}</span>` : ''}</span></span>${right}${res}`;
    }
    $('#play-title').textContent = t({ ai: 'playVsComputer', pvp: 'playVsFriend', online: 'onTitle' }[game.mode]);
    const n = Math.ceil(game.moves.length / 2);
    $('#play-sub').textContent = [game.mode === 'ai' ? t(game.level) : '', game.phase === 'setup' ? t('setupShort') : (n ? `${t('rpMove')} ${n}` : '')].filter(Boolean).join(' · ');
  }
  function renderStatus() {
    const st = $('#status');
    if (!game) { st.className = 'status'; $('h2', st).textContent = t('newGame'); $('p', st).textContent = ''; return; }
    let title = '', sub = '', cls = 'status';
    if (game.mode === 'online' && game.phase !== 'over' && !net.connected) {
      title = t('onReconnecting'); sub = t('onReconnectingSub'); cls += ' alert';
    } else if (game.phase === 'setup' && !canArrange()) {
      title = t('onTheyArrange'); sub = t(game.human === 0 ? 'onTheyArrangeRed' : 'onTheyArrangeBlack');
    } else if (game.phase === 'setup') {
      title = game.mode === 'pvp' || game.human !== game.setupSide ? t('setupTitleSide', { side: sideName(game.setupSide) }) : t('setupTitle');
      sub = t('setupHint');
    } else if (game.phase === 'over') {
      const r = resultText(); title = r.title; sub = r.sub; cls += game.result.winner >= 0 && (game.mode === 'pvp' || game.result.winner === game.human) ? ' win' : '';
    } else {
      const side = game.pos.side;
      if (game.thinking) title = t('thinking');
      else if (game.mode === 'online') title = t(side === game.human ? 'yourTurn' : 'onTheirTurn');
      else if (game.mode === 'ai') title = t('yourTurn');
      else title = t(side === 0 ? 'turnGreen' : 'turnBlack');
      if (game.mode !== 'pvp' && !game.thinking) sub = t(side === 0 ? 'turnGreen' : 'turnBlack');
      if (S.inCheck(game.pos, side)) { sub = t(game.mode === 'online' && side !== game.human ? 'onCheckThem' : 'check'); cls += ' alert'; } else cls += ' quiet';
    }
    st.className = cls; $('h2', st).textContent = title; $('p', st).textContent = sub;
    const cnt = $('#counting');
    if (game.count && game.phase === 'play') { cnt.hidden = false; cnt.textContent = `${t('counting')} · ${sideName(game.count.strong)}: ${game.count.n} / ${game.count.limit}`; }
    else cnt.hidden = true;
  }
  function moveHTML(mv, isCur) {
    const from = mFrom(mv.m), to = mTo(mv.m);
    let s = pieceSVG(mv.piece);
    if (mv.promo) s += from === to ? `${sqName(to)}=${pieceSVG(pc(mv.side, G))}` : `${sqName(from)}–${sqName(to)}=${pieceSVG(pc(mv.side, G))}`;
    else s += `${sqName(from)}${mv.cap ? '×' : '–'}${sqName(to)}`;
    return `<span class="m${isCur ? ' cur' : ''}">${s}</span>`;
  }
  function renderMoveList() {
    if (!game) return;
    const ol = $('#movelist'), mv = game.moves;
    let html = '';
    for (let i = 0; i < mv.length; i += 2) {
      html += `<li><span class="n">${i / 2 + 1}.</span>${moveHTML(mv[i], i === mv.length - 1)}${mv[i + 1] ? moveHTML(mv[i + 1], i + 1 === mv.length - 1) : '<span></span>'}</li>`;
    }
    ol.innerHTML = html;
    $('#movelist-empty').hidden = mv.length > 0;
    const box = ol.parentElement; box.scrollTop = box.scrollHeight; ol.scrollLeft = ol.scrollWidth;
  }
  function renderActions() {
    const bar = $('#game-actions');
    bar.innerHTML = '';
    if (!game) return;
    const playing = game.phase === 'play';
    const online = game.mode === 'online';
    $('#setup-panel').hidden = game.phase !== 'setup' || !canArrange();
    $('#game-panel').hidden = game.phase === 'setup' && !online;
    $('#btn-undo').hidden = $('#btn-hint').hidden = online;
    $('#btn-draw').hidden = !online;
    $('#btn-draw').disabled = !playing || !online || !net.connected || game.net.draw >= 0;
    $('#btn-draw-label').textContent = t(online && game.net.draw === game.human ? 'onDrawSent' : 'onDraw');
    $('#btn-undo').disabled = !game.hist.length || game.phase === 'setup';
    $('#btn-hint').disabled = !isHumanTurn() || game.thinking;
    $('#btn-resign').disabled = !canResign() || (online && !net.connected);
    if (playing && game.sel >= 0 && game.legal.some(m => mPromo(m) && mTo(m) === game.sel)) {
      bar.innerHTML = `<button class="btn btn-primary" type="button">${pieceSVG(pc(game.pos.side, G))}${t('promoteHere')}</button><span class="note">${t('promoteHint')}</span>`;
      const btn = $('button', bar);
      $('svg', btn).style.cssText = 'width:24px;height:24px';
      btn.addEventListener('click', () => playMove(game.legal.find(m => mPromo(m) && mTo(m) === game.sel)));
    }
    const { offered, noWin, ask } = drawState();
    if (offered && !ask) {
      bar.insertAdjacentHTML('beforeend', `<span class="note ask" role="status">${t('onDrawAsked')}</span>
        <button class="btn btn-primary" type="button" data-draw="draw">${t('onDrawAccept')}</button><button class="btn btn-secondary" type="button" data-draw="decline">${t('onDrawDecline')}</button>`);
      $$('[data-draw]', bar).forEach(b => b.addEventListener('click', () => answerDraw(b.dataset.draw)));
    } else if (noWin && online && game.net.draw === game.human) {
      bar.insertAdjacentHTML('beforeend', `<span class="note ask" role="status">${t('onAgainWait')}</span>`);
    }
    renderDrawDialog();
  }

  // --- the pop-up asking for a draw when neither side can win ---
  // offered: the opponent offers a draw. ask: the pop-up should be open. It
  // comes back when the pieces change, or after ten more moves each, and once
  // more if the opponent agrees after this player chose to keep playing.
  const dlgDraw = $('#dlg-draw');
  let drawTimer = 0;
  function drawState() {
    if (!game || game.phase !== 'play') return {};
    const online = game.mode === 'online', offered = online && game.net.draw === 1 - game.human;
    const noWin = S.noWinner(game), last = game.drawAnswer;
    const answered = noWin && last && last.key === noWin.key && game.moves.length - last.ply < 20 && (!offered || last.offered);
    const waiting = online && (!net.connected || game.net.draw === game.human);
    return { offered, noWin, ask: !!noWin && !answered && !waiting && view === 'play' };
  }
  function renderDrawDialog() {
    const { offered, noWin, ask } = drawState();
    if (!ask) { clearTimeout(drawTimer); drawTimer = 0; if (dlgDraw.open) dlgDraw.close(); return; }
    if (!dlgDraw.open) {
      // Let the last move be seen first, and don't open under a finger that is still tapping.
      if (!drawTimer) drawTimer = setTimeout(() => { drawTimer = 0; if (drawState().ask) { dlgDraw.showModal(); renderDrawDialog(); } }, 700);
      return;
    }
    $('#draw-title').textContent = t(offered ? 'onDrawAsked' : game.mode === 'pvp' ? 'noWinAskBoth' : 'noWinAsk');
    $('#draw-text').textContent = t(noWin.sure ? 'noWinSure' : 'noWinLikely');
    $('#draw-yes').textContent = t(offered ? 'onDrawAccept' : 'noWinAgree');
  }
  $$('[data-draw]', dlgDraw).forEach(b => b.addEventListener('click', () => answerDraw(b.dataset.draw)));
  dlgDraw.addEventListener('cancel', e => { e.preventDefault(); answerDraw('decline'); });
  function answerDraw(answer) {
    if (!game || game.phase !== 'play') return;
    const { offered, noWin } = drawState();
    if (noWin) game.drawAnswer = { key: noWin.key, ply: game.moves.length, offered };
    if (game.mode === 'online') {
      if (answer === 'draw' || offered) net.send({ t: answer });
    } else if (answer === 'draw') { // the computer always agrees when neither side can win
      aiSeq++; game.thinking = false;
      endGame({ winner: -1, why: 'drawAgreed' });
      renderAll(); return;
    }
    renderActions();
  }
  function renderAll() { renderStrips(); renderStatus(); renderTray(); renderMoveList(); renderActions(); renderMarks(); }

  // ---------- online play ----------
  // The server holds the true game. Our own moves show at once and are sent;
  // every state message from the server is then matched against the board.
  const net = window.SITTUYIN_SERVER ? createOnline(window.SITTUYIN_SERVER, { state: onNetState, queued: () => renderOnlineDialog(), link: onNetLink, error: onNetError }) : null;
  const account = net ? createAccount(window.SITTUYIN_SERVER, () => { renderAccount(); sync.accountChanged(); }) : null;
  const sync = account ? createSync(account, {
    get: () => ({ lessons: [...lessonDone], puzzles: [...pzDone], past }),
    set: showSaved
  }) : null;
  // Lessons, puzzles and past games as they came from the account.
  function showSaved(d) {
    lessonDone = new Set(d.lessons); storeLessons();
    pzDone = new Set(d.puzzles); storePuzzles();
    past = d.past.sort((a, b) => b.at - a.at); storePast();
    // Progress from another device: open where it leads, unless the player is already in the lessons here.
    if (view !== 'learn' && keptPlace() < 0) loadLesson(startLesson()); else renderLesson();
    renderPuzzle(); renderHome();
    if (!showPast) return;
    // Keep the replay the player is watching, unless its game is gone.
    if (replay && past.some(h => h.id === replay.h.id)) renderGames(true); else loadPast('');
  }
  const dlgOnline = $('#dlg-online');
  let searching = false, waitingCode = '', onlineError = '', copied = false;
  const inviteURL = () => (NEW_HOME || location.origin + location.pathname) + '?room=' + waitingCode;

  function onNetState(st) {
    searching = false;
    if (st.phase === 'waiting') { waitingCode = st.code; onlineError = ''; openOnlineDialog(); return; }
    waitingCode = '';
    if (dlgOnline.open) dlgOnline.close();
    const same = game && game.mode === 'online' && game.code === st.code && game.no === st.gameNo;
    if (same) syncOnline(st); else { loadOnline(st); show('play'); }
    setTimes(st);
    renderStrips();
    if (st.gained) account.refresh().catch(() => { /* the new XP shows next time */ });
    net.setFinished(game.phase === 'over');
  }
  // Build the whole game from the server's record.
  function loadOnline(st) {
    aiSeq++;
    const flip = !game || game.mode !== 'online' || game.no !== st.gameNo || game.code !== st.code;
    game = {
      id: st.code + '-' + st.gameNo, mode: 'online', human: st.side, code: st.code, no: st.gameNo, net: st, pending: null, sent: false, times: null, perMove: 0, turnAt: 0, arrangeBy: 0,
      phase: st.phase, setupSide: st.setupSide, setupBoard: Int8Array.from(st.start), trayPick: 0,
      pos: null, hist: [], moves: [], keys: [], half: 0, count: null,
      sel: -1, legal: [], last: null, result: st.result, thinking: false, hint: null
    };
    if (flip) gameBoard.setFlipped(st.side === 1);
    gameBoard.banner('');
    if (st.phase === 'setup' || (st.phase === 'over' && !st.moves.length)) {
      game.trayPick = canArrange() ? S.ARMY[0] : 0;
      arrIdx = null; renderArrPick();
      gameBoard.hardRender(game.setupBoard);
    }
    if (st.phase !== 'setup') {
      game.pos = new S.Position(game.setupBoard, 0);
      game.keys = [game.pos.key()];
      st.moves.forEach(applyMove);
      gameBoard.hardRender(game.pos.b);
    }
    if (game.phase === 'over') { saveHistory(); showResultBanner(); }
    renderAll();
  }
  function syncOnline(st) {
    const again = game.net.again.join() !== st.again.join() || game.net.gained !== st.gained;
    game.net = st;
    if (st.phase === 'setup') {
      // Keep what the player is arranging unless it is now the other side's turn.
      if (game.phase !== 'setup' || game.setupSide !== st.setupSide) { loadOnline(st); return; }
      game.sent = false;
      renderAll(); return;
    }
    if (game.phase === 'setup') { loadOnline(st); return; }
    if (game.pending && st.moves.length > game.pending.ply) game.pending = null;
    const mine = game.moves, theirs = st.moves;
    const agrees = mine.every((mv, i) => i >= theirs.length || mv.m === theirs[i]);
    const ahead = mine.length - theirs.length;
    if (!agrees || ahead > (game.pending ? 1 : 0)) { loadOnline(st); return; }
    for (const m of theirs.slice(mine.length)) { applyMove(m); gameBoard.render(game.pos.b, game.last); }
    if (st.result && (!game.result || again)) { game.result = st.result; game.phase = 'over'; saveHistory(); showResultBanner(); }
    renderAll();
  }
  function onNetLink(up) {
    // A move made while the connection was down is sent again; the server ignores repeats.
    if (up && game && game.mode === 'online' && game.pending) net.send(Object.assign({ t: 'move' }, game.pending));
    if (game && game.mode === 'online') { renderStrips(); renderStatus(); renderActions(); }
    renderOnlineDialog();
  }
  function onNetError(code) {
    searching = false;
    if (code === 'signin') account.refresh().catch(() => { /* the message below says what to do */ });
    const playing = game && game.mode === 'online' && !dlgOnline.open;
    if (playing) {
      game.pending = null;
      if (code === 'lost') {
        if (game.phase !== 'over') { game.result = { winner: -1, why: 'onLost' }; game.phase = 'over'; }
        if (!game.pos) game.pos = new S.Position(game.setupBoard, 0);
        showResultBanner(); renderAll();
        return;
      }
      if (code !== 'elsewhere') return; // the server sends the true position next
      game = null; show('home');
    }
    if (code === 'lost' && game && game.mode === 'online') game = null;
    waitingCode = '';
    onlineError = code === 'lost' ? 'onLost' : t('onErr_' + code) === 'onErr_' + code ? 'onErr_other' : 'onErr_' + code;
    renderHome();
    openOnlineDialog();
  }
  function sendSetup() {
    const pieces = [];
    for (const s of S.setupSquares(game.human, G)) addPiece(s);
    for (const s of S.setupSquares(game.human, R)) if (!pieces.some(p => p[1] === s)) addPiece(s);
    function addPiece(s) { const p = game.setupBoard[s]; if (p) pieces.push([typeOf(p), s]); }
    if (!net.send({ t: 'setup', pieces })) return; // reconnecting: the button stays ready
    game.sent = true;
    renderAll();
  }
  function showOnlineBanner() {
    const { title, sub } = resultText(), again = game.net.again, open = net.active;
    const note = !open ? '' : again[game.human] ? t('onAgainWait') : again[1 - game.human] ? t('onAgainAsked') : '';
    const el = gameBoard.banner(`<h2>${title}</h2>${game.net.gained ? `<p class="gained">+${num(game.net.gained)} XP</p>` : ''}<p>${sub}${note ? '<br>' + note : ''}</p>
      <button class="btn btn-primary" type="button" ${open && again[game.human] ? 'disabled' : ''}>${t(open ? 'playAgain' : 'onNewOnline')}</button>${reviewButton()}`);
    $('button', el).addEventListener('click', () => { if (net.active) net.send({ t: 'again' }); else startOnline(); });
  }

  function renderOnlineMenu() {
    if (!net) return;
    renderAccount();
    $('#m-online').hidden = false;
    $('#m-online-sub').textContent = t(net.seat ? 'onMenuBack' : 'onMenuSub');
  }
  function renderOnlineDialog() {
    if (!net) return;
    const busy = net.active && !waitingCode && !searching;
    $('#on-start').hidden = !!waitingCode || searching;
    $('#on-search').hidden = !searching;
    $('#on-searching').textContent = t(net.connected ? 'onSearching' : 'onConnecting');
    $('#on-wait').hidden = !waitingCode;
    $$('#on-start button').forEach(b => { b.disabled = busy; });
    $('#on-room').textContent = waitingCode;
    $('#on-share').textContent = t(navigator.share ? 'onShare' : copied ? 'onCopied' : 'onCopy');
    $('#on-waiting').textContent = t(net.connected ? 'onWaiting' : 'onReconnecting');
    $('#on-error').textContent = onlineError ? t(onlineError) : busy ? t('onConnecting') : '';
    $('#on-error').classList.toggle('busy', !onlineError);
  }
  function openOnlineDialog() {
    copied = false;
    renderOnlineDialog();
    if (!dlgOnline.open) dlgOnline.showModal();
  }
  function startOnline() {
    onlineError = '';
    // Come back to the game in progress, or to an invitation nobody has answered.
    if (net.active && game && game.mode === 'online' && game.phase !== 'over') { show('play'); return; }
    if (net.seat) net.resume(); else net.close();
    openOnlineDialog();
  }
  function closeOnlineDialog() {
    if (waitingCode) net.cancelInvite(); else net.close();
    searching = false; waitingCode = ''; onlineError = '';
    dlgOnline.close();
    if (!game && view === 'play') show('home');
    renderHome();
  }
  $('#m-online').addEventListener('click', startOnline);
  $('#on-cancel').addEventListener('click', closeOnlineDialog);
  dlgOnline.addEventListener('cancel', e => { e.preventDefault(); closeOnlineDialog(); });
  $('#form-create').addEventListener('submit', e => {
    e.preventDefault();
    onlineError = '';
    net.create(+e.target.side.value, +e.target.minutes.value, account.token);
    renderOnlineDialog();
  });
  $('#on-code').addEventListener('input', () => { onlineError = ''; renderOnlineDialog(); });
  $('#form-join').addEventListener('submit', e => {
    e.preventDefault();
    const code = e.target.code.value.replace(/\s/g, '').toUpperCase();
    onlineError = code.length === 6 ? '' : 'onErr_code';
    if (!onlineError) net.join(code, account.token);
    renderOnlineDialog();
  });
  $('#on-share').addEventListener('click', async () => {
    const url = inviteURL();
    try {
      if (navigator.share) await navigator.share({ text: t('onInvite', { code: waitingCode }), url });
      else { await navigator.clipboard.writeText(url); copied = true; renderOnlineDialog(); }
    } catch (e) { /* the player closed the share sheet, or copying is blocked: the code is on screen */ }
  });
  $('#btn-draw').addEventListener('click', () => { if (game && game.mode === 'online') net.send({ t: 'draw' }); });

  // Opened from an invite link, or reloaded in the middle of an online game.
  async function bootOnline(startView) {
    const code = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
    if (code) history.replaceState(history.state, '', location.pathname + location.hash);
    if (!net) return;
    // Wait briefly for the sign-in check, so an invited player's nickname shows.
    const ready = account.refresh().catch(() => { /* server away: friend games will say so */ });
    if (code) await Promise.race([ready, new Promise(r => setTimeout(r, 3000))]);
    if (code && !(net.seat && net.seat.code === code)) { openOnlineDialog(); $('#on-code').value = code; net.join(code, account.token); renderOnlineDialog(); }
    else if (code || (startView === 'play' && net.seat)) { if (dlgNew.open) dlgNew.close(); startOnline(); }
  }

  // ---------- account ----------
  const levelOf = xp => Math.floor(Math.sqrt(xp / 50)) + 1; // level 2 at 50 XP, 3 at 200, 4 at 450
  const num = n => lang === 'my' ? toMyNum(n) : String(n);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const dlgAccount = $('#dlg-account'), dlgDelete = $('#dlg-delete');
  let matchAfterSignIn = false, accountMsg = '', accountBusy = false, buttonLang = '';
  const accountError = code => { const k = 'acErr_' + code; return t(k) === k ? 'acErr_other' : k; };

  function renderKept() {
    const kept = account && account.signedIn;
    $('#hs-kept').textContent = t(kept ? 'hsKeptAccount' : account && account.available ? 'hsKeptSignIn' : 'hsKept');
    $('#clear-text').textContent = t(kept ? 'hsClearTextAccount' : 'hsClearText');
  }
  function renderAccount() {
    if (!account) return;
    renderKept();
    const p = account.player, on = account.available;
    $('#btn-account').hidden = !on;
    $('#btn-account-label').textContent = p ? p.name : t('acSignIn');
    $('#on-random').hidden = !on;
    $('#on-me').textContent = p ? `${p.name} · ${t('acLevel')} ${num(levelOf(p.xp))}` : t('onRandomSignIn');
    $('#ac-out').hidden = !!p; $('#ac-in').hidden = !p;
    $('#ac-msg').textContent = accountMsg ? t(accountMsg) : '';
    $('#ac-msg').classList.toggle('busy', accountMsg === 'acSaved' || accountMsg === 'acDeleted');
    $$('#ac-in button, #dlg-delete button').forEach(b => { b.disabled = accountBusy; });
    if (!p) return;
    const level = levelOf(p.xp), from = 50 * (level - 1) ** 2, to = 50 * level ** 2;
    $('#ac-level').textContent = `${t('acLevel')} ${num(level)}`;
    $('#ac-xp').textContent = t('acXp', { n: num(p.xp), next: num(to) });
    $('#ac-bar').style.width = (p.xp - from) / (to - from) * 100 + '%';
    // Fill the field only when the saved name changes, never over what is being typed.
    const field = $('#ac-name');
    if (field.dataset.saved !== p.name) { field.dataset.saved = p.name; field.value = p.name; }
  }
  async function showGoogleButton() {
    if (!dlgAccount.open || account.player || buttonLang === lang) return;
    buttonLang = lang;
    try {
      await account.showButton($('#ac-google'), lang, err => {
        accountMsg = err ? accountError(err) : '';
        renderAccount();
        if (err) return;
        if (matchAfterSignIn) { dlgAccount.close(); openOnlineDialog(); startMatch(); }
      });
    } catch (e) { buttonLang = ''; accountMsg = 'acErr_network'; renderAccount(); }
  }
  function openAccount(thenMatch) {
    matchAfterSignIn = thenMatch === true; accountMsg = '';
    $('#ac-name').dataset.saved = '';
    renderAccount();
    if (!dlgAccount.open) dlgAccount.showModal();
    showGoogleButton();
  }
  async function accountTask(work, okMsg) {
    accountBusy = true; accountMsg = ''; renderAccount();
    try { await work(); accountMsg = okMsg || ''; } catch (e) { accountMsg = accountError(e.message); }
    accountBusy = false; renderAccount();
    return accountMsg === (okMsg || '');
  }
  $('#btn-account').addEventListener('click', openAccount);
  $('#ac-close').addEventListener('click', () => dlgAccount.close());
  dlgAccount.addEventListener('close', () => { matchAfterSignIn = false; if (!account.player) { buttonLang = ''; $('#ac-google').textContent = ''; } });
  $('#form-name').addEventListener('submit', e => {
    e.preventDefault();
    accountTask(() => account.rename(e.target.name.value), 'acSaved');
  });
  $('#ac-signout').addEventListener('click', async () => { if (await accountTask(async () => { await sync.now(); await account.signOut(); })) { buttonLang = ''; dlgAccount.close(); } });
  $('#ac-delete').addEventListener('click', () => { $('#del-text').textContent = t('acDeleteText', { name: account.player.name }); dlgDelete.showModal(); });
  $('#del-no').addEventListener('click', () => dlgDelete.close());
  $('#del-yes').addEventListener('click', async () => {
    const ok = await accountTask(() => account.remove());
    dlgDelete.close();
    if (ok) { sync.forget(); buttonLang = ''; accountMsg = 'acDeleted'; renderAccount(); showGoogleButton(); }
  });

  // ---------- random opponent ----------
  function startMatch() {
    onlineError = '';
    if (!account.player) { dlgOnline.close(); openAccount(true); return; }
    searching = true;
    net.match(account.token);
    renderOnlineDialog();
  }
  $('#on-match').addEventListener('click', startMatch);

  // ---------- game clock ----------
  // game.times holds what each side had left when the present turn began.
  const timeLeft = side => Math.max(0, game.times[side] - (game.phase === 'play' && game.pos.side === side ? Date.now() - game.turnAt : 0));
  function clockText(ms) {
    const s = Math.ceil(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  const LOW = 30000;
  const clockHTML = (side, running) => `<span class="clock${running ? ' on' : ''}${timeLeft(side) < LOW ? ' low' : ''}" role="timer" data-clock="${side}">${clockText(timeLeft(side))}</span>`;
  const arrangeHTML = () => (game.arrangeBy ? ` <b data-arrange>${clockText(Math.max(0, game.arrangeBy - Date.now()))}</b>` : '');
  // Take the server's times; its message is the only true clock online.
  function setTimes(st) {
    const waiting = game.pending && st.moves.length <= game.pending.ply;
    game.arrangeBy = st.arrangeLeft == null ? 0 : Date.now() + st.arrangeLeft;
    if (waiting) return;
    game.times = st.times || null; game.perMove = st.perMove; game.turnAt = Date.now();
  }
  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now(), passed = now - lastTick;
    lastTick = now;
    if (!game) return;
    if (game.arrangeBy && game.phase === 'setup') $$('[data-arrange]').forEach(el => { el.textContent = clockText(Math.max(0, game.arrangeBy - now)); });
    if (!game.times || game.phase !== 'play') return;
    // On one device the clock stops while the players are on another screen.
    if (game.mode === 'pvp' && view !== 'play') { game.turnAt += passed; return; }
    $$('[data-clock]').forEach(el => {
      const ms = timeLeft(+el.dataset.clock);
      el.textContent = clockText(ms); el.classList.toggle('low', ms < LOW);
    });
    if (game.mode === 'pvp' && !timeLeft(game.pos.side)) { game.sel = -1; game.legal = []; endGame(S.timeout(game.pos, game.pos.side)); renderAll(); }
  }, 250);

  // ---------- title screen ----------
  function renderHome() {
    const cont = $('#m-continue'), live = game && game.phase !== 'over';
    cont.hidden = !live;
    cont.classList.toggle('hero', !!live); $('#m-ai').classList.toggle('hero', !live);
    if (live) {
      const n = Math.ceil(game.moves.length / 2);
      $('#m-continue-sub').textContent = [game.mode === 'ai' ? t('vsComputer') + ' · ' + t(game.level) : t(game.mode === 'online' ? 'onTitle' : 'playVsFriend'), game.phase === 'setup' ? t('setupShort') : (n ? `${t('rpMove')} ${n}` : '')].filter(Boolean).join(' · ');
    }
    renderOnlineMenu();
    const done = LESSONS.filter((_, i) => lessonDone.has(i)).length;
    $('#m-prog').style.width = (done / LESSONS.length * 100) + '%';
    $('#m-prog-sub').textContent = t('lessonsDone', { n: done, total: LESSONS.length });
    $('#m-history-sub').textContent = past.length ? t('hsCount', { n: num(past.length) }) : t('hsMenuSub');
    $('#m-games-n').textContent = String((window.SITTUYIN_GAMES || []).length);
    $('#vs-row').innerHTML = [pc(0, R), pc(0, K), 0, pc(1, K), pc(1, N)].map((p, i) => p ? pieceSVG(p, i === 1 || i === 3 ? 'big' : '') : '<span class="vs-txt">VS</span>').join('');
  }
  function newGameWith(mode) {
    const inp = formNew.querySelector(`input[name=mode][value=${mode}]`); if (inp) inp.checked = true;
    openNewGame();
  }
  $('#m-ai').addEventListener('click', () => newGameWith('ai'));
  $('#m-pvp').addEventListener('click', () => newGameWith('pvp'));

  // ---------- install (PWA) ----------
  let installEvt = null;
  const installBtn = $('#btn-install');
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); if (NEW_HOME) return; installEvt = e; installBtn.hidden = false; });
  installBtn.addEventListener('click', async () => {
    if (!installEvt) return;
    installEvt.prompt();
    await installEvt.userChoice.catch(() => null);
    installEvt = null; installBtn.hidden = true;
  });
  window.addEventListener('appinstalled', () => { installEvt = null; installBtn.hidden = true; });
  // The Android app can't be used on an iPhone or iPad (iPads report themselves as Macs).
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)) $('#m-apk').hidden = true;
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* offline support unavailable */ }));
  }

  // ---------- famous games ----------
  const GAMES = (window.SITTUYIN_GAMES || []).slice().sort((a, b) => a.year - b.year).map(g => {
    const TY = { K, G, E, N, R };
    const b = S.emptyBoardWithPawns();
    for (const [side, set] of [[0, g.setup.red], [1, g.setup.black]])
      for (const k in set) for (const q of [].concat(set[k])) b[sqFrom(q)] = pc(side, TY[k]);
    const pos = new S.Position(b, 0), boards = [Int8Array.from(pos.b)], recs = [];
    for (const tok of g.moves.split(' ')) {
      const promo = tok.endsWith('=');
      const [a, z] = tok.replace('=', '').split('-').map(sqFrom);
      const m = S.legalMoves(pos).find(x => mFrom(x) === a && mTo(x) === z && !!mPromo(x) === promo);
      if (m == null) { console.warn('Illegal move in', g.id, tok); break; }
      recs.push({ m, piece: pos.b[a], cap: !!pos.b[z], promo: promo ? 1 : 0, side: pos.side });
      S.make(pos, m); boards.push(Int8Array.from(pos.b));
    }
    return { g, boards, recs };
  });
  let gIdx = 0, gPly = 0, gTimer = null, showPast = false;
  // The replay screen shows the famous games or the player's own past games.
  let replay = GAMES[0]; // { boards, recs } with g (famous) or h (past); null when there is none
  const gamesBoard = makeBoard($('#games-board'), { static: true });
  function stopAuto() { if (gTimer) { clearInterval(gTimer); gTimer = null; } renderReplayBtns(); }
  function loadGame(i) {
    gIdx = i; replay = GAMES[i]; startReplay();
  }
  function startReplay() {
    stopAuto(); gPly = 0;
    gamesBoard.setFlipped(!!(replay && replay.h && replay.h.side === 1));
    gamesBoard.hardRender(replay ? replay.boards[0] : new Int8Array(64));
    renderGames();
  }
  function openReplays(own) {
    if (own) { showPast = true; loadPast(replay && replay.h ? replay.h.id : ''); }
    else if (showPast) { showPast = false; loadGame(gIdx); }
    else { gamesBoard.refresh(); renderGames(true); }
  }
  function gotoPly(n, animate) {
    const G_ = replay; n = Math.max(0, Math.min(G_.recs.length, n));
    const step = animate && n === gPly + 1 ? G_.recs[gPly] : null;
    gPly = n;
    if (step) gamesBoard.render(G_.boards[n], { from: mFrom(step.m), to: mTo(step.m) });
    else gamesBoard.hardRender(G_.boards[n]);
    renderGames(true);
  }
  function renderReplayBtns() {
    const total = replay ? replay.recs.length : 0;
    const rp = $('#rp-play');
    rp.innerHTML = gTimer ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 19V5h4v14zm-8 0V5h4v14z"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 19V5l11 7z"/></svg>';
    rp.setAttribute('aria-label', gTimer ? t('rpPause') : t('rpPlay'));
    rp.disabled = !total;
    $('#rp-prog').style.width = (total ? gPly / total * 100 : 0) + '%';
    $('#rp-start').disabled = $('#rp-prev').disabled = gPly === 0;
    $('#rp-end').disabled = $('#rp-next').disabled = gPly >= total;
  }
  const gName = (g, side) => (lang === 'my' && g[side + 'My']) || g[side];
  const gYear = g => g.yearLabel ? g.yearLabel[lang] : g.year;
  function parkReplayInfo() { $('#view-games .a-main').append($('#replay-info')); }
  // The details move from one game to another, so keep the tapped game where it was on the screen.
  function pickGame(i, b) {
    const top = b.getBoundingClientRect().top, main = $('#view-games .a-main');
    loadGame(i);
    const now = $('#game-pick [aria-checked="true"]'), off = () => now.getBoundingClientRect().top - top;
    main.scrollTop += off();
    window.scrollBy(0, off());
    now.focus({ preventScroll: true });
  }
  function renderFamous() {
    const { g } = GAMES[gIdx];
    parkReplayInfo();
    $('#game-pick').innerHTML = GAMES.map((x, i) => `<button type="button" role="radio" aria-checked="${i === gIdx}" data-i="${i}">
      <span class="gp-players">${gName(x.g, 'red')} – ${gName(x.g, 'black')}</span><span class="gp-event">${x.g.event[lang]} · ${gYear(x.g)} · ${x.g.result}</span></button>`).join('');
    $$('#game-pick button').forEach(b => b.addEventListener('click', () => pickGame(+b.dataset.i, b)));
    $('#game-pick [aria-checked="true"]').after($('#replay-info')); // the details open under the chosen game
    $('#game-meta').innerHTML =
      `<dt>${t('green')}</dt><dd>${gName(g, 'red')} · ${t('arr_' + g.openRed)}</dd>` +
      `<dt>${t('black')}</dt><dd>${gName(g, 'black')} · ${g.openBlack[lang]}</dd>` +
      `<dt>${t('gameResult')}</dt><dd>${g.result} — ${g.ending[lang]}</dd>`;
    const fix = $('#game-fix'); fix.hidden = !g.fix; fix.textContent = g.fix ? g.fix[lang] : '';
    return g.ending[lang];
  }
  function renderGames(keepScroll) {
    $('#games-title').textContent = t(showPast ? 'hsTitle' : 'gamesTitle');
    $$('[data-replays]').forEach(el => { el.hidden = (el.dataset.replays === 'past') !== showPast; });
    $('#view-games .games-layout').classList.toggle('own', showPast);
    if (!showPast) $('#hs-review').hidden = true;
    const ending = showPast ? renderPast() : renderFamous();
    $('#replay-info').hidden = !replay;
    const recs = replay ? replay.recs : [];
    const total = recs.length;
    if (gPly === 0) $('#game-step').textContent = replay ? t('rpStartPos') : '';
    else {
      const r = recs[gPly - 1];
      $('#game-step').textContent = `${t('rpMove')} ${Math.ceil(gPly / 2)} · ${sideName(r.side)} ${sqName(mFrom(r.m))}${r.cap ? '×' : '–'}${sqName(mTo(r.m))}` + (gPly === total ? ` · ${ending}` : '');
    }
    let html = '';
    const mh = i => { const r = recs[i]; return `<span class="m${i === gPly - 1 ? ' cur' : ''}" data-ply="${i + 1}" role="button" tabindex="0">${pieceSVG(r.piece)}${sqName(mFrom(r.m))}${r.cap ? '×' : '–'}${sqName(mTo(r.m))}</span>`; };
    for (let i = 0; i < total; i += 2) html += `<li><span class="n">${i / 2 + 1}.</span>${mh(i)}${i + 1 < total ? mh(i + 1) : '<span></span>'}</li>`;
    const ol = $('#rp-moves'); ol.innerHTML = html;
    $$('.m', ol).forEach(el => {
      const go = () => { stopAuto(); gotoPly(+el.dataset.ply); };
      el.addEventListener('click', go);
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    if (keepScroll) { const cur = $('.m.cur', ol); if (cur) { const box = ol.parentElement; const top = cur.offsetTop - box.offsetTop; if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 32) box.scrollTop = top - box.clientHeight / 2; } }
    else ol.parentElement.scrollTop = 0;
    const marks = {};
    if (gPly > 0) { const r = recs[gPly - 1]; marks.last = new Set([mFrom(r.m), mTo(r.m)]); }
    const after = replay ? replay.boards[gPly] : [];
    for (const side of [0, 1]) for (let q = 0; q < 64; q++) if (after[q] === pc(side, K)) {
      const p2 = new S.Position(Int8Array.from(after), side); if (S.inCheck(p2, side)) marks.check = q;
    }
    gamesBoard.mark(marks);
    renderReplayBtns();
  }
  $('#rp-start').addEventListener('click', () => { stopAuto(); gotoPly(0); });
  $('#rp-prev').addEventListener('click', () => { stopAuto(); gotoPly(gPly - 1); });
  $('#rp-next').addEventListener('click', () => { stopAuto(); gotoPly(gPly + 1, true); });
  $('#rp-end').addEventListener('click', () => { stopAuto(); gotoPly(replay.recs.length); });
  $('#rp-play').addEventListener('click', () => {
    if (gTimer) { stopAuto(); return; }
    if (gPly >= replay.recs.length) gotoPly(0);
    gTimer = setInterval(() => {
      if (gPly >= replay.recs.length) { stopAuto(); return; }
      gotoPly(gPly + 1, true);
    }, 1200);
    renderReplayBtns();
  });
  window.addEventListener('keydown', e => {
    if ((view !== 'games' && view !== 'history') || !replay || e.target.closest('input, select, textarea, [role=radio]')) return;
    if (e.key === 'ArrowRight') { stopAuto(); gotoPly(gPly + 1, true); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { stopAuto(); gotoPly(gPly - 1); e.preventDefault(); }
  });
  if (GAMES.length) loadGame(0);


  // ---------- past games ----------
  // Kept on this device, and with the account of a signed-in player (sync.js). Newest first.
  const PAST_PAGE = 50; // games added to the list at a time
  let pastShown = PAST_PAGE;
  let pastFilter = 'all';
  const inFilter = h => pastFilter === 'all' || (h.mode === 'ai') === (pastFilter === 'ai');
  function storePast() {
    // A browser gives a site about 5 MB, some thousands of games. If that is ever full, the
    // oldest games are left out of this device's copy, with some room for the other settings.
    for (let n = past.length; ; n = Math.floor(n * .9)) {
      try { localStorage.setItem('sittuyin-history', JSON.stringify(past.slice(0, n))); return; } catch (e) { if (!n) return; /* storage blocked */ }
    }
  }
  function saveHistory() {
    if (!game.moves.length || game.result.why === 'onLost') return;
    const old = past.find(h => h.id === game.id), them = game.mode === 'online' && game.net.players[1 - game.human];
    past = past.filter(h => h !== old);
    past.unshift({
      id: game.id, at: old ? old.at : Date.now(), mode: game.mode, side: game.human,
      level: game.mode === 'ai' ? game.level : undefined, name: them ? them.name : undefined,
      xp: (game.mode === 'online' && game.net.gained) || undefined,
      start: Array.from(game.setupBoard), moves: game.moves.map(mv => mv.m), result: game.result
    });
    past.sort((a, b) => b.at - a.at);
    storePast();
    if (sync) sync.changed();
  }
  function dropHistory(id) { past = past.filter(h => h.id !== id); storePast(); if (sync) sync.removed(id); }
  function loadPast(id) {
    const list = past.filter(inFilter), h = list.find(x => x.id === id) || list[0];
    replay = null;
    if (h) {
      const g = { pos: new S.Position(Int8Array.from(h.start), 0), keys: [], half: 0, count: null }, boards = [Int8Array.from(g.pos.b)];
      const recs = h.moves.map(m => { const rec = S.advance(g, m); boards.push(Int8Array.from(g.pos.b)); return rec; });
      replay = { h, boards, recs };
    }
    startReplay();
  }
  const pastName = h => h.mode === 'ai' ? `${t('vsComputer')} · ${t(h.level)}` : h.mode === 'pvp' ? t('vsFriend') : h.name || t('hsOnlineGuest');
  function pastResult(h) {
    const w = h.result.winner;
    if (w < 0) return ['draw', t('draw')];
    if (h.mode === 'pvp') return ['', t(w === 0 ? 'winsGreen' : 'winsBlack')];
    return w === h.side ? ['win', t('hsWin')] : ['loss', t('hsLoss')];
  }
  function pastDate(h) {
    const d = new Date(h.at), two = n => num(String(n).padStart(2, '0'));
    const day = lang === 'my' ? `${num(d.getDate())}/${num(d.getMonth() + 1)}/${num(d.getFullYear())}` : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return `${day}, ${two(d.getHours())}:${two(d.getMinutes())}`;
  }
  function renderPast() {
    parkReplayInfo();
    const list = past.filter(inFilter);
    $$('#hs-filter input').forEach(i => { i.checked = i.value === pastFilter; });
    $('#hs-empty').hidden = list.length > 0;
    $('#hs-empty').textContent = t(past.length ? 'hsNone' : 'hsEmpty');
    $('#hs-clear').hidden = !past.length;
    $('#hs-review').hidden = !replay || !canReview(replay.h);
    $('#hs-stats').hidden = !past.some(h => h.mode !== 'pvp');
    // Two players on one device have no "you", so those games are not counted.
    const own = list.filter(h => h.mode !== 'pvp'), count = k => num(own.filter(h => pastResult(h)[0] === k).length);
    $('#hs-score').hidden = !own.length;
    $('#hs-score').textContent = t('hsScore', { w: count('win'), l: count('loss'), d: count('draw') });
    $('#hs-more').hidden = list.length <= pastShown;
    $('#hs-list').innerHTML = list.slice(0, pastShown).map(h => {
      const [cls, text] = pastResult(h);
      return `<button type="button" role="radio" aria-checked="${!!replay && h.id === replay.h.id}" data-id="${esc(h.id)}">
        <span class="gp-players">${esc(pastName(h))}</span><span class="hs-res ${cls}">${text}</span>
        <span class="gp-event">${pastDate(h)} · ${t('hsMoves', { n: num(Math.ceil(h.moves.length / 2)) })}</span></button>`;
    }).join('');
    $$('#hs-list button').forEach(b => b.addEventListener('click', () => loadPast(b.dataset.id)));
    $('#game-fix').hidden = true;
    if (!replay) return '';
    const h = replay.h, who = side => h.mode === 'pvp' ? '' : side === h.side ? t('you') : h.mode === 'ai' ? pastName(h) : esc(pastName(h));
    const row = (k, v) => `<dt>${t(k)}</dt><dd>${v}</dd>`, ending = `${pastResult(h)[1]} · ${t(h.result.why)}`;
    $('#game-meta').innerHTML = (h.mode === 'pvp' ? row('opponent', t('vsFriend')) : row('green', who(0)) + row('black', who(1))) +
      row('gameResult', ending + (h.xp ? ` · +${num(h.xp)} XP` : ''));
    return ending;
  }
  $('#hs-more').addEventListener('click', () => {
    const at = pastShown;
    pastShown += PAST_PAGE; renderPast();
    const next = $$('#hs-list button')[at];
    if (next) next.focus();
  });

  // The player's own results, worked out from the past games on this device. Games
  // between two people on one device have no "you" and are left out.
  function renderStats() {
    const own = past.filter(h => h.mode !== 'pvp'); // newest first
    const tally = list => {
      const n = { win: 0, draw: 0, loss: 0 };
      for (const h of list) n[pastResult(h)[0]]++;
      return n;
    };
    const rate = (n, all) => t('stPercent', { n: num(Math.round(n / all * 100)) });
    const bar = n => `<span class="st-bar" aria-hidden="true">${['win', 'draw', 'loss'].filter(k => n[k]).map(k => `<i class="${k}" style="flex-grow:${n[k]}"></i>`).join('')}</span>`;
    const score = n => t('hsScore', { w: num(n.win), l: num(n.loss), d: num(n.draw) });
    let best = 0, run = 0;
    for (const h of own.slice().reverse()) { run = pastResult(h)[0] === 'win' ? run + 1 : 0; best = Math.max(best, run); }
    const all = tally(own), moves = own.reduce((n, h) => n + Math.ceil(h.moves.length / 2), 0);
    const tile = (k, v) => `<div><dt>${t(k)}</dt><dd>${v}</dd></div>`;
    const group = (title, rows) => `<h3 class="label">${t(title)}</h3><ul class="st-rows">${rows.map(([name, list]) => {
      if (!list.length) return '';
      const n = tally(list);
      return `<li><b>${name}</b><span>${rate(n.win, list.length)}</span>${bar(n)}<small>${score(n)}</small></li>`;
    }).join('')}</ul>`;
    $('#st-body').innerHTML = !own.length ? '' : `<dl class="st-tiles">${tile('stGames', num(own.length))}${tile('stRate', rate(all.win, own.length))}${tile('stStreak', num(run))}${tile('stBest', num(best))}</dl>
      <div class="st-total">${bar(all)}<p class="st-key">${[['win', 'hsWin'], ['draw', 'draw'], ['loss', 'hsLoss']].map(([k, label]) => `<span><i class="${k}"></i>${t(label)} ${num(all[k])}</span>`).join('')}</p></div>
      ${group('stAgainst', [...['easy', 'medium', 'hard'].map(l => [`${t('vsComputer')} · ${t(l)}`, own.filter(h => h.mode === 'ai' && h.level === l)]), [t('stOnline'), own.filter(h => h.mode === 'online')]])}
      ${group('stSide', [0, 1].map(s => [t(s === 0 ? 'green' : 'black'), own.filter(h => h.side === s)]))}
      <p class="note">${t('stAverage', { n: num(Math.round(moves / own.length)) })} ${t('stNote')}</p>`;
  }
  $('#hs-stats').addEventListener('click', () => { renderStats(); $('#dlg-stats').showModal(); });
  $('#hs-filter').addEventListener('change', e => { pastShown = PAST_PAGE; pastFilter = e.target.value; loadPast(''); });
  $('#hs-clear').addEventListener('click', () => $('#dlg-clear').showModal());
  $('#dlg-clear').addEventListener('close', () => {
    if ($('#dlg-clear').returnValue !== 'yes') return;
    past = []; storePast(); loadPast('');
    if (sync) sync.cleared();
  });

  // ---------- review of a past game ----------
  // Finds the player's move that cost the most (review.js), shows it, and lets the player look
  // for a better one. It all runs on this device, and nothing of it is saved.
  const RV_LEAST = 10; // a game with fewer half-moves has nothing to review
  const RV_LAST = 'sittuyin-review'; // the game on this screen, in case the page is loaded again
  const canReview = h => !!h && h.mode !== 'pvp' && h.moves.length >= RV_LEAST;
  const rvBoard = makeBoard($('#rv-board'), { onSquare: onReviewSquare });
  const rvFound = new Map(); // finished reviews, by game
  let rvWorker = null, rvAsks = {}, rvSeq = 0;
  // rvRun changes whenever what was going on no longer matters.
  let rvH = null, rvR = null, rvStage = '', rvSay = null, rvSel = -1, rvLegal = [], rvPick = [], rvPos = null, rvLine = null, rvTimer = 0, rvRun = 0, rvProg = 0;
  let rvPz = null; // the puzzle on this screen, when it is one from the player's own games and not a review
  let mpScan = null; // the search for such puzzles, while it runs: { at, of, p }

  function rvInWorker(msg, tell) {
    if (!rvWorker) {
      rvWorker = new Worker('js/review-worker.js?v=133');
      rvWorker.onmessage = e => {
        const a = rvAsks[e.data.id]; if (!a) return;
        if ('p' in e.data) { if (a.tell) a.tell(e.data.p); } else { delete rvAsks[e.data.id]; a.done(e.data.out); }
      };
      rvWorker.onerror = () => { const all = Object.values(rvAsks); rvAsks = {}; rvWorker = null; all.forEach(a => a.fail()); };
    }
    return new Promise((done, fail) => { const id = ++rvSeq; rvAsks[id] = { done, fail, tell }; rvWorker.postMessage(Object.assign({ id }, msg)); });
  }
  async function rvAsk(msg, tell) {
    try { return await rvInWorker(msg, tell); } catch (e) { rvWorker = null; }
    await new Promise(go => setTimeout(go, 300)); // no worker here: show the screen first, then do it on the page
    return msg.game ? SittuyinReview.review(msg.game, { only: msg.only }) : SittuyinReview.judge(msg.turn, msg.move);
  }
  function stopReview() {
    if (rvWorker && Object.keys(rvAsks).length) { rvWorker.terminate(); rvWorker = null; }
    rvAsks = {}; clearTimeout(rvTimer); rvRun++; mpScan = null;
  }
  const rvGameOf = h => ({ start: h.start, moves: h.moves, side: h.side });
  function openReview(id, z) {
    try { sessionStorage.setItem(RV_LAST, JSON.stringify([id, z ? z.i : -1])); } catch (e) { /* storage blocked */ }
    rvH = past.find(h => h.id === id) || null; rvPz = z || null;
    if (view === 'review') { showReview(); window.scrollTo(0, 0); } else show('review');
  }
  async function showReview() {
    stopReview();
    if (!rvH) {
      let last = ['', -1];
      try { last = JSON.parse(sessionStorage.getItem(RV_LAST)) || last; } catch (e) { /* storage blocked */ }
      rvH = past.find(h => h.id === last[0]) || null;
      rvPz = (rvH && myPuzzles().find(z => z.g === last[0] && z.i === last[1])) || null;
    }
    rvSay = null; rvR = null;
    if (!canReview(rvH)) { rvStage = 'failed'; rvPos = null; rvBoard.hardRender(new Int8Array(64)); rvBoard.mark({}); renderReview(); return; }
    const h = rvH;
    rvBoard.setFlipped(h.side === 1);
    if (rvPz) { rvR = Object.assign({}, rvPz, SittuyinReview.turn(rvGameOf(h), rvPz.i)); rvTry(); return; }
    rvPos = new S.Position(Int8Array.from(h.start), 0);
    for (const m of h.moves) rvPos = SittuyinReview.after(rvPos, m);
    rvBoard.hardRender(rvPos.b); rvMarks(h.moves[h.moves.length - 1]);
    rvR = rvFound.get(h.id) || null;
    if (!rvR) {
      rvStage = 'look'; rvProg = 0; renderReview();
      const run = rvRun;
      let r = null;
      try { r = await rvAsk({ game: rvGameOf(h) }, p => { rvProg = p; const b = $('#rv-prog'); if (b) b.style.width = p * 100 + '%'; }); } catch (e) { /* shown below */ }
      if (run !== rvRun) return;
      if (!r) { rvStage = 'failed'; renderReview(); return; }
      rvR = r; rvFound.set(h.id, r); keepPuzzles(h.id, r.puzzles);
    }
    if (rvR.none) { rvStage = 'none'; renderReview(); } else rvTurn();
  }
  const rvTurnPos = () => new S.Position(Int8Array.from(rvR.board), rvR.side);
  const rvMoves = line => line.map(x => x.m);
  function rvTurn() { rvStage = 'turn'; rvSay = null; renderReview(); rvShow([rvR.played], rvTurnPos()); }
  function rvPlay(m) { rvPos = SittuyinReview.after(rvPos, m); rvBoard.render(rvPos.b, { from: mFrom(m), to: mTo(m) }); rvMarks(m); }
  // Plays moves one by one on the board, from a position or from the one shown.
  function rvShow(list, from) {
    clearTimeout(rvTimer);
    const run = ++rvRun; let i = 0;
    const next = () => {
      if (run !== rvRun || i >= list.length) return;
      rvPlay(list[i++]); rvTimer = setTimeout(next, 1100);
    };
    if (from) { rvPos = from; rvBoard.hardRender(rvPos.b); rvMarks(0); }
    rvTimer = setTimeout(next, from ? 700 : 500);
  }
  function rvMarks(last) {
    const m = { last: last ? new Set([mFrom(last), mTo(last)]) : null };
    if (rvStage === 'try') {
      m.sel = rvSel; m.target = new Set(); m.capture = new Set();
      for (const x of rvLegal) if (mFrom(x) === rvSel && mTo(x) !== rvSel) (rvPos.b[mTo(x)] ? m.capture : m.target).add(mTo(x));
      if (rvSay && rvSay.hint) m.hint = mFrom(rvR.best);
    }
    if (S.inCheck(rvPos, rvPos.side)) m.check = rvPos.king[rvPos.side];
    rvBoard.mark(m);
  }
  function rvTry() {
    clearTimeout(rvTimer); rvRun++;
    rvStage = 'try'; rvSay = null; rvSel = -1; rvPick = [];
    rvPos = rvTurnPos(); rvLegal = S.legalMoves(rvPos);
    rvBoard.hardRender(rvPos.b); rvMarks(0); renderReview();
  }
  function onReviewSquare(s) {
    if (rvStage !== 'try') return;
    const go = rvLegal.filter(m => mFrom(m) === rvSel && mTo(m) === s && s !== rvSel);
    if (go.length === 1) { rvJudge(go[0]); return; }
    if (go.length) { rvPick = go; renderReview(); return; } // to the same square with or without promoting
    const p = rvPos.b[s];
    rvSel = p && sideOf(p) === rvR.side && s !== rvSel ? s : -1;
    rvPick = rvLegal.filter(m => mFrom(m) === rvSel && mTo(m) === rvSel);
    rvMarks(0); renderReview();
  }
  // The player's try, or the answer when shown is true.
  async function rvJudge(m, shown) {
    rvSel = -1; rvPick = [];
    if (m === rvR.played && !shown) { rvSay = { cls: 'bad', key: 'rvSame' }; rvMarks(0); renderReview(); return; }
    clearTimeout(rvTimer);
    const run = ++rvRun;
    rvStage = 'judge'; rvSay = { key: 'rvThinking' };
    if (shown) { rvPos = rvTurnPos(); rvBoard.hardRender(rvPos.b); }
    rvPlay(m); renderReview();
    let j = null;
    try { j = await rvAsk({ turn: rvR, move: m }); } catch (e) { /* shown below */ }
    if (run !== rvRun) return;
    if (!j) { rvStage = 'failed'; renderReview(); return; }
    rvLine = rvMoves(j.why.line);
    if (j.ok) { rvStage = 'done'; rvSay = shown ? { shown: true } : { cls: 'ok', key: j.best ? 'rvBest' : rvR.mate ? 'mpGoodMate' : 'rvGood' }; if (rvPz && !shown) solvedPuzzle(rvPz); }
    else {
      rvStage = 'wrong';
      rvSay = { cls: 'bad', key: rvR.mate ? 'mpNoMate' : j.why.mate ? 'rvBadMate' : j.why.lost ? 'rvBadLost' : 'rvBad', piece: j.why.lost };
      rvShow(rvLine.slice(1, 2));
    }
    renderReview();
  }
  const rvPiece = ty => lang === 'my' ? t('piece' + TYPE_KEY[ty]) : t('piece' + TYPE_KEY[ty] + 'en').toLowerCase();
  const rvMoveText = (m, moved, promoted) => mFrom(m) === mTo(m) ? t(promoted, { b: sqName(mTo(m)) })
    : t(moved, { p: rvPiece(typeOf(rvR.board[mFrom(m)])), a: sqName(mFrom(m)), b: sqName(mTo(m)) });
  function rvLevel(score) { const c = SittuyinReview.chance(score); return c > .85 ? 4 : c > .62 ? 3 : c > .38 ? 2 : c > .15 ? 1 : 0; }
  function renderReview() {
    if (!rvStage) return;
    const h = rvH, r = rvR, out = [];
    $('#rv-title').textContent = t(rvPz ? rvPz.mate ? 'mpMate' : 'mpBetter' : 'rvTitle');
    $('#rv-sub').textContent = h ? `${h.mode === 'online' && h.name ? h.name : pastName(h)} · ${pastResult(h)[1]} · ${pastDate(h)}` : '';
    const btn = (act, label, cls) => `<button class="btn ${cls || 'btn-secondary'}" type="button" data-rv="${act}"${rvStage === 'judge' ? ' disabled' : ''}>${label}</button>`;
    const bar = (...list) => out.push(`<div class="rv-acts">${list.join('')}</div>`);
    const text = s => out.push(`<p class="lesson-text">${s}</p>`);
    const title = s => out.push(`<h2>${s}</h2>`);
    if (rvStage === 'look') { title(t('rvLooking')); text(t('rvLookingSub')); out.push(`<span class="prog"><i id="rv-prog" style="width:${rvProg * 100}%"></i></span>`); }
    else if (rvStage === 'failed') { text(t('rvFailed')); bar(btn('back', t('rvBack'))); }
    else if (rvStage === 'none') {
      title(t('rvNone'));
      const res = pastResult(h)[0];
      text(t(res === 'win' ? 'rvNoneWin' : res === 'loss' && h.result.why === 'byMate' ? 'rvNoneLoss' : 'rvNoneText'));
      bar(btn('back', t('rvBack')));
    } else {
      title(t(rvPz ? 'mpMove' : 'rvTurn', { n: num(r.n) }));
      if (rvSay) {
        const from = mFrom(r.best), msg = rvSay.shown ? rvMoveText(r.best, 'rvShown', 'rvShownPromo')
          : t(rvSay.key, { p: rvPiece(rvSay.piece || typeOf(r.board[from])), a: sqName(from) });
        out.push(`<p class="pz-status ${rvSay.cls || ''}" role="status">${msg}</p>`);
      }
      if (rvStage === 'turn') {
        const w = r.why, row = (k, n) => `<dt>${t(k)}</dt><dd><span class="rv-pips" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<i${i === n ? ' class="on"' : ''}></i>`).join('')}</span>${t('rvS' + n)}</dd>`;
        text(rvMoveText(r.played, 'rvMoved', 'rvPromoted') + ' ' + (w.mate ? t('rvMate') : r.canMate ? t('rvCanMate') : w.lost ? t('rvLost', { p: rvPiece(w.lost) })
          : r.missed ? t('rvTake', { p: rvPiece(r.missed), a: sqName(mTo(r.best)) }) : t('rvPos')));
        out.push(`<dl class="rv-scale">${row('rvBefore', rvLevel(r.before))}${row('rvAfter', rvLevel(r.then))}</dl>`);
        bar(btn('try', t('rvFind'), 'btn-primary'), btn('what', t('rvWhat')));
        if (r.puzzles.length) out.push(`<p class="note">${t('mpSaved', { n: num(r.puzzles.length) })}</p>`);
      } else if (rvStage === 'done') {
        text(r.canMate || r.mate ? t('rvBestMate') : t('rvKept', { s: t('rvK' + rvLevel(r.before)) }));
        if (rvPz) text(rvMoveText(r.played, 'mpPlayed', 'rvPromoted'));
        bar(btn('follow', t('rvFollow')), rvPz && nextPuzzle() ? btn('next', t('mpNext'), 'btn-primary') : btn('back', t('rvBack'), 'btn-primary'));
      } else if (rvStage === 'wrong') bar(btn('try', t('rvAgain'), 'btn-primary'), btn('answer', t('rvAnswer')));
      else {
        if (!rvSay) out.push(`<p class="pz-status">${t(!rvPz ? 'rvAsk' : rvPz.mate ? 'mpAskMate' : 'mpAsk')}</p>`);
        if (rvPick.length) bar(...rvPick.map((m, i) => btn('pick' + i, t(!mPromo(m) ? 'rvStay' : mFrom(m) === mTo(m) ? 'promoteHere' : 'rvPromo'))));
        bar(btn('hint', t('rvHint')), btn('answer', t('rvAnswer'), 'btn-ghost'));
      }
    }
    $('#rv-card').innerHTML = out.join('');
  }
  const RV_DO = {
    back: () => { if (here && here.i > 0) history.back(); else show('history'); },
    next: () => { const z = nextPuzzle(); if (z) openReview(z.g, z); },
    try: rvTry, answer: () => rvJudge(rvR.best, true),
    what: () => rvShow(rvMoves(rvR.why.line), rvTurnPos()),
    follow: () => rvShow(rvLine, rvTurnPos()),
    hint: () => { rvSel = -1; rvPick = []; rvSay = { key: 'rvHintMsg', hint: true }; rvMarks(0); renderReview(); }
  };
  $('#view-review').addEventListener('click', e => {
    const b = e.target.closest('[data-rv]'); if (!b) return;
    const act = b.dataset.rv;
    if (act.startsWith('pick')) rvJudge(rvPick[+act.slice(4)]); else RV_DO[act]();
  });
  $('#hs-review').addEventListener('click', () => { if (replay && replay.h) openReview(replay.h.id); });
  // Offered on the board when a game ends.
  function reviewButton() { return canReview(past.find(h => h.id === game.id)) ? `<button class="btn btn-secondary" type="button" data-review="${esc(game.id)}">${t('rvOpen')}</button>` : ''; }
  $('#game-board').addEventListener('click', e => { const b = e.target.closest('[data-review]'); if (b) openReview(b.dataset.review); });

  // ---------- puzzles from the player's own games ----------
  // Moments found by the review: mistakes, and checkmates the player let go. Kept on this device
  // only, as the game's id and the move's number, so a puzzle goes when its game goes.
  const MP_PAGE = 24;
  let mpShown = MP_PAGE, mpFailed = false;
  let mine = { seen: [], list: [] }; // games checked, and { g: game, i: half-move, best, before, then, mate, done }
  try { const v = JSON.parse(localStorage.getItem('sittuyin-mine')); if (v && Array.isArray(v.seen) && Array.isArray(v.list)) mine = v; } catch (e) { /* storage blocked */ }
  function storeMine() {
    const here = new Set(past.map(h => h.id));
    mine.seen = mine.seen.filter(id => here.has(id)); mine.list = mine.list.filter(z => here.has(z.g));
    try { localStorage.setItem('sittuyin-mine', JSON.stringify(mine)); } catch (e) { /* storage blocked */ }
  }
  // Newest game first, and the ones still to solve before the solved ones.
  function myPuzzles() {
    const at = new Map(past.map((h, i) => [h.id, i]));
    return mine.list.filter(z => at.has(z.g)).sort((a, b) => !!a.done - !!b.done || at.get(a.g) - at.get(b.g) || a.i - b.i);
  }
  const notChecked = () => { const seen = new Set(mine.seen); return past.filter(h => canReview(h) && !seen.has(h.id)); };
  function keepPuzzles(id, list) {
    if (mine.seen.includes(id)) return;
    mine.seen.push(id);
    mine.list.push(...list.map(z => Object.assign({ g: id }, z)));
    storeMine();
  }
  function solvedPuzzle(z) { z.done = 1; storeMine(); }
  // The one after this in the list, then from the top again.
  function nextPuzzle() {
    const all = myPuzzles().filter(z => !z.done || z === rvPz), at = all.indexOf(rvPz);
    return all.slice(at + 1).concat(all.slice(0, Math.max(at, 0))).find(z => z !== rvPz) || null;
  }
  async function findPuzzles() {
    const todo = notChecked();
    if (!todo.length || mpScan) return;
    const scan = mpScan = { at: 0, of: todo.length, p: 0 };
    mpFailed = false; renderMine();
    for (const h of todo) {
      scan.at++; scan.p = 0; renderMine();
      let r = null;
      try { r = await rvAsk({ game: rvGameOf(h), only: true }, p => { scan.p = p; const b = $('#mp-prog'); if (b) b.style.width = p * 100 + '%'; }); } catch (e) { /* shown below */ }
      if (mpScan !== scan) return; // stopped, or the screen was left
      if (!r) { mpFailed = true; break; }
      keepPuzzles(h.id, r.puzzles);
    }
    mpScan = null; renderMine();
  }
  function miniBoard(z, h) {
    const { board } = SittuyinReview.turn(rvGameOf(h), z.i);
    return Array.from({ length: 64 }, (_, k) => {
      const s = h.side ? (k >> 3) * 8 + 7 - (k & 7) : (7 - (k >> 3)) * 8 + (k & 7), p = board[s];
      return `<i${((s >> 3) + s) & 1 ? ' class="lt"' : ''}>${p ? pieceSVG(p) : ''}</i>`;
    }).join('');
  }
  function renderMine() {
    const all = myPuzzles(), open = all.filter(z => !z.done).length, left = notChecked().length;
    $('#mp-n').hidden = !open; $('#mp-n').textContent = num(open);
    if (view !== 'mine') return;
    $('#mp-score').textContent = all.length ? t('mpScore', { n: num(all.length), d: num(all.length - open) }) : '';
    const box = $('#mp-find'), any = past.some(canReview);
    box.hidden = !mpScan && !left && !!all.length;
    box.innerHTML = mpScan ? `<p class="note" role="status">${t('mpBusy', { i: num(mpScan.at), n: num(mpScan.of) })}</p><button class="btn btn-secondary" type="button" data-mp="stop">${t('mpStop')}</button><span class="prog"><i id="mp-prog" style="width:${mpScan.p * 100}%"></i></span>`
      : left ? `<p class="note">${mpFailed ? t('mpFailed') + ' ' : ''}${t('mpLeft', { n: num(left) })}</p><button class="btn btn-primary" type="button" data-mp="find">${t('mpFind')}</button>`
      : any ? `<p class="note">${t('mpEmpty')}</p>` : `<p class="note">${t('mpNoGames')}</p><button class="btn btn-primary" type="button" data-mp="play">${t('mpPlay')}</button>`;
    $('#mp-more').hidden = all.length <= mpShown; $('#mp-kept').hidden = !all.length;
    const games = new Map(past.map(h => [h.id, h]));
    $('#mp-list').innerHTML = all.slice(0, mpShown).map(z => {
      const h = games.get(z.g);
      return `<button type="button" data-g="${esc(z.g)}" data-i="${z.i}"><span class="arr-mini" aria-hidden="true">${miniBoard(z, h)}</span>
        <span class="mp-txt"><b>${t(z.mate ? 'mpMate' : 'mpBetter')}</b><small>${esc(pastName(h))} · ${t('mpMove', { n: num((z.i >> 1) + 1) })}</small><small>${pastDate(h)}</small>${z.done ? `<span class="chip">${t('mpSolved')}</span>` : ''}</span></button>`;
    }).join('');
  }
  $('#mp-find').addEventListener('click', e => {
    const b = e.target.closest('[data-mp]'); if (!b) return;
    if (b.dataset.mp === 'find') findPuzzles();
    else if (b.dataset.mp === 'stop') { stopReview(); renderMine(); }
    else newGameWith('ai');
  });
  $('#mp-list').addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b) return;
    openReview(b.dataset.g, mine.list.find(z => z.g === b.dataset.g && z.i === +b.dataset.i));
  });
  $('#mp-more').addEventListener('click', () => { mpShown += MP_PAGE; renderMine(); });
  $('#mp-back').addEventListener('click', () => { if (here && here.i > 0) history.back(); else show('puzzles'); });

  // ---------- puzzles: non-stop checks (U Bha, chapter 17), then forced mates from the 1965 and 1989 books (src) ----------
  const PUZ = window.SITTUYIN_PUZZLES || [];
  const PZ_T = { k: K, g: G, e: E, n: N, r: R, p: P };
  let pzIdx = 0, pzPos = null, pzNode = null, pzUsed = 0, pzSel = -1, pzLegal = [], pzLast = null, pzState = 'play', pzMsg = null, pzTimer = null;
  let pzDone = new Set();
  try { pzDone = new Set(JSON.parse(localStorage.getItem('sittuyin-puzzles') || '[]')); } catch (e) { /* ignore */ }
  const pzBoard = makeBoard($('#pz-board'), { onSquare: onPuzzleSquare });
  const mvKey = m => sqName(mFrom(m)) + sqName(mTo(m)) + (mPromo(m) ? '=' : '');
  const pzNum = n => lang === 'my' ? toMyNum(n) : String(n);
  function pzGroup(x) { return x.src || (x.n <= 5 ? x.n : 9); }
  // texts that differ when quiet moves are allowed
  const pzT = (P0, key) => t(P0.src ? key + 'Q' : key);
  function openPuzzle(i) { loadPuzzle(i); showFromTop('puzzles'); }
  function loadPuzzle(i) {
    if (!PUZ.length) return;
    clearTimeout(pzTimer);
    pzIdx = (i + PUZ.length) % PUZ.length;
    const P0 = PUZ[pzIdx], b = new Int8Array(64);
    P0.rows.forEach((row, ri) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      b[(7 - ri) * 8 + c] = pc(ch === ch.toUpperCase() ? 0 : 1, PZ_T[ch.toLowerCase()]);
    }));
    pzPos = new S.Position(b, 0); pzNode = P0.tree; pzUsed = 0; pzSel = -1; pzLegal = []; pzLast = null; pzState = 'play'; pzMsg = null;
    pzBoard.hardRender(pzPos.b); pzBoard.banner('');
    renderPuzzle();
  }
  function pzMarks() {
    const m = {};
    if (pzLast) m.last = new Set([pzLast.from, pzLast.to]);
    if (pzSel >= 0) {
      m.sel = pzSel; m.target = new Set(); m.capture = new Set(); m.promo = new Set(); m['promo-here'] = new Set();
      for (const mv of pzLegal) { const to = mTo(mv); if (mPromo(mv)) { if (to === pzSel) m['promo-here'].add(to); else m.promo.add(to); } else if (pzPos.b[to]) m.capture.add(to); else m.target.add(to); }
    }
    if (pzPos.king[1] >= 0 && S.inCheck(pzPos, 1)) m.check = pzPos.king[1];
    return m;
  }
  function renderPuzzle() {
    if (!PUZ.length || !pzPos) return;
    const P0 = PUZ[pzIdx];
    $('#pz-num').textContent = t('pzNum').replace('{i}', pzNum(pzIdx + 1)).replace('{total}', pzNum(PUZ.length));
    $('#pz-title').textContent = pzT(P0, 'pzTitle').replace('{n}', pzNum(P0.n));
    $('#pz-text').textContent = pzT(P0, 'pzText').replace('{n}', pzNum(P0.n)) + (P0.pm ? ' ' + t('pzPawn') : '');
    $('#pz-src').innerHTML = P0.src ? `${t(P0.src === 'k' ? 'srcK' : 'srcM', { p: lang === 'my' ? toMyNum(P0.p) : P0.p })} <button type="button" class="linkish" data-go="book" data-anchor="more-books">${t('bookOpen')}</button>`
      : `${t('pzSource').replace('{d}', pzNum(P0.diagram))}${P0.bookSide ? ' ' + t('pzSwapped') : ''} <button type="button" class="linkish" data-go="book">${t('bookOpen')}</button>`;
    // check counter
    $('#pz-checks').innerHTML = Array.from({ length: P0.n }, (_, i) => `<i class="${i < pzUsed ? 'used' : ''}"></i>`).join('') +
      `<span>${pzT(P0, 'pzChecksLeft').replace('{n}', pzNum(P0.n - pzUsed))}</span>`;
    const st = $('#pz-status');
    const msg = pzState === 'solved' ? t('pzSolved') : pzState === 'shown' ? t('pzShown') : pzState === 'showing' ? t('pzShowing') : pzMsg ? t(pzMsg).replace('{n}', pzNum(P0.n)) : pzT(P0, 'pzYourMove');
    st.textContent = msg;
    st.className = 'pz-status' + (pzState === 'solved' ? ' ok' : pzMsg === 'pzNotCheck' || pzMsg === 'pzWrong' || pzMsg === 'pzWrongQ' || pzMsg === 'pzStale' || pzMsg === 'pzNotPawn' ? ' bad' : '');
    $('#pz-hint').disabled = pzState !== 'play';
    $('#pz-solve').disabled = pzState !== 'play';
    $('#pz-prev').textContent = t('pzPrevBtn'); $('#pz-next').textContent = t('pzNextBtn');
    $('#m-pz-sub').textContent = t('menuPuzzlesSub').replace('{n}', pzNum(PUZ.length)).replace('{d}', pzNum(pzDone.size));
    // list
    let html = '', g = null;
    PUZ.forEach((x, i) => {
      const gg = pzGroup(x);
      if (gg !== g) { g = gg; html += `<li class="ch-head">${x.src ? t(gg === 'k' ? 'pzGroupK' : 'pzGroupM') : gg === 9 ? t('pzLong') : t('pzGroupN').replace('{n}', pzNum(gg))}</li>`; }
      html += `<li><button type="button" class="${pzDone.has(x.id) ? 'done' : ''}" ${i === pzIdx ? 'aria-current="step"' : ''} data-i="${i}"><span class="ln">${pzDone.has(x.id) ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 18-5.7-5.7 1.4-1.4 4.3 4.3 9.2-9.2 1.4 1.4z"/></svg>' : pzNum(i + 1)}</span><span class="lt">${pzT(x, 'pzListItem').replace('{d}', x.src ? (lang === 'my' ? toMyNum(x.p) : x.p) : pzNum(x.diagram)).replace('{n}', pzNum(x.n))}</span></button></li>`;
    });
    const list = $('#pz-list'); list.innerHTML = html;
    $$('button', list).forEach(b => b.addEventListener('click', () => openPuzzle(+b.dataset.i)));
    $('#pz-progress').textContent = t('pzDone').replace('{n}', pzNum(pzDone.size)).replace('{total}', pzNum(PUZ.length));
    pzBoard.mark(pzMarks());
  }
  function pzApply(m) {
    S.make(pzPos, m);
    pzLast = { from: mFrom(m), to: mTo(m) };
    pzBoard.render(pzPos.b, pzLast);
  }
  function pzPlay(m) {
    const key = mvKey(m), P0 = PUZ[pzIdx];
    counts.once('puzzle.tried.' + P0.id);
    pzSel = -1; pzLegal = [];
    if (!(key in pzNode)) {
      const q = pzPos.clone(); S.make(q, m);
      const isCheck = S.inCheck(q, 1);
      const stuck = !S.legalMoves(q).length, mate = isCheck && stuck;
      pzMsg = P0.src ? (stuck && !isCheck ? 'pzStale' : 'pzWrongQ') : !isCheck ? 'pzNotCheck' : mate && P0.pm ? 'pzNotPawn' : 'pzWrong';
      renderPuzzle(); return;
    }
    pzMsg = null; pzUsed++;
    const next = pzNode[key];
    pzApply(m);
    if (next === 0) { pzFinish('solved'); return; }
    pzMsg = 'pzGood'; pzNode = null; renderPuzzle();
    pzTimer = setTimeout(() => {
      const [rk, child] = next;
      pzPos.side = 1;
      const r = S.legalMoves(pzPos).find(x => mvKey(x) === rk);
      if (r != null) pzApply(r);
      pzPos.side = 0; pzNode = child; renderPuzzle();
    }, 500);
  }
  function storePuzzles() {
    try { localStorage.setItem('sittuyin-puzzles', JSON.stringify([...pzDone])); } catch (e) { /* ignore */ }
  }
  function pzFinish(state) {
    pzState = state; pzMsg = null;
    if (state === 'solved') counts.once('puzzle.solved.' + PUZ[pzIdx].id);
    if (state === 'solved') { pzDone.add(PUZ[pzIdx].id); storePuzzles(); if (sync) sync.changed(); }
    renderPuzzle();
    if (state === 'solved') pzTimer = setTimeout(showPzDone, 650);
  }
  // next puzzle: the next unsolved one after this, else simply the next one
  function pzNextIdx() {
    for (let k = 1; k <= PUZ.length; k++) { const j = (pzIdx + k) % PUZ.length; if (!pzDone.has(PUZ[j].id)) return j; }
    return (pzIdx + 1) % PUZ.length;
  }
  function showPzDone() {
    const P0 = PUZ[pzIdx], d = $('#dlg-pz-done');
    $('#pz-done-sub').textContent = pzT(P0, 'pzDoneSub').replace('{n}', pzNum(pzUsed)).replace('{d}', P0.src ? (lang === 'my' ? toMyNum(P0.p) : P0.p) : pzNum(P0.diagram));
    $('#pz-done-dots').innerHTML = Array.from({ length: P0.n }, (_, i) => `<i class="${i < pzUsed ? 'used' : ''}"></i>`).join('');
    $('#pz-done-count').textContent = pzDone.size >= PUZ.length ? t('pzAllDone')
      : t('pzDoneCount').replace('{n}', pzNum(pzDone.size)).replace('{total}', pzNum(PUZ.length));
    if (typeof d.showModal === 'function' && !d.open) d.showModal();
  }
  $('#dlg-pz-done').addEventListener('close', () => {
    if ($('#dlg-pz-done').returnValue === 'next') openPuzzle(pzNextIdx());
  });
  function onPuzzleSquare(s) {
    if (pzState !== 'play' || !pzNode) return;
    if (pzSel >= 0) {
      const cand = pzLegal.filter(m => mTo(m) === s && !(mPromo(m) && s === pzSel));
      if (cand.length) { pzPlay(cand.find(m => mvKey(m) in pzNode) || cand[0]); return; }
    }
    const p = pzPos.b[s];
    if (p && sideOf(p) === 0 && s !== pzSel) { pzPos.side = 0; pzSel = s; pzLegal = S.legalMoves(pzPos).filter(m => mFrom(m) === s); }
    else { pzSel = -1; pzLegal = []; }
    pzMsg = null; renderPuzzle();
    // in-place promotion
    if (pzSel >= 0 && pzLegal.some(m => mPromo(m) && mTo(m) === pzSel)) {
      const act = $('#pz-actions');
      act.innerHTML = `<button class="btn btn-primary" type="button">${t('promoteHere')}</button>`;
      $('button', act).addEventListener('click', () => { act.innerHTML = ''; pzPlay(pzLegal.find(m => mPromo(m) && mTo(m) === pzSel)); });
    } else $('#pz-actions').innerHTML = '';
  }
  $('#pz-reset').addEventListener('click', () => loadPuzzle(pzIdx));
  $('#pz-prev').addEventListener('click', () => openPuzzle(pzIdx - 1));
  $('#pz-next').addEventListener('click', () => openPuzzle(pzIdx + 1));
  $('#pz-hint').addEventListener('click', () => {
    if (!pzNode) return;
    const key = Object.keys(pzNode)[0];
    pzPos.side = 0;
    const m = S.legalMoves(pzPos).find(x => mvKey(x) === key);
    if (m == null) return;
    pzSel = mFrom(m); pzLegal = S.legalMoves(pzPos).filter(x => mFrom(x) === pzSel);
    pzMsg = PUZ[pzIdx].src ? 'pzHintMsgQ' : 'pzHintMsg'; renderPuzzle();
  });
  $('#pz-solve').addEventListener('click', () => {
    if (!pzNode) return;
    pzState = 'showing'; pzSel = -1; pzLegal = []; pzMsg = null;
    counts.once('puzzle.shown.' + PUZ[pzIdx].id);
    const step = () => {
      const key = Object.keys(pzNode)[0];
      pzPos.side = 0;
      const m = S.legalMoves(pzPos).find(x => mvKey(x) === key);
      pzUsed++; pzApply(m);
      const next = pzNode[key];
      if (next === 0) { pzState = 'shown'; renderPuzzle(); return; }
      renderPuzzle();
      pzTimer = setTimeout(() => {
        pzPos.side = 1;
        const r = S.legalMoves(pzPos).find(x => mvKey(x) === next[0]);
        pzApply(r); pzPos.side = 0; pzNode = next[1]; renderPuzzle();
        pzTimer = setTimeout(step, 700);
      }, 700);
    };
    renderPuzzle(); step();
  });

  // ---------- moving to the new address (move.js) ----------
  $('#moving').hidden = !NEW_HOME;
  $('#moving').addEventListener('click', async e => {
    e.preventDefault();
    counts.once('move.start');
    const [to] = await Promise.all([SittuyinMove.link(NEW_HOME).catch(() => NEW_HOME), counts.now()]);
    location.href = to;
  });
  async function bootMove(hash) {
    const got = await SittuyinMove.arrived(hash, { lessons: LESSONS.length, puzzles: PUZ.map(p => p.id) });
    if (!got) return;
    if (got.choices.lang && I18N[got.choices.lang]) { lang = got.choices.lang; applyLang(); }
    if (!got.lessons.length && !got.puzzles.length && !got.past.length) return;
    $('#move-text').textContent = t('mvFound', { l: num(got.lessons.length), p: num(got.puzzles.length), g: num(got.past.length) }) + (got.left ? ' ' + t('mvLeft', { n: num(got.left) }) : '');
    $('#move-add').onclick = async () => {
      if (!SittuyinMove.add(got)) { $('#move-error').textContent = t('mvFail'); $('#move-error').hidden = false; return; }
      counts.once('move.done');
      await counts.now();
      location.reload();
    };
    $('#dlg-move').showModal();
  }

  // ---------- boot ----------
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && game && game.sel >= 0) { game.sel = -1; game.legal = []; renderMarks(); renderActions(); } });
  applyLang();
  loadLesson(startLesson());
  loadPuzzle(0);
  const landed = location.hash, start = landed.slice(1);
  bootHistory();
  show(VIEWS.includes(start) ? start : 'home');
  renderHome();
  bootOnline(start);
  counts.today(NEW_HOME ? 'day.old' : 'day.new');
  bootMove(landed);
})();
