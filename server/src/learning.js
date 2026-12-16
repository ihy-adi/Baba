// Adaptive learning engine: Elo-style skill ratings per child, mapped to difficulty levels 1..10.
const K = 24;

// Question difficulty d (1..10) is treated as an opponent rating.
export const levelToRating = (lvl) => 700 + lvl * 80; // L1=780 ... L10=1500
export const ratingToLevel = (r) => Math.max(1, Math.min(10, Math.round((r - 700) / 80 - 0.6)));
// -0.6 offset targets ~75-80% expected success: slightly below the child's exact level.

export function expected(rating, level) {
  return 1 / (1 + 10 ** ((levelToRating(level) - rating) / 400));
}

export function updateRating(rating, answers) {
  // answers: [{ level, correct }]
  for (const a of answers) rating += K * ((a.correct ? 1 : 0) - expected(rating, a.level || 1));
  return Math.max(400, Math.min(2000, rating));
}

export function mastery(rating, attempts) {
  if (attempts < 5) return 'New';
  if (rating < 900) return 'Beginner';
  if (rating < 1100) return 'Developing';
  if (rating < 1300) return 'Proficient';
  return 'Mastered';
}

export const xpForSession = (correct, questions, level) => Math.round(correct * (5 + level) + questions);
export const levelFromXp = (xp) => Math.floor(Math.sqrt(xp / 50)) + 1;

const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

// Turn raw answer timing into attention metrics.
export function attentionMetrics(answers, durationS, idleGapS = 20) {
  const ms = answers.map((a) => a.ms || 0);
  const half = Math.floor(ms.length / 2);
  const idle = ms.filter((m) => m > idleGapS * 1000).reduce((t, m) => t + (m / 1000 - idleGapS), 0);
  return {
    median_ms: median(ms),
    first_half_ms: median(ms.slice(0, half)),
    second_half_ms: median(ms.slice(half)),
    focused_s: Math.max(0, Math.round(durationS - idle)),
    idle_breaks: ms.filter((m) => m > idleGapS * 1000).length,
  };
}
