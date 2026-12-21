/* Sittuyin service worker: works offline after the first visit.
 * Bump VERSION whenever any cached file changes. */
const VERSION = 'sittuyin-v4';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css?v=4',
  './js/i18n.js?v=4',
  './js/engine.js?v=4',
  './js/ai.js?v=4',
  './js/pieces.js?v=4',
  './js/app.js?v=4',
  './js/ai-worker.js?v=4',
  './js/engine.js',
  './js/ai.js',
  './img/favicon.svg?v=4',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './fonts/Roboto-400.woff2',
  './fonts/Roboto-500.woff2',
  './fonts/Roboto-700.woff2',
  './fonts/NotoSansMyanmar-400.woff2',
  './fonts/NotoSansMyanmar-700.woff2'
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
