// Demo data: games, a demo family, bot players across regions, 14 days of history, live competitions.
import { db, run, one, now, tx } from './db.js';
import { hashPassword } from './auth.js';
import { updateRating } from './learning.js';
import { pathToFileURL } from 'node:url';
import './arena.js'; // ensures arena tables and the trophies column exist

const DAY = 86400000;
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (xs) => xs[rnd(0, xs.length - 1)];

export const BUILTIN_GAMES = [
  ['number-ninja', 'Number Ninja', 'math', 'Slice through sums! Counting to division, it adapts as you grow.', '🥷', 4, 15],
  ['memory-grid', 'Memory Grid', 'memory', 'Watch the tiles flash, then tap them back. How big can your grid get?', '🧠', 5, 16],
  ['word-builder', 'Word Builder', 'reading', 'Build words from letters with picture clues.', '🔤', 4, 10],
  ['science-lab', 'Science Lab', 'science', 'Physics and chemistry challenges, from magnets to molecules.', '🧪', 7, 16],
];

const COMMUNITY = [
  { slug: 'space-explorers', title: 'Space Explorers', subject: 'science', emoji: '🚀', min: 7, max: 14, plays: 820, rs: 410, rc: 92, age: 20,
    desc: 'Planets, stars and gravity by a volunteer astronomy teacher.', questions: [
      { q: 'Which planet is known as the Red Planet?', options: ['Venus', 'Mars', 'Jupiter'], answer: 'Mars', level: 2 },
      { q: 'What keeps the Moon in orbit around Earth?', options: ['Magnetism', 'Gravity', 'Wind'], answer: 'Gravity', level: 3 },
      { q: 'Which is the largest planet?', options: ['Saturn', 'Earth', 'Jupiter', 'Neptune'], answer: 'Jupiter', level: 2 },
      { q: 'Light from the Sun reaches Earth in about…', options: ['8 seconds', '8 minutes', '8 hours'], answer: '8 minutes', level: 5 },
      { q: 'A light-year measures…', options: ['Time', 'Distance', 'Brightness'], answer: 'Distance', level: 6 },
      { q: 'Which planet has the most famous rings?', options: ['Saturn', 'Mars', 'Mercury'], answer: 'Saturn', level: 1 },
    ] },
  { slug: 'fraction-pizza', title: 'Fraction Pizza', subject: 'math', emoji: '🍕', min: 7, max: 12, plays: 1430, rs: 640, rc: 140, age: 35,
    desc: 'Slice pizzas to master fractions.', questions: [
      { q: 'A pizza cut in 4 equal slices. You eat 1. What fraction did you eat?', options: ['1/2', '1/4', '1/3'], answer: '1/4', level: 2 },
      { q: 'Which is bigger?', options: ['1/2', '1/3', '1/8'], answer: '1/2', level: 3 },
      { q: '2/4 is the same as…', options: ['1/2', '1/4', '2/2'], answer: '1/2', level: 4 },
      { q: '1/4 + 1/4 = ?', options: ['2/8', '1/2', '1/8'], answer: '1/2', level: 4 },
      { q: '3/4 of 8 slices is…', options: ['4', '6', '3'], answer: '6', level: 6 },
      { q: 'Which fraction equals 0.25?', options: ['1/4', '1/5', '2/5'], answer: '1/4', level: 6 },
    ] },
  { slug: 'periodic-party', title: 'Periodic Party', subject: 'science', emoji: '⚗️', min: 10, max: 16, plays: 260, rs: 120, rc: 27, age: 4,
    desc: 'Meet the elements. Symbols, states and reactions.', questions: [
      { q: 'What is the chemical symbol for water?', options: ['H2O', 'CO2', 'O2'], answer: 'H2O', level: 2 },
      { q: 'Na is the symbol for…', options: ['Nitrogen', 'Sodium', 'Neon'], answer: 'Sodium', level: 5 },
      { q: 'Which gas do plants take in?', options: ['Oxygen', 'Carbon dioxide', 'Helium'], answer: 'Carbon dioxide', level: 3 },
      { q: 'pH 7 is…', options: ['Acidic', 'Neutral', 'Basic'], answer: 'Neutral', level: 6 },
      { q: 'Which is a noble gas?', options: ['Argon', 'Chlorine', 'Hydrogen'], answer: 'Argon', level: 7 },
    ] },
];

const REGIONS = ['India-North', 'India-South', 'India-West', 'US-West', 'US-East', 'UK', 'Singapore', 'UAE'];
const NAMES = ['StarCoder', 'MathWhiz', 'PixelPanda', 'QuantumKid', 'BrainyBee', 'RocketRia', 'NeoNinja', 'LunaLogic', 'ZippyZed', 'CleverCat',
  'AtomAce', 'TurboTara', 'Sparky', 'OwlEyes', 'DinoDev', 'CometKai', 'MoonMaya', 'NovaNoor', 'BoltBen', 'ProtonPri', 'GizmoGabe',
  'IvyInfinity', 'JetJai', 'KiwiKira', 'MegaMeera', 'OrbitOm', 'PrismPia', 'QuasarQ', 'RubyRay', 'SolarSam', 'TigerTej', 'UfoUma',
  'VectorVik', 'WaveWes', 'XenonXi', 'YetiYash', 'ZenZara', 'AlphaAnya', 'BetaBodhi', 'GammaGia'];
const AVATARS = ['🦊', '🐼', '🦁', '🐯', '🐸', '🐙', '🦄', '🐲', '🐵', '🐧', '🦉', '🐨'];

function fakeSession(childId, game, startedAt, rating, level) {
  const q = rnd(6, 18);
  const p = Math.min(0.95, Math.max(0.4, 0.55 + (rating - 900) / 1000));
  const answers = Array.from({ length: q }, () => ({ level, correct: Math.random() < p }));
  const correct = answers.filter((a) => a.correct).length;
  const dur = rnd(240, 900), first = rnd(2500, 6000), second = first + rnd(-500, 2500);
  run(`INSERT INTO sessions (child_id, game_id, subject, started_at, ended_at, duration_s, focused_s, questions, correct, median_ms,
       first_half_ms, second_half_ms, focus_breaks, score, level) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    childId, game.id, game.subject, startedAt, startedAt + dur * 1000, dur, dur - rnd(0, 90), q, correct, Math.round((first + second) / 2),
    first, second, rnd(0, 2), correct * (10 + level * 2), level);
  run('UPDATE games SET plays = plays + 1 WHERE id = ?', game.id);
  return { answers, correct, q };
}

const SKILL_FOR = { 'number-ninja': ['math.add', 'math.sub', 'math.mul'], 'memory-grid': ['memory.grid'], 'word-builder': ['read.spell'],
  'science-lab': ['sci.physics', 'sci.chem'], 'space-explorers': ['sci.physics'], 'fraction-pizza': ['math.frac'], 'periodic-party': ['sci.chem'] };

function simulateHistory(child, games, daysBack, perDay) {
  const ratings = {};
  for (let d = daysBack; d >= 0; d--) {
    if (Math.random() < 0.18 && d > 0) continue; // some days off
    const n = rnd(perDay[0], perDay[1]);
    for (let i = 0; i < n; i++) {
      const g = pick(games.filter((x) => child.age >= x.min_age - 1 && child.age <= x.max_age + 1));
      const skill = pick(SKILL_FOR[g.slug] || [g.subject]);
      const r = ratings[skill] ?? 820 + Math.max(0, child.age - 4) * 45;
      const level = Math.max(1, Math.min(10, Math.round((r - 700) / 80 - 0.6)));
      const t = new Date(); t.setDate(t.getDate() - d); t.setHours(rnd(15, 19), rnd(0, 59), 0, 0);
      if (t.getTime() > now()) t.setTime(now() - rnd(10, 60) * 60000);
      const { answers, correct, q } = fakeSession(child.id, g, t.getTime(), r, level);
      ratings[skill] = updateRating(r, answers);
      const prev = one('SELECT attempts, correct FROM skills WHERE child_id = ? AND skill = ?', child.id, skill);
      run(`INSERT OR REPLACE INTO skills (child_id, skill, rating, attempts, correct, updated_at) VALUES (?,?,?,?,?,?)`,
        child.id, skill, ratings[skill], (prev?.attempts || 0) + q, (prev?.correct || 0) + correct, now());
      run('UPDATE children SET xp = xp + ? WHERE id = ?', correct * (5 + level) + q, child.id);
    }
  }
}

export function seed() {
  tx(() => {
    for (const t of ['matches', 'competition_entries', 'competitions', 'ratings', 'sessions', 'skills', 'children', 'games', 'users']) db.exec(`DELETE FROM ${t}`);
    const pw = hashPassword('demo1234');
    const parent = Number(run('INSERT INTO users (email, pass_hash, name, role, created_at) VALUES (?,?,?,?,?)', 'demo@brightquest.app', pw, 'Demo Parent', 'parent', now()).lastInsertRowid);
    run('INSERT INTO users (email, pass_hash, name, role, created_at) VALUES (?,?,?,?,?)', 'admin@brightquest.app', pw, 'Moderator', 'admin', now());
    const creator = Number(run('INSERT INTO users (email, pass_hash, name, role, created_at) VALUES (?,?,?,?,?)', 'creator@brightquest.app', pw, 'Ms. Kapoor', 'creator', now()).lastInsertRowid);

    for (const [slug, title, subject, desc, emoji, min, max] of BUILTIN_GAMES)
      run('INSERT INTO games (slug, title, subject, description, emoji, min_age, max_age, kind, created_at, plays) VALUES (?,?,?,?,?,?,?,?,?,?)',
        slug, title, subject, desc, emoji, min, max, 'builtin', now() - 60 * DAY, 0);
    for (const c of COMMUNITY)
      run(`INSERT INTO games (slug, title, subject, description, emoji, min_age, max_age, kind, content, creator_id, status, plays, rating_sum, rating_count, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, c.slug, c.title, c.subject, c.desc, c.emoji, c.min, c.max, 'quiz',
        JSON.stringify({ questions: c.questions }), creator, 'approved', c.plays, c.rs, c.rc, now() - c.age * DAY);
    run(`INSERT INTO games (slug, title, subject, description, emoji, min_age, max_age, kind, content, creator_id, status, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, 'animal-sounds-pending', 'Animal Sounds', 'reading', 'Waiting for moderation.', '🐮', 4, 7, 'quiz',
      JSON.stringify({ questions: [{ q: 'Cow says…', options: ['Moo', 'Baa'], answer: 'Moo', level: 1 }, { q: 'Dog says…', options: ['Woof', 'Meow'], answer: 'Woof', level: 1 }, { q: 'Cat says…', options: ['Meow', 'Moo'], answer: 'Meow', level: 1 }] }),
      creator, 'pending', now());

    const games = db.prepare('SELECT * FROM games WHERE status = ?').all('approved');
    const addChild = (pid, nick, avatar, age, region, bot) => {
      const id = Number(run('INSERT INTO children (parent_id, nickname, avatar, age, region, daily_limit_min, is_bot, created_at) VALUES (?,?,?,?,?,?,?,?)',
        pid, nick, avatar, age, region, bot ? 60 : age < 9 ? 30 : 45, bot ? 1 : 0, now() - 30 * DAY).lastInsertRowid);
      return { id, age };
    };
    simulateHistory(addChild(parent, 'Aarav', '🦁', 7, 'India-North', false), games, 13, [1, 3]);
    simulateHistory(addChild(parent, 'Mia', '🦄', 11, 'India-North', false), games, 13, [1, 4]);
    const botIds = NAMES.map((n, i) => {
      const b = addChild(null, n, AVATARS[i % AVATARS.length], rnd(7, 15), i < 8 ? 'India-North' : REGIONS[i % REGIONS.length], true);
      simulateHistory(b, games, 6, [0, 3]);
      run('UPDATE children SET trophies = ? WHERE id = ?', rnd(0, 520), b.id);
      return b.id;
    });

    // Weekly competitions: Monday to Sunday of the current week, plus next week's.
    const monday = new Date(); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const wk = monday.getTime();
    const comps = [
      ['Weekly Math Sprint', 'math', 'number-ninja', 'Global', 7, 16, wk, wk + 7 * DAY, 'Gold badge + certificate'],
      ['India-North Math Olympiad (Qualifier)', 'math', 'number-ninja', 'India-North', 9, 16, wk, wk + 7 * DAY, 'Regional final invite'],
      ['Memory Masters Cup', 'memory', 'memory-grid', 'Global', 5, 16, wk, wk + 7 * DAY, 'Memory Master title'],
      ['Junior Science Bowl', 'science', 'science-lab', 'Global', 8, 16, wk + 7 * DAY, wk + 14 * DAY, 'Science explorer kit (sponsor)'],
    ];
    for (const c of comps) {
      const id = Number(run('INSERT INTO competitions (title, subject, game_slug, region, min_age, max_age, starts_at, ends_at, prize) VALUES (?,?,?,?,?,?,?,?,?)', ...c).lastInsertRowid);
      if (c[6] > now()) continue;
      for (const b of botIds) {
        const kid = one('SELECT region FROM children WHERE id = ?', b);
        if (c[3] !== 'Global' && kid.region !== c[3]) continue;
        if (Math.random() < (c[3] === 'Global' ? 0.6 : 1)) run('INSERT INTO competition_entries (competition_id, child_id, best_score, attempts, updated_at) VALUES (?,?,?,?,?)', id, b, rnd(60, 420), rnd(1, 4), now());
      }
    }
  });
  console.log('Seeded demo data. Parent login: demo@brightquest.app / demo1234');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) seed();
