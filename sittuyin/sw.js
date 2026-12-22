/* Sittuyin service worker: works offline after the first visit.
 * Bump VERSION whenever any cached file changes. */
const VERSION = 'sittuyin-v12';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css?v=12',
  './js/i18n.js?v=12',
  './js/engine.js?v=12',
  './js/ai.js?v=12',
  './js/pieces.js?v=12',
  './js/app.js?v=12',
  './js/ai-worker.js?v=12',
  './js/engine.js',
  './js/ai.js',
  './img/favicon.png?v=12',
  './icons/mark-96.png',
  './img/pieces/rK.webp',
  './img/pieces/rG.webp',
  './img/pieces/rE.webp',
  './img/pieces/rN.webp',
  './img/pieces/rR.webp',
  './img/pieces/rP.webp',
  './img/pieces/bK.webp',
  './img/pieces/bG.webp',
  './img/pieces/bE.webp',
  './img/pieces/bN.webp',
  './img/pieces/bR.webp',
  './img/pieces/bP.webp',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './img/pieces/modern/rK.webp',
  './img/pieces/modern/rG.webp',
  './img/pieces/modern/rE.webp',
  './img/pieces/modern/rN.webp',
  './img/pieces/modern/rR.webp',
  './img/pieces/modern/rP.webp',
  './img/pieces/modern/bK.webp',
  './img/pieces/modern/bG.webp',
  './img/pieces/modern/bE.webp',
  './img/pieces/modern/bN.webp',
  './img/pieces/modern/bR.webp',
  './img/pieces/modern/bP.webp',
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
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Pages: network first so updates show up, cache when offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html'))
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
