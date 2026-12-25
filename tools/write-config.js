/* Vercel build step: writes the online server's address into the app.
 * Set SITTUYIN_SERVER in the Vercel project, e.g. wss://play.sittuyin.org */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const server = (process.env.SITTUYIN_SERVER || '').trim().replace(/^http/i, 'ws').replace(/\/$/, '');
if (server && !/^wss:\/\/[^\s/]+$/i.test(server)) throw new Error('SITTUYIN_SERVER must look like wss://play.example.org');
if (!server) console.warn('SITTUYIN_SERVER is not set: online play will be hidden.');
fs.writeFileSync(path.join(__dirname, '../sittuyin/js/config.js'), `window.SITTUYIN_SERVER = ${JSON.stringify(server)};\n`);
