// Arena: 1v1 math races (Balloon Race, Dragon Dash) with friend codes, random matchmaking,
// skill-matched bots and trophies. Clients poll GET /api/arena/:id about once a second.
// (Swap polling for WebSockets or Supabase Realtime when traffic grows.)
import { Router } from 'express';
import { db, one, all, run, now, tx } from './db.js';
import { requireChild } from './auth.js';

const GAMES = ['balloon', 'dragon'];
const TARGET = 12;              // correct answers to win
const COUNTDOWN_MS = 3000;
const BOT_AFTER_MS = 6000;      // random queue waits this long for a real opponent, then a bot joins
const MAX_MATCH_MS = 4 * 60 * 1000;
const WIN = 25, LOSS = 10;

// Columns added after v1: migrate in place.
if (!all('PRAGMA table_info(children)').some((c) => c.name === 'trophies')) db.exec('ALTER TABLE children ADD COLUMN trophies INTEGER NOT NULL DEFAULT 0');
db.exec(`
CREATE TABLE IF NOT EXISTS matches (
  id INTEGER PRIMARY KEY, code TEXT, mode TEXT NOT NULL, game TEXT NOT NULL, seed INTEGER NOT NULL,
  target INTEGER NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, started_at INTEGER, ended_at INTEGER,
  p1 INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE, p2 INTEGER REFERENCES children(id) ON DELETE CASCADE,
  p2_is_bot INTEGER NOT NULL DEFAULT 0, bot_ms INTEGER, p1_score INTEGER NOT NULL DEFAULT 0, p2_score INTEGER NOT NULL DEFAULT 0,
  p1_done_at INTEGER, p2_done_at INTEGER, winner INTEGER, p1_delta INTEGER, p2_delta INTEGER
);
CREATE INDEX IF NOT EXISTS idx_matches_queue ON matches(mode, game, status, created_at);
CREATE INDEX IF NOT EXISTS idx_matches_code ON matches(code);
`);

export const tier = (t) => (t >= 600 ? { name: 'Diamond', emoji: '💎', next: null } : t >= 300 ? { name: 'Gold', emoji: '🥇', next: 600 }
  : t >= 100 ? { name: 'Silver', emoji: '🥈', next: 300 } : { name: 'Bronze', emoji: '🥉', next: 100 });

const fail = (status, message) => Object.assign(new Error(message), { status, expose: true });
const wrap = (fn) => (req, res) => {
  try { res.json(fn(req)); } catch (e) { if (!e.expose) console.error(e); res.status(e.status || 500).json({ error: e.expose ? e.message : 'Server error' }); }
};
const code6 = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

function start(id, p2, isBot, botMs) {
  run('UPDATE matches SET p2 = ?, p2_is_bot = ?, bot_ms = ?, status = ?, started_at = ? WHERE id = ?',
    p2, isBot ? 1 : 0, botMs ?? null, 'live', now() + COUNTDOWN_MS, id);
}

function addBot(m) {
  const me = one('SELECT trophies FROM children WHERE id = ?', m.p1);
  const bot = one('SELECT id FROM children WHERE is_bot = 1 ORDER BY RANDOM() LIMIT 1');
  if (!bot) throw fail(500, 'No bots available');
  // Bot speed per answer: 2.3s (wins fast) to 5.8s (loses), nudged faster as the child climbs trophies.
  const base = 4200 - Math.min(900, me.trophies * 1.2);
  start(m.id, bot.id, true, Math.round(base + (Math.random() - 0.5) * 3000));
}

// Bot progress is derived from time, so it's consistent for every poll.
function botScore(m, t = now()) {
  if (!m.p2_is_bot || !m.started_at || t < m.started_at) return m.p2_score;
  // Small "thinking" wobble so bots don't move like clockwork.
  const steps = Math.floor((t - m.started_at) / m.bot_ms + Math.sin((t - m.started_at) / 1700) * 0.35);
  return Math.max(0, Math.min(m.target, steps));
}

function finalize(m) {
  const t = now();
  const p2Score = botScore(m, t);
  const p2Done = m.p2_is_bot ? (p2Score >= m.target ? m.started_at + m.target * m.bot_ms : null) : m.p2_done_at;
  const p1Done = m.p1_done_at;
  let winner = null;
  if (p1Done && (!p2Done || p1Done <= p2Done)) winner = m.p1;
  else if (p2Done) winner = m.p2;
  else if (t - m.started_at > MAX_MATCH_MS) winner = m.p1_score === p2Score ? null : m.p1_score > p2Score ? m.p1 : m.p2;
  else return m; // still racing
  const delta = (pid) => (winner == null ? 0 : pid === winner ? WIN : -LOSS);
  tx(() => {
    run('UPDATE matches SET status = ?, ended_at = ?, winner = ?, p2_score = ?, p1_delta = ?, p2_delta = ? WHERE id = ?',
      'done', t, winner, p2Score, delta(m.p1), delta(m.p2), m.id);
    for (const pid of [m.p1, m.p2]) run('UPDATE children SET trophies = MAX(0, trophies + ?) WHERE id = ?', delta(pid), pid);
  });
  return one('SELECT * FROM matches WHERE id = ?', m.id);
}

function view(m, cid) {
  if (m.status === 'waiting' && m.mode === 'random' && now() - m.created_at > BOT_AFTER_MS) { addBot(m); m = one('SELECT * FROM matches WHERE id = ?', m.id); }
  if (m.status === 'live') m = finalize(m);
  const mine = m.p1 === cid ? 'p1' : 'p2', theirs = mine === 'p1' ? 'p2' : 'p1';
  const person = (id) => id && one('SELECT nickname, avatar, trophies FROM children WHERE id = ?', id);
  const opp = person(m[theirs]);
  const myScore = m[`${mine}_score`], oppScore = theirs === 'p2' && m.p2_is_bot && m.status === 'live' ? botScore(m) : m[`${theirs}_score`];
  const me = person(cid);
  return {
    id: m.id, code: m.code, mode: m.mode, game: m.game, seed: m.seed, target: m.target, now: now(),
    status: m.status === 'live' && now() < m.started_at ? 'countdown' : m.status, startsAt: m.started_at,
    me: { ...me, score: myScore, tier: tier(me.trophies) },
    opponent: opp ? { ...opp, score: oppScore, isBot: theirs === 'p2' && !!m.p2_is_bot } : null,
    result: m.status === 'done' ? (m.winner == null ? 'draw' : m.winner === cid ? 'win' : 'lose') : null,
    trophyDelta: m.status === 'done' ? m[`${mine}_delta`] : null,
  };
}

function load(req) {
  const m = one('SELECT * FROM matches WHERE id = ?', Number(req.params.id));
  if (!m || (m.p1 !== req.auth.cid && m.p2 !== req.auth.cid)) throw fail(404, 'Match not found');
  return m;
}
const gameOf = (b) => (GAMES.includes(b?.game) ? b.game : 'balloon');
const create = (cid, mode, game, code = null) => Number(run(
  'INSERT INTO matches (code, mode, game, seed, target, status, created_at, p1) VALUES (?,?,?,?,?,?,?,?)',
  code, mode, game, Math.floor(Math.random() * 1e9), TARGET, 'waiting', now(), cid).lastInsertRowid);

export const arena = Router();
arena.use(requireChild);

// Random matchmaking: join someone already waiting, or wait (a bot fills in after a few seconds).
arena.post('/random', wrap((req) => {
  const game = gameOf(req.body), cid = req.auth.cid;
  const waiting = one(`SELECT * FROM matches WHERE mode = 'random' AND game = ? AND status = 'waiting' AND p1 != ? AND created_at > ?
    ORDER BY created_at LIMIT 1`, game, cid, now() - BOT_AFTER_MS);
  if (waiting) { start(waiting.id, cid, false); return view(one('SELECT * FROM matches WHERE id = ?', waiting.id), cid); }
  return view(one('SELECT * FROM matches WHERE id = ?', create(cid, 'random', game)), cid);
}));

// Play with a friend: share the 6-letter code.
arena.post('/friend', wrap((req) => view(one('SELECT * FROM matches WHERE id = ?', create(req.auth.cid, 'friend', gameOf(req.body), code6())), req.auth.cid)));

arena.post('/join', wrap((req) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  const m = one("SELECT * FROM matches WHERE code = ? AND status = 'waiting' AND created_at > ?", code, now() - 30 * 60 * 1000);
  if (!m) throw fail(404, 'No game with that code. Check the letters with your friend.');
  if (m.p1 === req.auth.cid) throw fail(400, "That's your own code. Share it with a friend!");
  start(m.id, req.auth.cid, false);
  return view(one('SELECT * FROM matches WHERE id = ?', m.id), req.auth.cid);
}));

arena.post('/:id/bot', wrap((req) => {
  const m = load(req);
  if (m.status !== 'waiting' || m.p1 !== req.auth.cid) throw fail(400, 'Match already started');
  addBot(m);
  return view(one('SELECT * FROM matches WHERE id = ?', m.id), req.auth.cid);
}));


// Report your correct-answer count. Monotonic, capped, and rate-limited by elapsed time.
arena.post('/:id/progress', wrap((req) => {
  const m = load(req), side = m.p1 === req.auth.cid ? 'p1' : 'p2';
  if (m.status !== 'live' || now() < m.started_at) return view(m, req.auth.cid);
  const maxByTime = Math.floor((now() - m.started_at) / 700) + 1; // no human answers faster than ~0.7s each
  const score = Math.min(m.target, maxByTime, Math.max(m[`${side}_score`], Math.floor(Number(req.body.score) || 0)));
  run(`UPDATE matches SET ${side}_score = ?, ${side}_done_at = COALESCE(${side}_done_at, ?) WHERE id = ?`,
    score, score >= m.target ? now() : null, m.id);
  return view(one('SELECT * FROM matches WHERE id = ?', m.id), req.auth.cid);
}));

arena.post('/:id/leave', wrap((req) => {
  const m = load(req);
  if (m.status === 'waiting') run("UPDATE matches SET status = 'cancelled' WHERE id = ?", m.id);
  return { ok: true };
}));

arena.get('/me', wrap((req) => {
  const c = one('SELECT trophies FROM children WHERE id = ?', req.auth.cid);
  const rows = all(`SELECT * FROM matches WHERE (p1 = ? OR p2 = ?) AND status = 'done' ORDER BY ended_at DESC LIMIT 50`, req.auth.cid, req.auth.cid);
  const won = rows.filter((m) => m.winner === req.auth.cid).length;
  return {
    trophies: c.trophies, tier: tier(c.trophies), wins: won, losses: rows.filter((m) => m.winner && m.winner !== req.auth.cid).length,
    recent: rows.slice(0, 8).map((m) => {
      const oppId = m.p1 === req.auth.cid ? m.p2 : m.p1, opp = one('SELECT nickname, avatar FROM children WHERE id = ?', oppId);
      return { id: m.id, game: m.game, opponent: opp?.nickname, avatar: opp?.avatar, result: m.winner == null ? 'draw' : m.winner === req.auth.cid ? 'win' : 'lose',
        delta: m.p1 === req.auth.cid ? m.p1_delta : m.p2_delta, at: m.ended_at };
    }),
  };
}));

arena.get('/leaderboard', wrap((req) => all('SELECT id, nickname, avatar, region, trophies FROM children ORDER BY trophies DESC, id LIMIT 30')
  .map((r, i) => ({ rank: i + 1, ...r, tier: tier(r.trophies), isMe: r.id === req.auth.cid }))));

// Keep last so /me and /leaderboard match first.
arena.get('/:id', wrap((req) => view(load(req), req.auth.cid)));
