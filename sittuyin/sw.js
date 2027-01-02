/* Sittuyin service worker: works offline after the first visit.
 * Bump VERSION whenever any cached file changes. */
const VERSION = 'sittuyin-v131';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css?v=131',
  './js/i18n.js?v=131',
  './js/config.js?v=131',
  './js/engine.js?v=131',
  './js/online.js?v=131',
  './js/account.js?v=131',
  './js/sync.js?v=131',
  './js/counts.js?v=131',
  './js/move.js?v=131',
  './privacy.html',
  './js/ai.js?v=131',
  './js/pieces.js?v=131',
  './js/games.js?v=131',
  './js/puzzles.js?v=131',
  './js/app.js?v=131',
  './js/ai-worker.js?v=131',
  './js/review.js?v=131',
  './js/review-worker.js?v=131',
  './js/engine.js',
  './js/ai.js',
  './img/favicon.png?v=131',
  './icons/mark-96.png',
  './img/pieces/rK.webp?v=131',
  './img/pieces/rG.webp?v=131',
  './img/pieces/rE.webp?v=131',
  './img/pieces/rN.webp?v=131',
  './img/pieces/rR.webp?v=131',
  './img/pieces/rP.webp?v=131',
  './img/pieces/bK.webp?v=131',
  './img/pieces/bG.webp?v=131',
  './img/pieces/bE.webp?v=131',
  './img/pieces/bN.webp?v=131',
  './img/pieces/bR.webp?v=131',
  './img/pieces/bP.webp?v=131',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './img/pieces/modern-dark/rK.webp?v=131',
  './img/pieces/modern-dark/rG.webp?v=131',
  './img/pieces/modern-dark/rE.webp?v=131',
  './img/pieces/modern-dark/rN.webp?v=131',
  './img/pieces/modern-dark/rR.webp?v=131',
  './img/pieces/modern-dark/rP.webp?v=131',
  './img/pieces/modern-dark/bK.webp?v=131',
  './img/pieces/modern-dark/bG.webp?v=131',
  './img/pieces/modern-dark/bE.webp?v=131',
  './img/pieces/modern-dark/bN.webp?v=131',
  './img/pieces/modern-dark/bR.webp?v=131',
  './img/pieces/modern-dark/bP.webp?v=131',
  './img/pieces/konbaung/rK.webp?v=131',
  './img/pieces/konbaung/rG.webp?v=131',
  './img/pieces/konbaung/rE.webp?v=131',
  './img/pieces/konbaung/rN.webp?v=131',
  './img/pieces/konbaung/rR.webp?v=131',
  './img/pieces/konbaung/rP.webp?v=131',
  './img/pieces/konbaung/bK.webp?v=131',
  './img/pieces/konbaung/bG.webp?v=131',
  './img/pieces/konbaung/bE.webp?v=131',
  './img/pieces/konbaung/bN.webp?v=131',
  './img/pieces/konbaung/bR.webp?v=131',
  './img/pieces/konbaung/bP.webp?v=131',
  './img/pieces/modern/rK.webp?v=131',
  './img/pieces/modern/rG.webp?v=131',
  './img/pieces/modern/rE.webp?v=131',
  './img/pieces/modern/rN.webp?v=131',
  './img/pieces/modern/rR.webp?v=131',
  './img/pieces/modern/rP.webp?v=131',
  './img/pieces/modern/bK.webp?v=131',
  './img/pieces/modern/bG.webp?v=131',
  './img/pieces/modern/bE.webp?v=131',
  './img/pieces/modern/bN.webp?v=131',
  './img/pieces/modern/bR.webp?v=131',
  './img/pieces/modern/bP.webp?v=131',
  './img/pieces/ubha/rK.webp?v=131',
  './img/pieces/ubha/rG.webp?v=131',
  './img/pieces/ubha/rE.webp?v=131',
  './img/pieces/ubha/rN.webp?v=131',
  './img/pieces/ubha/rR.webp?v=131',
  './img/pieces/ubha/rP.webp?v=131',
  './img/pieces/ubha/bK.webp?v=131',
  './img/pieces/ubha/bG.webp?v=131',
  './img/pieces/ubha/bE.webp?v=131',
  './img/pieces/ubha/bN.webp?v=131',
  './img/pieces/ubha/bR.webp?v=131',
  './img/pieces/ubha/bP.webp?v=131',
  './book/cover.jpg?v=131',
  './book/pieces.jpg?v=131',
  './book/cover-maung-maung-latt.jpg?v=131',
  './book/cover-maung-maung-aye.jpg?v=131',
  './book/cover-kyin-maung-tun-hla.jpg?v=131',
  './fonts/Archivo-800.woff2',
  './fonts/NotoSans-400.woff2',
  './fonts/NotoSans-600.woff2',
  './fonts/MyanmarThuriya.woff2',
  './fonts/Yunghkio.woff2',
  './fonts/NotoSansMyanmar-400.woff2'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('sittuyin-') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // Visit counting on Vercel: always straight from the network.
  if (url.pathname.startsWith('/_vercel/')) return;
  // The book PDF is large: leave it to the browser, never cache it here.
  if (url.pathname.endsWith('.pdf')) return;
  // The Android app file too, so a new version is never hidden by an old copy.
  if (url.pathname.endsWith('.apk')) return;
  // Pages: network first so updates show up, cache when offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => {
        const home = url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
        if (home && res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put('./index.html', copy));
        }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html')))
    );
    return;
  }
  // Everything else: cache first, then network (and keep a copy).
  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});
