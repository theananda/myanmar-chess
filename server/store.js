/* What the server keeps about players, and nothing more:
 *
 *   players   a random id, a one-way hash of the Google account id, the
 *             nickname the player chose, and XP
 *   sessions  a hash of each sign-in token, the player, and when it expires
 *   progress  the lessons finished and puzzles solved by the player
 *   saved_games  the player's finished games: setup, moves, result,
 *             date, and the nickname of an online opponent
 *
 *   daily_totals  how often something happened on a day, such as games
 *             started (see totals.js). Not linked to players in any way.
 *
 * No email address, real name, photo or IP address is stored.
 * Deleting a player deletes everything of theirs in the other tables too.
 */
'use strict';
const crypto = require('node:crypto');
const { mergeLessons, mergePuzzles, GAMES_KEPT, OLD_APP } = require('./saved.js');

const SESSION_DAYS = 60;
const hash = s => crypto.createHash('sha256').update('sittuyin:' + s).digest('hex');
const newToken = () => crypto.randomBytes(32).toString('base64url');
const starterName = () => 'Player ' + crypto.randomInt(1000, 10000);

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS players (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    google_hash text NOT NULL UNIQUE,
    name text NOT NULL,
    xp integer NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash text PRIMARY KEY,
    player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_player ON sessions (player_id);
  CREATE TABLE IF NOT EXISTS progress (
    player_id uuid PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
    lessons jsonb NOT NULL,
    puzzles jsonb NOT NULL
  );
  ALTER TABLE progress ADD COLUMN IF NOT EXISTS games_rev integer NOT NULL DEFAULT 0;
  CREATE TABLE IF NOT EXISTS saved_games (
    player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    game_id text NOT NULL,
    played_at bigint NOT NULL,
    game jsonb NOT NULL,
    PRIMARY KEY (player_id, game_id)
  );
  CREATE TABLE IF NOT EXISTS daily_totals (
    day date NOT NULL,
    name text NOT NULL,
    count bigint NOT NULL,
    PRIMARY KEY (day, name)
  );`;

class PostgresStore {
  constructor(url) {
    const { Pool } = require('pg');
    this.pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 5000 });
    this.pool.on('error', e => console.error('Database connection lost:', e.message));
  }
  async one(sql, args) { return (await this.pool.query(sql, args)).rows[0] || null; }
  async init() { await this.pool.query(SCHEMA); }

  // Finds the player for a Google account, or makes a new one (created is true).
  signIn(googleId) {
    return this.one(`INSERT INTO players (google_hash, name) VALUES ($1, $2)
      ON CONFLICT (google_hash) DO UPDATE SET google_hash = EXCLUDED.google_hash
      RETURNING id, name, xp, xmax = 0 AS created`, [hash(googleId), starterName()]);
  }
  async startSession(playerId) {
    const token = newToken();
    await this.pool.query(`INSERT INTO sessions VALUES ($1, $2, now() + make_interval(days => $3))`, [hash(token), playerId, SESSION_DAYS]);
    return token;
  }
  playerFor(token) {
    return this.one(`SELECT p.id, p.name, p.xp FROM sessions s JOIN players p ON p.id = s.player_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`, [hash(token)]);
  }
  async endSession(token) { await this.pool.query('DELETE FROM sessions WHERE token_hash = $1', [hash(token)]); }
  rename(id, name) { return this.one('UPDATE players SET name = $2 WHERE id = $1 RETURNING id, name, xp', [id, name]); }
  addXp(id, n) { return this.one('UPDATE players SET xp = xp + $2 WHERE id = $1 RETURNING id, name, xp', [id, n]); }
  async deletePlayer(id) { await this.pool.query('DELETE FROM players WHERE id = $1', [id]); }
  // Merges what a device has into the account (see cleanSaved in saved.js), and
  // returns the account's state. rev goes up with every change to the games; ids lists
  // them all, but only when the device does not have the same ones. Null: no such player.
  async sync(id, d) {
    const db = await this.pool.connect();
    try {
      await db.query('BEGIN');
      // One device at a time, so that two of them cannot overwrite each other.
      const { rowCount } = await db.query('SELECT 1 FROM players WHERE id = $1 FOR UPDATE', [id]);
      if (!rowCount) { await db.query('ROLLBACK'); return null; }
      const old = (await db.query('SELECT lessons, puzzles, games_rev AS rev FROM progress WHERE player_id = $1', [id])).rows[0] || { lessons: [], puzzles: [], rev: 0 };
      const lessons = mergeLessons(old.lessons, d.lessons), puzzles = mergePuzzles(old.puzzles, d.puzzles);
      const rev = old.rev + (d.clear || d.removed.length || d.games.length ? 1 : 0);
      if (rev > old.rev || lessons.length > old.lessons.length || puzzles.length > old.puzzles.length) {
        await db.query(`INSERT INTO progress (player_id, lessons, puzzles, games_rev) VALUES ($1, $2, $3, $4) ON CONFLICT (player_id)
          DO UPDATE SET lessons = EXCLUDED.lessons, puzzles = EXCLUDED.puzzles, games_rev = EXCLUDED.games_rev`, [id, JSON.stringify(lessons), JSON.stringify(puzzles), rev]);
      }
      if (d.clear) await db.query('DELETE FROM saved_games WHERE player_id = $1', [id]);
      else if (d.removed.length) await db.query('DELETE FROM saved_games WHERE player_id = $1 AND game_id = ANY($2::text[])', [id, d.removed]);
      if (d.games.length) {
        await db.query(`INSERT INTO saved_games SELECT $1, g->>'id', (g->>'at')::bigint, g FROM jsonb_array_elements($2::jsonb) g
          ON CONFLICT (player_id, game_id) DO UPDATE SET played_at = EXCLUDED.played_at, game = EXCLUDED.game`, [id, JSON.stringify(d.games)]);
        await db.query(`DELETE FROM saved_games WHERE player_id = $1 AND game_id IN
          (SELECT game_id FROM saved_games WHERE player_id = $1 ORDER BY played_at DESC, game_id OFFSET $2)`, [id, GAMES_KEPT]);
      }
      const out = { lessons, puzzles, rev };
      if (d.have) { // the app up to v120
        const { rows } = await db.query(`SELECT game_id, CASE WHEN game_id = ANY($2::text[]) THEN NULL ELSE game END AS game
          FROM saved_games WHERE player_id = $1 ORDER BY played_at DESC, game_id LIMIT $3`, [id, d.have, OLD_APP]);
        out.ids = rows.map(r => r.game_id);
        out.games = rows.filter(r => r.game).map(r => r.game);
      } else {
        const { n } = (await db.query('SELECT count(*)::int AS n FROM saved_games WHERE player_id = $1', [id])).rows[0];
        if (d.rev !== old.rev || d.count !== n) {
          out.ids = (await db.query('SELECT game_id FROM saved_games WHERE player_id = $1 ORDER BY played_at DESC, game_id', [id])).rows.map(r => r.game_id);
        }
      }
      await db.query('COMMIT');
      return out;
    } catch (e) {
      await db.query('ROLLBACK').catch(() => { /* connection lost: the database undoes it */ });
      throw e;
    } finally { db.release(); }
  }
  async games(id, ids) {
    return (await this.pool.query('SELECT game FROM saved_games WHERE player_id = $1 AND game_id = ANY($2::text[])', [id, ids])).rows.map(r => r.game);
  }
  // counts: { name: how many to add }
  async count(day, counts) {
    const names = Object.keys(counts).sort(); // always in one order, so that writers cannot block each other
    await this.pool.query(`INSERT INTO daily_totals SELECT $1::date, * FROM unnest($2::text[], $3::bigint[])
      ON CONFLICT (day, name) DO UPDATE SET count = daily_totals.count + EXCLUDED.count`, [day, names, names.map(n => counts[n])]);
  }
  // { day: { name: count } } from the given day on, without the single lessons and puzzles.
  async totals(since) {
    const { rows } = await this.pool.query(`SELECT day::text, name, count::float8 AS count FROM daily_totals WHERE day >= $1::date AND name NOT LIKE 'item.%' ORDER BY day`, [since]);
    const days = {};
    for (const r of rows) (days[r.day] ||= {})[r.name] = r.count;
    return days;
  }
  // The single lessons and puzzles, added up from the given day on: { name: count }.
  async items(since) {
    const { rows } = await this.pool.query(`SELECT substr(name, 6) AS name, sum(count)::float8 AS n FROM daily_totals WHERE day >= $1::date AND name LIKE 'item.%' GROUP BY 1`, [since]);
    return Object.fromEntries(rows.map(r => [r.name, r.n]));
  }
  // How many players are on each level: { level: players }.
  async levels() {
    const { rows } = await this.pool.query('SELECT floor(sqrt(xp / 50.0))::int + 1 AS level, count(*)::int AS n FROM players GROUP BY 1 ORDER BY 1');
    return Object.fromEntries(rows.map(r => [r.level, r.n]));
  }
  async tidy() { await this.pool.query('DELETE FROM sessions WHERE expires_at <= now()'); }
  async close() { await this.pool.end(); }
}

// For local work and tests: forgets everything when the server stops.
class MemoryStore {
  constructor() { this.players = new Map(); this.sessions = new Map(); this.days = {}; }
  copy(p) { return p ? { id: p.id, name: p.name, xp: p.xp } : null; }
  async init() {}
  async signIn(googleId) {
    const key = hash(googleId);
    let p = [...this.players.values()].find(x => x.key === key);
    const created = !p;
    if (!p) { p = { id: crypto.randomUUID(), key, name: starterName(), xp: 0 }; this.players.set(p.id, p); }
    return { ...this.copy(p), created };
  }
  async startSession(playerId) {
    const token = newToken();
    this.sessions.set(hash(token), { playerId, expires: Date.now() + SESSION_DAYS * 864e5 });
    return token;
  }
  async playerFor(token) {
    const s = this.sessions.get(hash(token));
    return s && s.expires > Date.now() ? this.copy(this.players.get(s.playerId)) : null;
  }
  async endSession(token) { this.sessions.delete(hash(token)); }
  async rename(id, name) { const p = this.players.get(id); if (p) p.name = name; return this.copy(p); }
  async addXp(id, n) { const p = this.players.get(id); if (p) p.xp += n; return this.copy(p); }
  async sync(id, d) {
    const p = this.players.get(id);
    if (!p) return null;
    const s = p.saved ||= { lessons: [], puzzles: [], games: [], rev: 0 }, before = s.rev;
    s.lessons = mergeLessons(s.lessons, d.lessons);
    s.puzzles = mergePuzzles(s.puzzles, d.puzzles);
    if (d.clear || d.removed.length || d.games.length) s.rev++;
    const gone = new Set([...d.removed, ...d.games.map(g => g.id)]);
    s.games = [...(d.clear ? [] : s.games.filter(g => !gone.has(g.id))), ...d.games]
      .sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : 1)).slice(0, GAMES_KEPT);
    const out = { lessons: s.lessons, puzzles: s.puzzles, rev: s.rev };
    if (d.have) {
      const newest = s.games.slice(0, OLD_APP);
      out.ids = newest.map(g => g.id);
      out.games = newest.filter(g => !d.have.includes(g.id));
    } else if (d.rev !== before || d.count !== s.games.length) out.ids = s.games.map(g => g.id);
    return out;
  }
  async games(id, ids) {
    const p = this.players.get(id), want = new Set(ids);
    return p && p.saved ? p.saved.games.filter(g => want.has(g.id)) : [];
  }
  async deletePlayer(id) {
    this.players.delete(id);
    for (const [k, s] of this.sessions) if (s.playerId === id) this.sessions.delete(k);
  }
  async count(day, counts) {
    const d = this.days[day] ||= {};
    for (const name in counts) d[name] = (d[name] || 0) + counts[name];
  }
  async totals(since) {
    return Object.fromEntries(Object.entries(this.days).filter(([day]) => day >= since).sort()
      .map(([day, d]) => [day, Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith('item.')))]));
  }
  async items(since) {
    const sum = {};
    for (const day in this.days) if (day >= since) for (const [k, n] of Object.entries(this.days[day])) {
      if (k.startsWith('item.')) sum[k.slice(5)] = (sum[k.slice(5)] || 0) + n;
    }
    return sum;
  }
  async levels() {
    const n = {};
    for (const p of this.players.values()) { const l = Math.floor(Math.sqrt(p.xp / 50)) + 1; n[l] = (n[l] || 0) + 1; }
    return n;
  }
  async tidy() { for (const [k, s] of this.sessions) if (s.expires <= Date.now()) this.sessions.delete(k); }
  async close() {}
}

const openStore = url => (url === 'memory' ? new MemoryStore() : new PostgresStore(url));

module.exports = { openStore, PostgresStore, MemoryStore };
