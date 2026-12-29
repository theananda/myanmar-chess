/* Accounts over HTTP: Google Sign-In, nickname, saved progress and games, sign-out and deletion.
 *
 *   GET    /info      { google, player }  google is the client id, or null
 *   POST   /signin    { credential } -> { token, player }
 *   PATCH  /account   { name } -> { player }
 *   POST   /sync      { owner, lessons, puzzles, games, removed, clear, rev, count }
 *                     -> { owner, lessons, puzzles, rev, ids }
 *                     owner is the account the device last synced with, or null. For another
 *                     account nothing is saved and the error is "otherplayer". rev is the one
 *                     from the last answer, and count how many games the account should now
 *                     have. When either is wrong, ids lists all the games in the account.
 *                     The app up to v120 sends have instead; see store.js.
 *   POST   /games     { ids } -> { games }
 *   POST   /signout
 *   DELETE /account   removes the player and every sign-in at once
 *   POST   /count     { id, counts } -> {}   what was used in the app, without an account; see totals.js
 *   GET    /stats?days=30   daily totals, for the owner: the bearer token is STATS_KEY
 *
 * Signed-in requests carry "Authorization: Bearer <token>". No cookies are used.
 */
'use strict';
const crypto = require('node:crypto');
const { dayOf, cleanCounts } = require('./totals.js');
const { cleanSaved, cleanIds } = require('./saved.js');
const { OAuth2Client } = require('google-auth-library');

const MAX_BODY = 8192, MAX_SYNC = 512 * 1024;
const COUNTED = 20000; // ids of messages with counts to remember
const PER_MINUTE = 120; // account requests from one address; phone networks share addresses

// Letters of any script with their marks, digits, space and . _ - only.
const NAME = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]{1,23}$/u;
function cleanName(value) {
  if (typeof value !== 'string' || value.length > 200) return null;
  const name = value.normalize('NFC').replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
  return NAME.test(name) ? name : null;
}

// Returns Google's id for the account. The email and name in the credential are not read.
function googleVerifier(clientId) {
  const client = new OAuth2Client();
  return async credential => {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
    return ticket.getPayload().sub;
  };
}

// Compares hashes, so that the time taken says nothing about the key.
const digest = s => crypto.createHash('sha256').update(s).digest();
const sameKey = (a, b) => crypto.timingSafeEqual(digest(a), digest(b));

class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

function createAccounts({ store, clientId, verify, allowed, onChange, onDelete, totals, statsKey, live }) {
  const checkGoogle = verify || (clientId && googleVerifier(clientId));
  let hits = new Map();
  const counted = new Set();
  const forget = setInterval(() => { hits = new Map(); }, 60000);
  forget.unref();

  // Counts have a limit of their own, so that they never hold up a sign-in.
  function limit(req, group) {
    const ip = group + (req.headers['x-real-ip'] || req.socket.remoteAddress);
    const n = (hits.get(ip) || 0) + 1;
    hits.set(ip, n);
    if (n > PER_MINUTE) throw new HttpError(429, 'slow');
  }
  async function body(req, max = MAX_BODY) {
    let text = '';
    req.setEncoding('utf8');
    for await (const part of req) {
      text += part;
      if (text.length > max) throw new HttpError(413, 'badmessage');
    }
    try { const o = JSON.parse(text); if (o && typeof o === 'object') return o; } catch (e) { /* refused below */ }
    throw new HttpError(400, 'badmessage');
  }
  const tokenOf = req => (/^Bearer ([\w-]{20,100})$/.exec(req.headers.authorization || '') || [])[1];
  const show = p => ({ name: p.name, xp: p.xp });
  async function current(req) {
    const token = tokenOf(req), player = token && await store.playerFor(token);
    if (!player) throw new HttpError(401, 'signin');
    return player;
  }

  const routes = {
    'GET /info': async req => {
      if (!store) return { google: null, player: null };
      const token = tokenOf(req), player = token && await store.playerFor(token);
      return { google: clientId, player: player ? show(player) : null };
    },
    'POST /signin': async req => {
      const { credential } = await body(req);
      if (typeof credential !== 'string') throw new HttpError(400, 'badmessage');
      let googleId;
      try { googleId = await checkGoogle(credential); } catch (e) { throw new HttpError(401, 'google'); }
      const player = await store.signIn(googleId);
      if (player.created) totals.accountMade();
      return { token: await store.startSession(player.id), player: show(player) };
    },
    'PATCH /account': async req => {
      const player = await current(req), name = cleanName((await body(req)).name);
      if (!name) throw new HttpError(400, 'badname');
      const changed = await store.rename(player.id, name);
      if (!changed) throw new HttpError(401, 'signin');
      onChange(changed);
      return { player: show(changed) };
    },
    'POST /sync': async req => {
      const player = await current(req), sent = cleanSaved(await body(req, MAX_SYNC));
      if (!sent) throw new HttpError(400, 'badmessage');
      if (sent.owner && sent.owner !== player.id) throw new HttpError(409, 'otherplayer');
      const saved = await store.sync(player.id, sent);
      if (!saved) throw new HttpError(401, 'signin');
      return { owner: player.id, ...saved };
    },
    'POST /games': async req => {
      const player = await current(req), ids = cleanIds(await body(req, 5 * MAX_BODY));
      if (!ids) throw new HttpError(400, 'badmessage');
      return { games: await store.games(player.id, ids) };
    },
    'POST /signout': async req => {
      const token = tokenOf(req);
      if (token) await store.endSession(token);
      return {};
    },
    'DELETE /account': async req => {
      const player = await current(req);
      await store.deletePlayer(player.id);
      onDelete(player.id);
      totals.accountDeleted();
      return {};
    },
    'POST /count': async req => {
      const { id, counts: sent } = await body(req), counts = cleanCounts(sent);
      if (!counts || (id !== undefined && !/^[\w-]{8,40}$/.test(id))) throw new HttpError(400, 'badmessage');
      // The app sends a message again, with the same random id, when it got no answer.
      if (id && counted.has(id)) return {};
      if (id) { counted.add(id); if (counted.size > COUNTED) counted.delete(counted.values().next().value); }
      totals.fromApp(counts);
      return {};
    },
    'GET /stats': async req => {
      if (!statsKey) throw new HttpError(503, 'nostats');
      if (!sameKey(tokenOf(req) || '', statsKey)) throw new HttpError(401, 'key');
      const asked = Number(new URL(req.url, 'http://x').searchParams.get('days'));
      const days = Number.isInteger(asked) && asked > 0 ? Math.min(asked, 366) : 30;
      const now = Date.now(), since = dayOf(now - (days - 1) * 864e5);
      const [byDay, items, levels] = await Promise.all([store.totals(since), store.items(since), store.levels()]);
      return { since, today: dayOf(now), days: byDay, items, levels, live: live() };
    }
  };

  return async function handle(req, res) {
    const origin = req.headers.origin, path = req.url.split('?')[0];
    const reply = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin' });
      res.end(JSON.stringify(data));
    };
    if (origin && allowed(origin)) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('access-control-allow-headers', 'authorization, content-type');
      res.setHeader('access-control-allow-methods', 'GET, POST, PATCH, DELETE');
      res.setHeader('access-control-max-age', '86400');
    }
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    const route = `${req.method} ${path}`;
    try {
      if (!Object.hasOwn(routes, route)) throw new HttpError(404, 'notfound');
      if (!allowed(origin)) throw new HttpError(403, 'origin');
      if (!store && route !== 'GET /info') throw new HttpError(503, 'noaccounts');
      limit(req, route === 'POST /count' ? 'count ' : '');
      reply(200, await routes[route](req));
    } catch (e) {
      if (!(e instanceof HttpError)) console.error('Account request failed:', e.message);
      reply(e.status || 500, { error: e.code && e.status ? e.code : 'server' });
    }
  };
}

module.exports = { createAccounts, cleanName };
