export type MathQuestion = { text: string; answer: number; options: number[]; skill: string };

const int = (rng: () => number, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = <T,>(rng: () => number, a: T[]) => a[Math.floor(rng() * a.length)];

function shuffle<T>(rng: () => number, a: T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

/** Build 4 unique, non-negative options: the answer plus plausible near-misses. */
function withOptions(rng: () => number, answer: number, extra: number[] = []): number[] {
  const set = new Set<number>([answer]);
  const spread = Math.max(2, Math.min(10, Math.round(Math.abs(answer) / 5)));
  const candidates = [
    ...extra,
    answer + 1, answer - 1, answer + 2, answer - 2,
    answer + 10, answer - 10, answer + spread, answer - spread,
  ].filter((n) => n >= 0 && n !== answer);
  for (const c of shuffle(rng, candidates)) { if (set.size >= 4) break; set.add(c); }
  let bump = 3;
  while (set.size < 4) { set.add(answer + bump); bump++; }
  return shuffle(rng, Array.from(set));
}

const COUNT_EMOJI = ['🍎', '⭐', '🐟', '🐥', '🍓', '🚗', '🎈', '🐸'];

export function makeQuestion(level: number, rng: () => number = Math.random): MathQuestion {
  const L = Math.max(1, Math.min(10, Math.round(level)));
  let text = '';
  let answer = 0;
  let skill = 'math.add';
  let extra: number[] = [];

  const add = (a: number, b: number) => { text = `${a} + ${b} = ?`; answer = a + b; skill = 'math.add'; };
  const sub = (a: number, b: number) => { text = `${a} − ${b} = ?`; answer = a - b; skill = 'math.sub'; extra = [a + b]; };
  const mul = (a: number, b: number) => { text = `${a} × ${b} = ?`; answer = a * b; skill = 'math.mul'; extra = [a + b, a * (b + 1), a * (b - 1)]; };
  const div = (a: number, b: number) => { text = `${a * b} ÷ ${a} = ?`; answer = b; skill = 'math.div'; extra = [a, a * b - a]; };

  if (L <= 2) {
    const max = L === 1 ? 5 : 10;
    if (rng() < 0.4) {
      const n = int(rng, 1, max);
      const e = pick(rng, COUNT_EMOJI);
      text = `How many?  ${Array(n).fill(e).join('')}`;
      answer = n; skill = 'math.add';
    } else {
      const total = int(rng, 2, max);
      const a = int(rng, 1, total - 1);
      add(a, total - a);
    }
  } else if (L <= 4) {
    const max = L === 3 ? 12 : 20;
    if (rng() < 0.5) {
      const a = int(rng, 2, max - 1);
      const b = int(rng, 1, max - a);
      add(a, b);
    } else {
      const a = int(rng, 4, max);
      const b = int(rng, 1, a - 1);
      sub(a, b);
    }
  } else if (L <= 6) {
    const hi = L === 5 ? 50 : 99;
    if (rng() < 0.5) {
      const a = int(rng, 11, hi - 10);
      const b = int(rng, 10, hi - a);
      add(a, b);
      extra = [answer + 10, answer - 10];
    } else {
      const a = int(rng, 25, hi);
      const b = int(rng, 10, a - 1);
      sub(a, b);
      extra = [answer + 10, answer - 10];
    }
  } else if (L <= 8) {
    const tables = L === 7 ? [2, 3, 4, 5, 10] : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    mul(pick(rng, tables), int(rng, 2, L === 7 ? 10 : 12));
  } else {
    const kind = L === 9 ? pick(rng, ['div', 'div', 'mul']) : pick(rng, ['div', 'mul', 'add', 'sub']);
    if (kind === 'div') div(int(rng, 2, L === 9 ? 9 : 12), int(rng, 2, L === 9 ? 10 : 12));
    else if (kind === 'mul') mul(int(rng, 3, 12), int(rng, 3, 12));
    else if (kind === 'add') { const a = int(rng, 30, 99); const b = int(rng, 20, 99); add(a, b); extra = [answer + 10, answer - 10]; }
    else { const a = int(rng, 60, 150); const b = int(rng, 20, 59); sub(a, b); extra = [answer + 10, answer - 10]; }
  }

  return { text, answer, options: withOptions(rng, answer, extra), skill };
}
