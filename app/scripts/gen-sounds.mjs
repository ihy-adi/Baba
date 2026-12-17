// Generates BrightQuest's original UI sound effects as small WAV files (no external assets).
// Run: node scripts/gen-sounds.mjs  → writes assets/sounds/*.wav
import { writeFileSync, mkdirSync } from 'node:fs';

const RATE = 22050;
const out = new URL('../assets/sounds/', import.meta.url);
mkdirSync(out, { recursive: true });

const freq = (note) => 440 * 2 ** ((note - 69) / 12); // MIDI note → Hz
const waves = {
  sine: (p) => Math.sin(2 * Math.PI * p),
  tri: (p) => 1 - 4 * Math.abs(Math.round(p - 0.25) - (p - 0.25)),
  bell: (p) => Math.sin(2 * Math.PI * p) * 0.7 + Math.sin(4 * Math.PI * p) * 0.2 + Math.sin(6 * Math.PI * p) * 0.1,
};

// notes: [{ n: midi, t: start s, d: duration s, v: volume, w: wave, slide?: semitones }]
function render(notes, total) {
  const buf = new Float32Array(Math.ceil(total * RATE));
  for (const { n, t, d, v = 0.5, w = 'bell', slide = 0 } of notes) {
    const start = Math.floor(t * RATE), len = Math.floor(d * RATE);
    let phase = 0;
    for (let i = 0; i < len && start + i < buf.length; i++) {
      const k = i / len;
      const f = freq(n + slide * k);
      phase += f / RATE;
      const attack = Math.min(1, i / (0.006 * RATE));
      const env = attack * Math.exp(-4.5 * k);
      buf[start + i] += waves[w](phase % 1) * env * v;
    }
  }
  return buf;
}

function wav(name, samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767 * 0.9), i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  writeFileSync(new URL(`${name}.wav`, out), Buffer.concat([h, data]));
}

// Correct: bright two-note "ding-ding" (up a fourth).
wav('correct', render([{ n: 84, t: 0, d: 0.16, v: 0.45 }, { n: 89, t: 0.09, d: 0.32, v: 0.5 }], 0.42));
// Wrong: soft, low, friendly "bonk" (never harsh).
wav('wrong', render([{ n: 52, t: 0, d: 0.14, v: 0.45, w: 'tri' }, { n: 48, t: 0.1, d: 0.22, v: 0.4, w: 'tri', slide: -1 }], 0.34));
// Tap: tiny pop for selections.
wav('tap', render([{ n: 91, t: 0, d: 0.045, v: 0.3, w: 'sine', slide: -5 }], 0.06));
// Streak: quick rising arpeggio.
wav('streak', render([72, 76, 79, 84].map((n, i) => ({ n, t: i * 0.06, d: 0.22, v: 0.38 })), 0.45));
// Level up: arpeggio with a sparkle on top.
wav('levelup', render([...[72, 76, 79, 84, 88].map((n, i) => ({ n, t: i * 0.07, d: 0.3, v: 0.36 })),
  { n: 96, t: 0.38, d: 0.4, v: 0.18, w: 'sine' }, { n: 100, t: 0.45, d: 0.35, v: 0.14, w: 'sine' }], 0.85));
// Finish: little fanfare ending on a chord.
wav('finish', render([{ n: 67, t: 0, d: 0.15, v: 0.4 }, { n: 72, t: 0.13, d: 0.15, v: 0.4 }, { n: 76, t: 0.26, d: 0.15, v: 0.4 },
  ...[72, 76, 79, 84].map((n) => ({ n, t: 0.42, d: 0.75, v: 0.26 }))], 1.2));

console.log('Sounds written to assets/sounds/');
