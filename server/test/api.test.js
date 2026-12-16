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
