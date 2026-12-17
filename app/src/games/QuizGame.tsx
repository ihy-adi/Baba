import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Bar, Button, TopBar } from '../ui';
import { colors, radius } from '../theme';
import { TypeTheAnswer } from './Correction';
import { GameProps, useGameSession } from './useGameSession';

type CQ = { q: string; options: string[]; answer: string; level: number };
const SKILL = 'community.quiz';
const PRAISE = ['Great job!', 'You got it!', 'Awesome!', 'Brilliant!'];
const BTN = [colors.primary, colors.sky, colors.grape, colors.sun];
const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = rnd(0, i); [r[i], r[j]] = [r[j], r[i]]; } return r; };

function buildList(qs: CQ[], level: number, competition?: boolean): CQ[] {
  const valid = qs.filter((x) => x && x.q && Array.isArray(x.options) && x.options.length >= 2 && x.options.includes(x.answer));
  // Shuffle first so equal distances stay random, then keep the ones nearest the child's level.
  const ranked = shuffle(valid).map((x) => ({ x, d: Math.abs((x.level || 1) - level) })).sort((a, b) => a.d - b.d).map((r) => r.x);
  if (competition) return ranked;
  return ranked.slice(0, 10).sort((a, b) => (a.level || 1) - (b.level || 1));
}

export default function QuizGame(props: GameProps) {
  const { competition, onQuit } = props;
  const { markShown, record, finish } = useGameSession();
  const propsRef = useRef(props); propsRef.current = props;
  const [list] = useState(() => buildList(props.content?.questions ?? [], props.level, props.competition));
  const total = list.length;
  const g = useRef({ streak: 0, score: 0, done: 0, over: false });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const scale = useRef(new Animated.Value(1)).current;
  const [i, setI] = useState(0);
  const [options, setOptions] = useState<string[]>(() => shuffle(list[0]?.options ?? []));
  const [picked, setPicked] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [hud, setHud] = useState({ score: 0, streak: 0, done: 0 });
  const [timeLeft, setTimeLeft] = useState(60);
  const q = list[i];

  const clearAll = () => { timers.current.forEach(clearTimeout); timers.current = []; if (tick.current) clearInterval(tick.current); tick.current = null; };
  const endGame = useCallback(() => {
    const s = g.current; if (s.over) return; s.over = true; clearAll();
    propsRef.current.onFinish(finish(s.score));
  }, [finish]);

  useEffect(() => {
    if (competition && total > 0) {
      let left = 60;
      tick.current = setInterval(() => { left -= 1; setTimeLeft(left); if (left <= 0) endGame(); }, 1000);
    }
    return clearAll;
  }, [competition, total, endGame]);
  useEffect(() => { if (q) markShown(); }, [i, q, markShown]);

  const advance = (from: number) => {
    if (g.current.over) return;
    if (from + 1 >= total) { endGame(); return; }
    setOptions(shuffle(list[from + 1].options)); setI(from + 1); setPicked(null); setMsg('');
  };

  const pick = (opt: string) => {
    const s = g.current;
    if (!q || picked !== null || s.over) return;
    const ok = opt === q.answer;
    record(SKILL, q.level || 1, ok);
    s.done += 1;
    if (ok) {
      s.streak += 1; s.score += 10 + Math.min(s.streak - 1, 5) * 2;
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.1, duration: 120, useNativeDriver: false }),
        Animated.spring(scale, { toValue: 1, useNativeDriver: false }),
      ]).start();
    } else s.streak = 0;
    setPicked(opt);
    setMsg(ok ? PRAISE[rnd(0, PRAISE.length - 1)] : '');
    setHud({ score: s.score, streak: s.streak, done: s.done });
    // Wrong answers wait for the child to type the answer (TypeTheAnswer -> advance).
    if (ok) timers.current.push(setTimeout(() => advance(i), 900));
  };

  if (!q) {
    return (
      <View style={st.root}>
        <View style={st.col}>
          <TopBar title="Quiz time" onBack={onQuit} />
          <View style={st.body}>
            <Text style={st.qText}>This quiz has no questions yet.</Text>
            <Button title="Go back" onPress={onQuit} style={{ minHeight: 64 }} />
          </View>
        </View>
      </View>
    );
  }

  const wrongPick = picked !== null && picked !== q.answer;

  return (
    <View style={st.root}>
      <View style={st.col}>
        <TopBar title="Quiz time" onBack={onQuit} right={<Text style={st.score}>⭐ {hud.score}</Text>} />
        <View style={st.hud}>
          <Bar value={competition ? timeLeft : hud.done} max={competition ? 60 : total} color={competition ? colors.coral : colors.mint} height={12} />
          <View style={st.row}>
            <Text style={st.small}>{competition ? `⏱ ${Math.max(0, timeLeft)}s left` : `${hud.done}/${total} done`}</Text>
            <Text style={st.small}>🔥 Streak {hud.streak}</Text>
          </View>
        </View>
        <ScrollView contentContainerStyle={st.body}>
          <Animated.View style={[st.qCard, { transform: [{ scale }] }]}>
            <Text style={st.qText}>{q.q}</Text>
          </Animated.View>
          {wrongPick ? (
            <TypeTheAnswer answer={q.answer} question={q.q} onDone={() => advance(i)} />
          ) : options.map((o, k) => {
            const state = picked === null ? 'idle' : o === q.answer ? 'right' : o === picked ? 'wrong' : 'dim';
            const bg = state === 'right' ? colors.mint : state === 'wrong' ? colors.coral : BTN[k % 4];
            return (
              <Pressable key={`${i}-${k}`} accessibilityRole="button" onPress={() => pick(o)}
                style={({ pressed }) => [st.opt, { backgroundColor: bg, opacity: state === 'dim' ? 0.4 : pressed ? 0.85 : 1 }]}>
                <Text style={st.optText}>{o}</Text>
              </Pressable>
            );
          })}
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
  body: { padding: 16, paddingBottom: 40, gap: 12 },
  qCard: { backgroundColor: colors.card, borderRadius: radius, padding: 20, minHeight: 110, justifyContent: 'center' },
  qText: { fontSize: 26, fontWeight: '900', color: colors.ink, textAlign: 'center' },
  opt: { minHeight: 64, borderRadius: radius, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  optText: { fontSize: 22, fontWeight: '800', color: '#fff', textAlign: 'center' },
  msg: { fontSize: 22, fontWeight: '800', textAlign: 'center', marginTop: 8 },
});
