// SQLite via Node's built-in driver (Node >= 22.5). WAL mode handles thousands of users on one box.
// Swap for Postgres in production: the SQL here is deliberately portable.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const file = process.env.DB_FILE || new URL('../data/brightquest.db', import.meta.url).pathname;
if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });

export const db = new DatabaseSync(file);
db.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;`);

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL,
  name TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'parent', -- parent | creator | admin | teacher
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS children (
  id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL, avatar TEXT NOT NULL DEFAULT '🦊', age INTEGER NOT NULL,
  region TEXT NOT NULL DEFAULT 'Global', daily_limit_min INTEGER NOT NULL DEFAULT 30,
  xp INTEGER NOT NULL DEFAULT 0, is_bot INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS games (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, subject TEXT NOT NULL,
  description TEXT NOT NULL, emoji TEXT NOT NULL, min_age INTEGER NOT NULL, max_age INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'builtin', -- builtin | quiz
  content TEXT, creator_id INTEGER REFERENCES users(id), status TEXT NOT NULL DEFAULT 'approved',
  plays INTEGER NOT NULL DEFAULT 0, rating_sum INTEGER NOT NULL DEFAULT 0, rating_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY, child_id INTEGER REFERENCES children(id) ON DELETE CASCADE,
  game_id INTEGER REFERENCES games(id), subject TEXT NOT NULL,
  started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL, duration_s INTEGER NOT NULL, focused_s INTEGER NOT NULL,
  questions INTEGER NOT NULL, correct INTEGER NOT NULL, median_ms INTEGER NOT NULL,
  first_half_ms INTEGER NOT NULL, second_half_ms INTEGER NOT NULL, focus_breaks INTEGER NOT NULL,
  score INTEGER NOT NULL, level INTEGER NOT NULL, competition_id INTEGER
);
CREATE INDEX IF NOT EXISTS idx_sessions_child ON sessions(child_id, started_at);
CREATE TABLE IF NOT EXISTS skills (
  child_id INTEGER REFERENCES children(id) ON DELETE CASCADE, skill TEXT NOT NULL,
  rating REAL NOT NULL DEFAULT 1000, attempts INTEGER NOT NULL DEFAULT 0, correct INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL, PRIMARY KEY (child_id, skill)
);
CREATE TABLE IF NOT EXISTS competitions (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, subject TEXT NOT NULL, game_slug TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'Global', min_age INTEGER NOT NULL, max_age INTEGER NOT NULL,
  starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL, prize TEXT
);
CREATE TABLE IF NOT EXISTS competition_entries (
  competition_id INTEGER REFERENCES competitions(id) ON DELETE CASCADE,
  child_id INTEGER REFERENCES children(id) ON DELETE CASCADE,
  best_score INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL,
  PRIMARY KEY (competition_id, child_id)
);
CREATE TABLE IF NOT EXISTS ratings (
  game_id INTEGER REFERENCES games(id) ON DELETE CASCADE, child_id INTEGER REFERENCES children(id) ON DELETE CASCADE,
  stars INTEGER NOT NULL, PRIMARY KEY (game_id, child_id)
);
`);

export const now = () => Date.now();
export const one = (sql, ...p) => db.prepare(sql).get(...p);
export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);
export function tx(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
