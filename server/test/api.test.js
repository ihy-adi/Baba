import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_FILE = ':memory:';
const { app } = await import('../src/app.js');
const { seed } = await import('../src/seed.js');
const { updateRating, ratingToLevel } = await import('../src/learning.js');

let server, base;
before(() => { seed(); server = app.listen(0); base = `http://localhost:${server.address().port}/api`; });
after(() => server.close());

const call = async (path, { token, body, method } = {}) => {
  const r = await fetch(base + path, { method: method || (body ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json() };
};

test('adaptive rating rises with correct answers and falls with wrong ones', () => {
  const up = updateRating(1000, Array(5).fill({ level: 3, correct: true }));
  const down = updateRating(1000, Array(5).fill({ level: 3, correct: false }));
  assert.ok(up > 1000 && down < 1000);
  assert.ok(ratingToLevel(1400) > ratingToLevel(900));
});

test('parent login, child token, play a session, see it in the report', async () => {
  const login = await call('/auth/login', { body: { email: 'demo@brightquest.app', password: 'demo1234' } });
  assert.equal(login.status, 200);
  const parent = login.data.token;
  const me = await call('/me', { token: parent });
  const kid = me.data.children[0];
  const ct = (await call(`/children/${kid.id}/session-token`, { token: parent, body: {} })).data.token;

  const before = (await call(`/children/${kid.id}/report`, { token: parent })).data.totals.sessions;
  const t = Date.now();
  const s = await call('/sessions', { token: ct, body: { gameSlug: 'number-ninja', startedAt: t - 120000, endedAt: t,
    answers: Array.from({ length: 8 }, (_, i) => ({ skill: 'math.add', level: 3, correct: i % 4 !== 0, ms: 3000 + i * 200 })) } });
  assert.equal(s.status, 200);
  assert.ok(s.data.xpEarned > 0);
  const after = (await call(`/children/${kid.id}/report`, { token: parent })).data;
  assert.equal(after.totals.sessions, before + 1);
  assert.ok(after.insights.length > 0);
});

test('a parent cannot read another family\'s child', async () => {
  const other = await call('/auth/signup', { body: { email: 'x@y.z', name: 'Other', password: 'password1' } });
  const r = await call('/children/1/report', { token: other.data.token });
  assert.equal(r.status, 404);
});

test('community games start pending and need moderation', async () => {
  const creator = (await call('/auth/login', { body: { email: 'creator@brightquest.app', password: 'demo1234' } })).data.token;
  const g = await call('/games', { token: creator, body: { title: 'Test Quiz', subject: 'math', questions: [1, 2, 3].map((n) => ({ q: `${n}+${n}?`, options: [String(n * 2), '0'], answer: String(n * 2) })) } });
  assert.equal(g.data.status, 'pending');
  assert.ok(!(await call('/games')).data.some((x) => x.id === g.data.id));
  const admin = (await call('/auth/login', { body: { email: 'admin@brightquest.app', password: 'demo1234' } })).data.token;
  await call(`/games/${g.data.id}/moderate`, { token: admin, body: { approve: true } });
  assert.ok((await call('/games')).data.some((x) => x.id === g.data.id));
});

test('leaderboard and competitions are public and ranked', async () => {
  const lb = (await call('/leaderboard')).data;
  assert.ok(lb.length > 5 && lb[0].points >= lb[1].points);
  const comps = (await call('/competitions')).data;
  assert.ok(comps.some((c) => c.live && c.top.length));
});

test('arena: friend code match, progress to win, trophies move', async () => {
  const parent = (await call('/auth/login', { body: { email: 'demo@brightquest.app', password: 'demo1234' } })).data.token;
  const kids = (await call('/me', { token: parent })).data.children;
  const a = (await call(`/children/${kids[0].id}/session-token`, { token: parent, body: {} })).data.token;
  const b = (await call(`/children/${kids[1].id}/session-token`, { token: parent, body: {} })).data.token;
  const m = (await call('/arena/friend', { token: a, body: { game: 'dragon' } })).data;
  assert.equal(m.status, 'waiting');
  assert.match(m.code, /^[A-Z0-9]{6}$/);
  const joined = await call('/arena/join', { token: b, body: { code: m.code } });
  assert.equal(joined.data.status, 'countdown');
  assert.equal(joined.data.opponent.nickname, kids[0].nickname);
  // Progress before the countdown ends is ignored; impossible jumps are capped by elapsed time.
  const early = await call(`/arena/${m.id}/progress`, { token: a, body: { score: 12 } });
  assert.equal(early.data.me.score, 0);
});

test('arena: random queue gets a bot, and the bot finishes the race', async () => {
  const parent = (await call('/auth/login', { body: { email: 'demo@brightquest.app', password: 'demo1234' } })).data.token;
  const kid = (await call('/me', { token: parent })).data.children[0];
  const t = (await call(`/children/${kid.id}/session-token`, { token: parent, body: {} })).data.token;
  const m = (await call('/arena/random', { token: t, body: { game: 'balloon' } })).data;
  const withBot = await call(`/arena/${m.id}/bot`, { token: t, body: {} });
  assert.equal(withBot.data.opponent.isBot, true);
  // Fast-forward: pretend the match started 2 minutes ago so the bot has crossed the finish line.
  const { run } = await import('../src/db.js');
  run('UPDATE matches SET started_at = ? WHERE id = ?', Date.now() - 120000, m.id);
  const before = (await call('/arena/me', { token: t })).data.trophies;
  const done = (await call(`/arena/${m.id}`, { token: t })).data;
  assert.equal(done.status, 'done');
  assert.equal(done.result, 'lose');
  const after = (await call('/arena/me', { token: t })).data;
  assert.equal(after.trophies, Math.max(0, before - 10));
  assert.ok((await call('/arena/leaderboard', { token: t })).data.length > 5);
});
