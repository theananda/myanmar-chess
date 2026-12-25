/* What the server keeps about players, and nothing more:
 *
 *   players   a random id, a one-way hash of the Google account id, the
 *             nickname the player chose, and XP
 *   sessions  a hash of each sign-in token, the player, and when it expires
 *
 * No email address, real name, photo, IP address or game history is stored.
 * Deleting a player deletes their sessions too.
 */
'use strict';
const crypto = require('node:crypto');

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
  CREATE INDEX IF NOT EXISTS sessions_player ON sessions (player_id);`;

class PostgresStore {
  constructor(url) {
    const { Pool } = require('pg');
    this.pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 5000 });
    this.pool.on('error', e => console.error('Database connection lost:', e.message));
  }
  async one(sql, args) { return (await this.pool.query(sql, args)).rows[0] || null; }
  async init() { await this.pool.query(SCHEMA); }

  // Finds the player for a Google account, or makes a new one.
  signIn(googleId) {
    return this.one(`INSERT INTO players (google_hash, name) VALUES ($1, $2)
      ON CONFLICT (google_hash) DO UPDATE SET google_hash = EXCLUDED.google_hash
      RETURNING id, name, xp`, [hash(googleId), starterName()]);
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
  async tidy() { await this.pool.query('DELETE FROM sessions WHERE expires_at <= now()'); }
  async close() { await this.pool.end(); }
}

// For local work and tests: forgets everything when the server stops.
class MemoryStore {
  constructor() { this.players = new Map(); this.sessions = new Map(); }
  copy(p) { return p ? { id: p.id, name: p.name, xp: p.xp } : null; }
  async init() {}
  async signIn(googleId) {
    const key = hash(googleId);
    let p = [...this.players.values()].find(x => x.key === key);
    if (!p) { p = { id: crypto.randomUUID(), key, name: starterName(), xp: 0 }; this.players.set(p.id, p); }
    return this.copy(p);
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
  async deletePlayer(id) {
    this.players.delete(id);
    for (const [k, s] of this.sessions) if (s.playerId === id) this.sessions.delete(k);
  }
  async tidy() { for (const [k, s] of this.sessions) if (s.expires <= Date.now()) this.sessions.delete(k); }
  async close() {}
}

const openStore = url => (url === 'memory' ? new MemoryStore() : new PostgresStore(url));

module.exports = { openStore, PostgresStore, MemoryStore };
