/* Vercel build step: writes the online server's address into the app, and on
 * the live site turns on Vercel Web Analytics (visits only, no cookies).
 * Set SITTUYIN_SERVER in the Vercel project, e.g. wss://play.sittuyin.org */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const server = (process.env.SITTUYIN_SERVER || '').trim().replace(/^http/i, 'ws').replace(/\/$/, '');
if (server && !/^wss:\/\/[^\s/]+$/i.test(server)) throw new Error('SITTUYIN_SERVER must look like wss://play.example.org');
if (!server) console.warn('SITTUYIN_SERVER is not set: online play will be hidden.');
// Runs in the browser. Room codes are in the part of the address that is cut off.
function analytics() {
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.va('beforeSend', event => ({ ...event, url: event.url.split(/[?#]/)[0] }));
  const el = document.createElement('script');
  el.src = '/_vercel/insights/script.js';
  el.defer = true;
  document.head.appendChild(el);
}
const lines = [`window.SITTUYIN_SERVER = ${JSON.stringify(server)};`];
if (process.env.VERCEL_ENV === 'production') lines.push(`(${analytics})();`);
fs.writeFileSync(path.join(__dirname, '../sittuyin/js/config.js'), lines.join('\n') + '\n');
