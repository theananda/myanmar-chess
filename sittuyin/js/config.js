/* Address of the online game server. Empty hides online play.
 * On Vercel, tools/write-config.js replaces this file, so what is here is for
 * local work and for the old address on GitHub Pages. There, SITTUYIN_NEW_HOME
 * turns on the message that the app is moving (move.js). */
(function () {
  const host = location.hostname, old = host === 'theananda.github.io';
  window.SITTUYIN_SERVER = old ? 'wss://myanmar-chess-production.up.railway.app'
    : ['localhost', '127.0.0.1'].includes(host) ? 'ws://' + host + ':8787' : '';
  window.SITTUYIN_NEW_HOME = old ? 'https://www.sittuyin.org/' : '';
})();
