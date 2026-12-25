/* Address of the online game server. Empty hides online play, as on GitHub Pages.
 * On Vercel, tools/write-config.js replaces this file. */
window.SITTUYIN_SERVER = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'ws://' + location.hostname + ':8787' : '';
