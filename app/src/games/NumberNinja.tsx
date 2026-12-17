import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Bar, TopBar } from '../ui';
import { colors, radius } from '../theme';
import { TypeTheAnswer } from './Correction';
import { GameProps, nextLevel, useGameSession } from './useGameSession';

type Q = { text: string; emoji?: string; options: number[]; answer: number; skill: string; level: number };

const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = <T,>(a: T[]) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = rnd(0, i); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};
const EMOJIS = ['🍎', '⭐', '🐟', '🎈', '🐥', '🍪', '🚗'];
const PRAISE = ['Great job!', 'Awesome!', 'You got it!', 'Brilliant!', 'Super ninja!'];
const BTN_COLORS = [colors.primary, colors.sky, colors.grape, colors.sun];

function makeQ(level: number): Q {
  let text = '', skill = '', answer = 0, emoji: string | undefined;
  const extra: number[] = [];
  if (level <= 2) {
    skill = 'math.count'; answer = level === 1 ? rnd(1, 5) : rnd(3, 9);
    emoji = EMOJIS[rnd(0, EMOJIS.length - 1)]; text = 'How many?';
  } else if (level <= 4) {
    skill = 'math.add'; const max = level === 3 ? 10 : 20;
    const a = rnd(1, max - 1), b = rnd(1, max - a); answer = a + b; text = `${a} + ${b} = ?`;
  } else if (level === 5) {
    skill = 'math.sub'; const a = rnd(5, 20), b = rnd(1, a - 1); answer = a - b; text = `${a} − ${b} = ?`;
  } else if (level <= 7) {
    if (Math.random() < 0.5) {
      skill = 'math.add'; const a = rnd(11, 89), b = rnd(10, level === 6 ? Math.max(10, 99 - a) : 89);
      answer = a + b; text = `${a} + ${b} = ?`;
    } else {
      skill = 'math.sub'; const a = rnd(21, 99), b = rnd(10, a - 1); answer = a - b; text = `${a} − ${b} = ?`;
    }
  } else if (level <= 9) {
    skill = 'math.mul'; const a = level === 8 ? rnd(2, 5) : rnd(2, 10), b = level === 8 ? rnd(2, 10) : rnd(3, 12);
    answer = a * b; text = `${a} × ${b} = ?`; extra.push(a * (b + 1), a * (b - 1), (a + 1) * b);
  } else {
    skill = 'math.div'; const b = rnd(2, 10), c = rnd(2, 10); answer = b * c; text = `${answer} ÷ ${b} = ?`; answer = c;
    extra.push(c + 1, c - 1, b);
  }
  const offs = [-1, 1, -2, 2, -3, 3, ...(level >= 6 ? [10, -10] : [])].map((o) => answer + o).concat(extra);
  const cands = shuffle(Array.from(new Set(offs)).filter((n) => n >= (skill === 'math.count' ? 1 : 0) && n !== answer));
  return { text, emoji, answer, skill, level, options: shuffle([answer, ...cands.slice(0, 3)]) };
}

export default function NumberNinja(props: GameProps) {
  const { competition, onQuit } = props;
  const { markShown, record, finish } = useGameSession();
  const propsRef = useRef(props); propsRef.current = props;
  const total = 10;
  const g = useRef({ level: props.level, right: 0, wrong: 0, streak: 0, score: 0, done: 0, over: false });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const scale = useRef(new Animated.Value(1)).current;
  const [q, setQ] = useState<Q>(() => makeQ(props.level));
  const [picked, setPicked] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [hud, setHud] = useState({ score: 0, streak: 0, done: 0 });
  const [timeLeft, setTimeLeft] = useState(60);

  const clearAll = () => { timers.current.forEach(clearTimeout); timers.current = []; if (tick.current) clearInterval(tick.current); tick.current = null; };
  const endGame = useCallback(() => {
    const s = g.current; if (s.over) return; s.over = true; clearAll();
    propsRef.current.onFinish(finish(s.score));
  }, [finish]);

  useEffect(() => {
    if (competition) {
      let left = 60;
      tick.current = setInterval(() => { left -= 1; setTimeLeft(left); if (left <= 0) endGame(); }, 1000);
    }
    return clearAll;
  }, [competition, endGame]);
  useEffect(() => { markShown(); }, [q, markShown]);

  const bounce = () => Animated.sequence([
    Animated.timing(scale, { toValue: 1.12, duration: 120, useNativeDriver: false }),
    Animated.spring(scale, { toValue: 1, useNativeDriver: false }),
  ]).start();

  const advance = () => {
    const s = g.current;
    if (s.over) return;
    if (!competition && s.done >= total) { endGame(); return; }
    const nl = nextLevel(s.level, s.right, s.wrong);
    if (nl !== s.level) { s.level = nl; s.right = 0; s.wrong = 0; }
    setQ(makeQ(s.level)); setPicked(null); setMsg('');
  };

  const pick = (opt: number) => {
    const s = g.current;
    if (picked !== null || s.over) return;
    const ok = opt === q.answer;
    record(q.skill, q.level, ok);
    s.done += 1;
    if (ok) { s.streak += 1; s.right += 1; s.wrong = 0; s.score += 10 + Math.min(s.streak - 1, 5) * 2; bounce(); }
    else { s.streak = 0; s.wrong += 1; s.right = 0; }
    setPicked(opt);
    setMsg(ok ? PRAISE[rnd(0, PRAISE.length - 1)] : '');
    setHud({ score: s.score, streak: s.streak, done: s.done });
    // Wrong answers wait for the child to type the answer (TypeTheAnswer -> advance).
    if (ok) timers.current.push(setTimeout(advance, 800));
  };

  const wrongPick = picked !== null && picked !== q.answer;

  return (
    <View style={st.root}>
      <View style={st.col}>
        <TopBar title="Number ninja" onBack={onQuit} right={<Text style={st.score}>⭐ {hud.score}</Text>} />
        <View style={st.hud}>
          <Bar value={competition ? timeLeft : hud.done} max={competition ? 60 : total} color={competition ? colors.coral : colors.mint} height={12} />
          <View style={st.row}>
            <Text style={st.small}>{competition ? `⏱ ${Math.max(0, timeLeft)}s left` : `${hud.done}/${total} done`}</Text>
            <Text style={st.small}>🔥 Streak {hud.streak}</Text>
          </View>
        </View>
        <ScrollView contentContainerStyle={st.body}>
          <Animated.View style={[st.qCard, { transform: [{ scale }] }]}>
            {q.emoji ? <Text style={st.emojis}>{Array(q.answer).fill(q.emoji).join(' ')}</Text> : null}
            <Text style={st.qText}>{q.text}</Text>
          </Animated.View>
          {wrongPick ? (
            <TypeTheAnswer answer={String(q.answer)} question={q.text} onDone={advance} />
          ) : (
          <View style={st.grid}>
            {q.options.map((o, i) => {
              const state = picked === null ? 'idle' : o === q.answer ? 'right' : o === picked ? 'wrong' : 'dim';
              const bg = state === 'right' ? colors.mint : state === 'wrong' ? colors.coral : BTN_COLORS[i % 4];
              return (
                <Pressable key={`${o}-${i}`} accessibilityRole="button" onPress={() => pick(o)}
                  style={({ pressed }) => [st.opt, { backgroundColor: bg, opacity: state === 'dim' ? 0.4 : pressed ? 0.85 : 1 }]}>
                  <Text style={st.optText}>{o}</Text>
                </Pressable>
              );
            })}
          </View>
          )}
          <Text style={[st.msg, { color: picked === q.answer ? colors.mint : colors.primary }]}>{msg || ' '}</Text>
        </ScrollView>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  col: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  score: { fontSize: 18, fontWeight: '900', color: colors.ink },
  hud: { paddingHorizontal: 16, paddingBottom: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  small: { fontSize: 15, fontWeight: '700', color: colors.muted },
  body: { padding: 16, paddingBottom: 40 },
  qCard: { backgroundColor: colors.card, borderRadius: radius, padding: 20, alignItems: 'center', marginBottom: 16, minHeight: 130, justifyContent: 'center' },
  emojis: { fontSize: 38, textAlign: 'center', marginBottom: 10, lineHeight: 50 },
  qText: { fontSize: 34, fontWeight: '900', color: colors.ink, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  opt: { width: '48%', minHeight: 84, borderRadius: radius, alignItems: 'center', justifyContent: 'center' },
  optText: { fontSize: 32, fontWeight: '900', color: '#fff' },
  msg: { fontSize: 22, fontWeight: '800', textAlign: 'center', marginTop: 18 },
});
