/* Address of the online game server. Empty hides online play.
 * GitHub Pages uses the address below. On Vercel, tools/write-config.js
 * replaces this file. */
window.SITTUYIN_SERVER = {
  'theananda.github.io': 'wss://myanmar-chess-production.up.railway.app',
  localhost: 'ws://localhost:8787',
  '127.0.0.1': 'ws://127.0.0.1:8787'
}[location.hostname] || '';
