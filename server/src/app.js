import express from 'express';
import cors from 'cors';
import { one, all, run, now, tx } from './db.js';
import { hashPassword, verifyPassword, sign, authMiddleware, requireAdult, requireChild } from './auth.js';
import { arena } from './arena.js';
import { updateRating, ratingToLevel, mastery, xpForSession, levelFromXp, attentionMetrics } from './learning.js';

const DAY = 86400000;
const SUBJECTS = ['math', 'reading', 'science', 'memory'];

export const app = express();
app.use(cors());
app.use(express.json({ limit: '200kb' }));
app.use((_req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' }); next(); });

// Tiny fixed-window rate limiter (per IP). Use Redis or the gateway in production.
const hits = new Map();
app.use((req, res, next) => {
  const key = req.ip, w = Math.floor(Date.now() / 60000);
  const h = hits.get(key);
  if (!h || h.w !== w) hits.set(key, { w, n: 1 });
  else if (++h.n > 300) return res.status(429).json({ error: 'Too many requests' });
  next();
});
app.use(authMiddleware);

const wrap = (fn) => (req, res) => {
  try { const out = fn(req, res); if (out !== undefined) res.json(out); }
  catch (e) { if (!e.expose) console.error(e); res.status(e.status || 500).json({ error: e.expose ? e.message : 'Server error' }); }
};
const fail = (status, message) => Object.assign(new Error(message), { status, expose: true });
const str = (v, max = 60) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null);

function ownChild(req, childId) {
  const c = one('SELECT * FROM children WHERE id = ?', Number(childId));
  if (!c || (req.auth.uid && c.parent_id !== req.auth.uid) || (req.auth.cid && c.id !== req.auth.cid)) throw fail(404, 'Child not found');
  return c;
}
const publicChild = (c) => ({ id: c.id, nickname: c.nickname, avatar: c.avatar, age: c.age, region: c.region,
  dailyLimitMin: c.daily_limit_min, xp: c.xp, level: levelFromXp(c.xp) });

app.get('/api/health', wrap(() => ({ ok: true, time: now() })));

// ---------- Auth ----------
app.post('/api/auth/signup', wrap((req) => {
  const email = str(req.body.email, 120)?.toLowerCase(), name = str(req.body.name), pw = req.body.password;
  if (!email || !email.includes('@') || !name || typeof pw !== 'string' || pw.length < 8) throw fail(400, 'Name, valid email and 8+ character password required');
  if (one('SELECT id FROM users WHERE email = ?', email)) throw fail(409, 'Email already registered');
  const role = req.body.role === 'creator' ? 'creator' : 'parent';
  const r = run('INSERT INTO users (email, pass_hash, name, role, created_at) VALUES (?,?,?,?,?)', email, hashPassword(pw), name, role, now());
  const id = Number(r.lastInsertRowid);
  return { token: sign({ uid: id }), user: { id, email, name, role } };
}));

app.post('/api/auth/login', wrap((req) => {
  const u = one('SELECT * FROM users WHERE email = ?', String(req.body.email || '').toLowerCase());
  if (!u || !verifyPassword(String(req.body.password || ''), u.pass_hash)) throw fail(401, 'Wrong email or password');
  return { token: sign({ uid: u.id }), user: { id: u.id, email: u.email, name: u.name, role: u.role } };
}));

app.get('/api/me', requireAdult, wrap((req) => {
  const u = one('SELECT id, email, name, role FROM users WHERE id = ?', req.auth.uid);
  return { user: u, children: all('SELECT * FROM children WHERE parent_id = ?', u.id).map(publicChild) };
}));

// ---------- Children ----------
app.post('/api/children', requireAdult, wrap((req) => {
  const nickname = str(req.body.nickname, 20), age = Number(req.body.age);
  if (!nickname || !(age >= 3 && age <= 18)) throw fail(400, 'Nickname and age 3–18 required');
  const r = run('INSERT INTO children (parent_id, nickname, avatar, age, region, daily_limit_min, created_at) VALUES (?,?,?,?,?,?,?)',
    req.auth.uid, nickname, str(req.body.avatar, 8) || '🦊', age, str(req.body.region, 40) || 'Global',
    Math.min(240, Math.max(5, Number(req.body.dailyLimitMin) || 30)), now());
  return publicChild(one('SELECT * FROM children WHERE id = ?', Number(r.lastInsertRowid)));
}));

app.patch('/api/children/:id', requireAdult, wrap((req) => {
  const c = ownChild(req, req.params.id);
  const limit = req.body.dailyLimitMin != null ? Math.min(240, Math.max(5, Number(req.body.dailyLimitMin))) : c.daily_limit_min;
  run('UPDATE children SET daily_limit_min = ?, region = ?, avatar = ? WHERE id = ?', limit,
    str(req.body.region, 40) || c.region, str(req.body.avatar, 8) || c.avatar, c.id);
  return publicChild(one('SELECT * FROM children WHERE id = ?', c.id));
}));

// Parent hands the device to a child: issue a child-scoped token (12h).
app.post('/api/children/:id/session-token', requireAdult, wrap((req) => {
  const c = ownChild(req, req.params.id);
  return { token: sign({ cid: c.id, pid: c.parent_id }, 60 * 60 * 12), child: publicChild(c) };
}));

function todayMinutes(childId) {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  return Math.round((one('SELECT COALESCE(SUM(duration_s),0) s FROM sessions WHERE child_id = ? AND started_at >= ?', childId, start.getTime()).s) / 60);
}
function streak(childId) {
  const days = new Set(all('SELECT started_at FROM sessions WHERE child_id = ? AND started_at > ?', childId, now() - 60 * DAY)
    .map((r) => new Date(r.started_at).toDateString()));
  let n = 0; const d = new Date();
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1); // today not played yet doesn't break the streak
  while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// Kid home screen
app.get('/api/kid/home', requireChild, wrap((req) => {
  const c = ownChild(req, req.auth.cid);
  const used = todayMinutes(c.id);
  const skills = all('SELECT skill, rating, attempts FROM skills WHERE child_id = ?', c.id)
    .map((s) => ({ skill: s.skill, level: ratingToLevel(s.rating), mastery: mastery(s.rating, s.attempts) }));
  const xpLevel = levelFromXp(c.xp);
  return { child: publicChild(c), minutesToday: used, minutesLeft: Math.max(0, c.daily_limit_min - used), streak: streak(c.id),
    nextLevelXp: 50 * xpLevel * xpLevel, skills };
}));

// ---------- Games ----------
const gameOut = (g) => ({ id: g.id, slug: g.slug, title: g.title, subject: g.subject, description: g.description, emoji: g.emoji,
  minAge: g.min_age, maxAge: g.max_age, kind: g.kind, plays: g.plays, status: g.status,
  rating: g.rating_count ? +(g.rating_sum / g.rating_count).toFixed(1) : null,
  content: g.kind === 'quiz' && g.content ? JSON.parse(g.content) : undefined });

// Popularity: plays + rating weight, decayed by age so new hits can rise (HN-style gravity).
const popularity = (g) => (g.plays + 15 * g.rating_sum) / Math.pow((now() - g.created_at) / DAY + 2, 0.6);

app.get('/api/games', wrap((req) => {
  const age = Number(req.query.age) || null, subject = req.query.subject;
  let games = all("SELECT * FROM games WHERE status = 'approved'");
  if (age) games = games.filter((g) => age >= g.min_age - 1 && age <= g.max_age + 1);
  if (subject) games = games.filter((g) => g.subject === subject);
  return games.sort((a, b) => popularity(b) - popularity(a)).map(gameOut);
}));

app.get('/api/games/:slug', wrap((req) => {
  const g = one('SELECT * FROM games WHERE slug = ?', req.params.slug);
  if (!g || (g.status !== 'approved' && g.creator_id !== req.auth?.uid)) throw fail(404, 'Game not found');
  return gameOut(g);
}));

// Creators submit quiz games: { title, subject, emoji, description, minAge, maxAge, questions: [{ q, options[], answer, level }] }
app.post('/api/games', requireAdult, wrap((req) => {
  const b = req.body, title = str(b.title, 40), qs = Array.isArray(b.questions) ? b.questions : [];
  if (!title || !SUBJECTS.includes(b.subject) || qs.length < 3 || qs.length > 100) throw fail(400, 'Title, subject and 3–100 questions required');
  const questions = qs.map((q) => {
    const opts = Array.isArray(q.options) ? q.options.map(String).slice(0, 4) : [];
    if (!str(q.q, 200) || opts.length < 2 || !opts.includes(String(q.answer))) throw fail(400, 'Each question needs text, 2–4 options and an answer from the options');
    return { q: q.q.trim(), options: opts, answer: String(q.answer), level: Math.min(10, Math.max(1, Number(q.level) || 3)) };
  });
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now().toString(36);
  const user = one('SELECT role FROM users WHERE id = ?', req.auth.uid);
  run(`INSERT INTO games (slug, title, subject, description, emoji, min_age, max_age, kind, content, creator_id, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, slug, title, b.subject, str(b.description, 160) || 'A community quiz', str(b.emoji, 8) || '🧩',
    Number(b.minAge) || 6, Number(b.maxAge) || 15, 'quiz', JSON.stringify({ questions }), req.auth.uid,
    user.role === 'admin' ? 'approved' : 'pending', now());
  return gameOut(one('SELECT * FROM games WHERE slug = ?', slug));
}));

app.post('/api/games/:id/moderate', requireAdult, wrap((req) => {
  if (one('SELECT role FROM users WHERE id = ?', req.auth.uid)?.role !== 'admin') throw fail(403, 'Admins only');
  const status = req.body.approve ? 'approved' : 'rejected';
  run('UPDATE games SET status = ? WHERE id = ?', status, Number(req.params.id));
  return { id: Number(req.params.id), status };
}));

app.get('/api/moderation/queue', requireAdult, wrap((req) => {
  if (one('SELECT role FROM users WHERE id = ?', req.auth.uid)?.role !== 'admin') throw fail(403, 'Admins only');
  return all("SELECT * FROM games WHERE status = 'pending'").map(gameOut);
}));

app.post('/api/games/:id/rate', requireChild, wrap((req) => {
  const stars = Math.min(5, Math.max(1, Math.round(Number(req.body.stars) || 0)));
  const gid = Number(req.params.id);
  tx(() => {
    const prev = one('SELECT stars FROM ratings WHERE game_id = ? AND child_id = ?', gid, req.auth.cid);
    if (prev) run('UPDATE games SET rating_sum = rating_sum - ? + ? WHERE id = ?', prev.stars, stars, gid);
    else run('UPDATE games SET rating_sum = rating_sum + ?, rating_count = rating_count + 1 WHERE id = ?', stars, gid);
    run('INSERT OR REPLACE INTO ratings (game_id, child_id, stars) VALUES (?,?,?)', gid, req.auth.cid, stars);
  });
  return gameOut(one('SELECT * FROM games WHERE id = ?', gid));
}));

// ---------- Adaptive ----------
app.get('/api/adaptive/:skill', requireChild, wrap((req) => {
  const s = one('SELECT rating, attempts FROM skills WHERE child_id = ? AND skill = ?', req.auth.cid, req.params.skill);
  const c = ownChild(req, req.auth.cid);
  // New skill: seed from age so a 12-year-old doesn't start at counting.
  const rating = s?.rating ?? 820 + Math.max(0, c.age - 4) * 45;
  return { skill: req.params.skill, rating: Math.round(rating), level: ratingToLevel(rating), mastery: mastery(rating, s?.attempts || 0) };
}));

// ---------- Sessions (the core telemetry write) ----------
// body: { gameSlug, startedAt, endedAt, score, appBackgrounded, competitionId?, answers: [{ skill, level, correct, ms }] }
app.post('/api/sessions', requireChild, wrap((req) => {
  const c = ownChild(req, req.auth.cid), b = req.body;
  const g = one('SELECT * FROM games WHERE slug = ?', String(b.gameSlug));
  if (!g) throw fail(400, 'Unknown game');
  const answers = (Array.isArray(b.answers) ? b.answers : []).slice(0, 500)
    .map((a) => ({ skill: String(a.skill || g.subject).slice(0, 40), level: Math.min(10, Math.max(1, Number(a.level) || 1)), correct: !!a.correct, ms: Math.min(600000, Math.max(0, Number(a.ms) || 0)) }));
  const endedAt = Math.min(Number(b.endedAt) || now(), now());
  const startedAt = Math.max(Number(b.startedAt) || endedAt, endedAt - 2 * 3600 * 1000);
  const duration = Math.round((endedAt - startedAt) / 1000);
  const m = attentionMetrics(answers, duration);
  const correct = answers.filter((a) => a.correct).length;
  const level = answers.length ? Math.round(answers.reduce((t, a) => t + a.level, 0) / answers.length) : 1;
  const score = Math.max(0, Math.min(100000, Math.round(Number(b.score) || correct * 10)));
  const xp = xpForSession(correct, answers.length, level);
  let comp = null;
  if (b.competitionId) {
    comp = one('SELECT * FROM competitions WHERE id = ? AND starts_at <= ? AND ends_at >= ?', Number(b.competitionId), now(), now());
    if (!comp) throw fail(400, 'Competition is not running');
  }

  const skillsOut = tx(() => {
    run(`INSERT INTO sessions (child_id, game_id, subject, started_at, ended_at, duration_s, focused_s, questions, correct, median_ms,
         first_half_ms, second_half_ms, focus_breaks, score, level, competition_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      c.id, g.id, g.subject, startedAt, endedAt, duration, m.focused_s, answers.length, correct, m.median_ms, m.first_half_ms,
      m.second_half_ms, m.idle_breaks + Math.min(20, Number(b.appBackgrounded) || 0), score, level, comp?.id ?? null);
    run('UPDATE games SET plays = plays + 1 WHERE id = ?', g.id);
    run('UPDATE children SET xp = xp + ? WHERE id = ?', xp, c.id);
    if (comp) run(`INSERT INTO competition_entries (competition_id, child_id, best_score, updated_at) VALUES (?,?,?,?)
       ON CONFLICT(competition_id, child_id) DO UPDATE SET best_score = MAX(best_score, excluded.best_score), attempts = attempts + 1, updated_at = excluded.updated_at`,
      comp.id, c.id, score, now());
    const bySkill = Object.groupBy(answers, (a) => a.skill);
    return Object.entries(bySkill).map(([skill, list]) => {
      const s = one('SELECT * FROM skills WHERE child_id = ? AND skill = ?', c.id, skill);
      const r = updateRating(s?.rating ?? 820 + Math.max(0, c.age - 4) * 45, list);
      const att = (s?.attempts || 0) + list.length, cor = (s?.correct || 0) + list.filter((a) => a.correct).length;
      run(`INSERT INTO skills (child_id, skill, rating, attempts, correct, updated_at) VALUES (?,?,?,?,?,?)
           ON CONFLICT(child_id, skill) DO UPDATE SET rating = excluded.rating, attempts = excluded.attempts, correct = excluded.correct, updated_at = excluded.updated_at`,
        c.id, skill, r, att, cor, now());
      return { skill, level: ratingToLevel(r), mastery: mastery(r, att), delta: Math.round(r - (s?.rating ?? r)) };
    });
  });
  const fresh = one('SELECT xp FROM children WHERE id = ?', c.id);
  return { xpEarned: xp, xp: fresh.xp, level: levelFromXp(fresh.xp), skills: skillsOut, minutesLeft: Math.max(0, c.daily_limit_min - todayMinutes(c.id)) };
}));

// ---------- Parent report ----------
app.get('/api/children/:id/report', requireAdult, wrap((req) => {
  const c = ownChild(req, req.params.id);
  const days = Math.min(30, Math.max(1, Number(req.query.days) || 7));
  const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - (days - 1));
  const rows = all(`SELECT s.*, g.title, g.emoji FROM sessions s JOIN games g ON g.id = s.game_id
                    WHERE child_id = ? AND started_at >= ? ORDER BY started_at DESC`, c.id, since.getTime());
  const prevRows = all('SELECT duration_s, questions, correct FROM sessions WHERE child_id = ? AND started_at >= ? AND started_at < ?',
    c.id, since.getTime() - days * DAY, since.getTime());

  const daily = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since); d.setDate(d.getDate() + i);
    const key = d.toDateString();
    const list = rows.filter((r) => new Date(r.started_at).toDateString() === key);
    daily.push({ date: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en', { weekday: 'short' }),
      minutes: Math.round(list.reduce((t, r) => t + r.duration_s, 0) / 60), sessions: list.length });
  }
  const sum = (xs, f) => xs.reduce((t, x) => t + f(x), 0);
  const totalMin = Math.round(sum(rows, (r) => r.duration_s) / 60);
  const q = sum(rows, (r) => r.questions), cor = sum(rows, (r) => r.correct);
  const bySubject = SUBJECTS.map((s) => {
    const l = rows.filter((r) => r.subject === s), qq = sum(l, (r) => r.questions);
    return { subject: s, minutes: Math.round(sum(l, (r) => r.duration_s) / 60), accuracy: qq ? Math.round((100 * sum(l, (r) => r.correct)) / qq) : null };
  });
  const focusedAvg = rows.length ? Math.round(sum(rows, (r) => r.focused_s) / rows.length / 60 * 10) / 10 : 0;
  const fatigue = rows.filter((r) => r.first_half_ms && r.second_half_ms);
  const slowdown = fatigue.length ? Math.round((100 * sum(fatigue, (r) => r.second_half_ms - r.first_half_ms)) / Math.max(1, sum(fatigue, (r) => r.first_half_ms))) : 0;
  const skills = all('SELECT * FROM skills WHERE child_id = ? ORDER BY skill', c.id).map((s) => ({
    skill: s.skill, level: ratingToLevel(s.rating), rating: Math.round(s.rating), mastery: mastery(s.rating, s.attempts),
    accuracy: s.attempts ? Math.round((100 * s.correct) / s.attempts) : null, attempts: s.attempts }));
  const accuracy = q ? Math.round((100 * cor) / q) : null;
  const prevMin = Math.round(sum(prevRows, (r) => r.duration_s) / 60);
  const prevQ = sum(prevRows, (r) => r.questions);
  const prevAcc = prevQ ? Math.round((100 * sum(prevRows, (r) => r.correct)) / prevQ) : null;
  const ageSpan = Math.min(20, c.age * 2); // rough guide: ~2 min of sustained attention per year of age

  // Plain-language insights for parents
  const insights = [];
  const top = [...bySubject].sort((a, b) => b.minutes - a.minutes)[0];
  if (top?.minutes) insights.push(`${c.nickname} spent most time on ${top.subject} (${top.minutes} min).`);
  const strong = skills.filter((s) => s.attempts >= 5).sort((a, b) => b.rating - a.rating)[0];
  const weak = skills.filter((s) => s.attempts >= 5).sort((a, b) => a.rating - b.rating)[0];
  if (strong) insights.push(`Strongest skill: ${prettySkill(strong.skill)} (${strong.mastery}).`);
  if (weak && weak !== strong) insights.push(`Could use practice: ${prettySkill(weak.skill)}. Try a 10-minute session together.`);
  if (focusedAvg) insights.push(focusedAvg >= ageSpan * 0.7
    ? `Focus is healthy: about ${focusedAvg} min per session (typical for age ${c.age}: ~${ageSpan} min).`
    : `Sessions average ${focusedAvg} min of focus. Short, frequent sessions work well at age ${c.age}.`);
  if (slowdown > 25) insights.push(`Answers slow down ~${slowdown}% late in sessions. A break around the 10-minute mark may help.`);
  if (accuracy != null && prevAcc != null && accuracy - prevAcc >= 3) insights.push(`Accuracy is up ${accuracy - prevAcc} points vs the previous ${days} days. 🎉`);
  if (!rows.length) insights.push(`No activity in the last ${days} days yet.`);

  return {
    child: publicChild(c), days, streak: streak(c.id), minutesToday: todayMinutes(c.id),
    totals: { minutes: totalMin, sessions: rows.length, questions: q, accuracy, prevMinutes: prevMin, prevAccuracy: prevAcc,
      activeDays: daily.filter((d) => d.minutes > 0).length },
    attention: { avgFocusedMin: focusedAvg, typicalForAgeMin: ageSpan, focusBreaks: sum(rows, (r) => r.focus_breaks),
      lateSessionSlowdownPct: slowdown, avgSessionMin: rows.length ? Math.round(totalMin / rows.length * 10) / 10 : 0 },
    daily, bySubject, skills, insights,
    recent: rows.slice(0, 15).map((r) => ({ id: r.id, game: r.title, emoji: r.emoji, subject: r.subject, at: r.started_at,
      minutes: Math.round(r.duration_s / 6) / 10, accuracy: r.questions ? Math.round((100 * r.correct) / r.questions) : null, score: r.score, level: r.level })),
  };
}));

export function prettySkill(s) {
  const map = { 'math.count': 'counting', 'math.add': 'addition', 'math.sub': 'subtraction', 'math.mul': 'multiplication', 'math.div': 'division',
    'read.spell': 'spelling', 'read.letters': 'letter sounds', 'memory.grid': 'visual memory', 'sci.physics': 'physics', 'sci.chem': 'chemistry', 'sci.bio': 'biology' };
  return map[s] || s;
}

// ---------- Leaderboards & competitions ----------
app.get('/api/leaderboard', wrap((req) => {
  const since = now() - 7 * DAY, region = req.query.region && req.query.region !== 'Global' ? String(req.query.region) : null;
  const subject = SUBJECTS.includes(req.query.subject) ? req.query.subject : null;
  const rows = all(`SELECT c.id, c.nickname, c.avatar, c.region, c.age, c.xp, COALESCE(SUM(s.score),0) points, COUNT(s.id) games
    FROM children c JOIN sessions s ON s.child_id = c.id AND s.started_at >= ? ${subject ? 'AND s.subject = ?' : ''}
    ${region ? 'WHERE c.region = ?' : ''} GROUP BY c.id ORDER BY points DESC LIMIT 50`, ...[since, subject, region].filter((x) => x != null));
  return rows.map((r, i) => ({ rank: i + 1, id: r.id, nickname: r.nickname, avatar: r.avatar, region: r.region, level: levelFromXp(r.xp), points: r.points, games: r.games,
    isMe: req.auth?.cid === r.id }));
}));

app.get('/api/regions', wrap(() => all("SELECT region, COUNT(*) kids FROM children GROUP BY region ORDER BY kids DESC")));

app.get('/api/competitions', wrap((req) => {
  const list = all('SELECT * FROM competitions WHERE ends_at >= ? ORDER BY starts_at', now() - 7 * DAY);
  return list.map((c) => {
    const top = all(`SELECT e.best_score score, ch.nickname, ch.avatar, ch.region, ch.id FROM competition_entries e JOIN children ch ON ch.id = e.child_id
                     WHERE competition_id = ? ORDER BY best_score DESC LIMIT 10`, c.id);
    const mine = req.auth?.cid ? one('SELECT best_score FROM competition_entries WHERE competition_id = ? AND child_id = ?', c.id, req.auth.cid) : null;
    const myRank = mine ? one('SELECT COUNT(*)+1 r FROM competition_entries WHERE competition_id = ? AND best_score > ?', c.id, mine.best_score).r : null;
    return { id: c.id, title: c.title, subject: c.subject, gameSlug: c.game_slug, region: c.region, minAge: c.min_age, maxAge: c.max_age,
      startsAt: c.starts_at, endsAt: c.ends_at, prize: c.prize, live: c.starts_at <= now() && c.ends_at >= now(),
      entrants: one('SELECT COUNT(*) n FROM competition_entries WHERE competition_id = ?', c.id).n,
      top: top.map((t, i) => ({ rank: i + 1, ...t, isMe: t.id === req.auth?.cid })), myBest: mine?.best_score ?? null, myRank };
  });
}));

app.use('/api/arena', arena);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
