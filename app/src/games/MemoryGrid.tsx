import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { fx } from '../feedback';
import { Bar, TopBar } from '../ui';
import { colors } from '../theme';
import { GameProps, nextLevel, useGameSession } from './useGameSession';

type Round = { n: number; lit: number[]; level: number };
type Phase = 'show' | 'recall' | 'result' | 'fix';

const SKILL = 'memory.grid';
const PRAISE = ['Great memory!', 'Wow, perfect!', 'Brilliant!', 'You nailed it!'];
const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

function newRound(level: number): Round {
  const n = level <= 3 ? 3 : level <= 6 ? 4 : 5;
  const cells = n * n;
  const count = Math.min(2 + level, cells - 3);
  const all = Array.from({ length: cells }, (_, i) => i);
  for (let i = all.length - 1; i > 0; i--) { const j = rnd(0, i); [all[i], all[j]] = [all[j], all[i]]; }
  return { n, lit: all.slice(0, count), level };
}

export default function MemoryGrid(props: GameProps) {
  const { competition, onQuit } = props;
  const { markShown, record, finish } = useGameSession();
  const { width, height } = useWindowDimensions();
  const propsRef = useRef(props); propsRef.current = props;
  const total = 8;
  const g = useRef({ level: props.level, right: 0, wrong: 0, streak: 0, score: 0, done: 0, over: false });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const scale = useRef(new Animated.Value(1)).current;
  const [round, setRound] = useState<Round>(() => newRound(props.level));
  const [phase, setPhase] = useState<Phase>('show');
  const [tapped, setTapped] = useState<number[]>([]);
  const [wrongTile, setWrongTile] = useState<number | null>(null);
  const [msg, setMsg] = useState('Watch the glowing tiles…');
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

  // Flash the pattern, then let the child recall it.
  useEffect(() => {
    setPhase('show'); setMsg('Watch the glowing tiles…');
    const t = setTimeout(() => { setPhase('recall'); setMsg('Now tap the tiles you saw!'); markShown(); }, 1500);
    return () => clearTimeout(t);
  }, [round, markShown]);

  const settle = (ok: boolean, recalled: number, wrongIdx: number | null) => {
    const s = g.current;
    record(SKILL, round.level, ok);
    s.done += 1; s.score += recalled * 5;
    if (ok) { s.streak += 1; s.right += 1; s.wrong = 0; Animated.sequence([
      Animated.timing(scale, { toValue: 1.06, duration: 120, useNativeDriver: false }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: false }),
    ]).start(); }
    else { s.streak = 0; s.wrong += 1; s.right = 0; }
    setWrongTile(wrongIdx);
    setHud({ score: s.score, streak: s.streak, done: s.done });
    if (ok) {
      setPhase('result'); setMsg(PRAISE[rnd(0, PRAISE.length - 1)]);
      timers.current.push(setTimeout(advance, 1000));
    } else {
      // Show the full pattern and make the child tap every correct tile before moving on.
      setTapped([]); setPhase('fix'); setMsg('Tap the glowing tiles to lock it in 🔐');
    }
  };

  const advance = () => {
    const s = g.current;
    if (s.over) return;
    if (!competition && s.done >= total) { endGame(); return; }
    const nl = nextLevel(s.level, s.right, s.wrong);
    if (nl !== s.level) { s.level = nl; s.right = 0; s.wrong = 0; }
    setTapped([]); setWrongTile(null); setRound(newRound(s.level));
  };

  const tap = (i: number) => {
    if ((phase !== 'recall' && phase !== 'fix') || g.current.over || tapped.includes(i)) return;
    if (round.lit.includes(i)) {
      const nt = [...tapped, i]; setTapped(nt);
      if (nt.length === round.lit.length) {
        if (phase === 'recall') settle(true, nt.length, null);
        else { setPhase('result'); setMsg('Locked in! 🔒'); timers.current.push(setTimeout(advance, 700)); }
      }
    } else if (phase === 'recall') settle(false, tapped.length, i);
    // In 'fix' phase a wrong tap only plays the tap sound (already played by the tile press).
  };

  const gap = 6;
  const gridW = Math.min(width - 24, 640, height - 200);
  const tile = Math.min(110, Math.floor((gridW - gap * (round.n - 1)) / round.n));

  const tileStyle = (i: number) => {
    const lit = round.lit.includes(i), got = tapped.includes(i);
    if (phase === 'show' || phase === 'fix') {
      if (got) return { backgroundColor: colors.mint, opacity: 1 };
      return { backgroundColor: lit ? colors.sun : colors.primarySoft, opacity: 1 };
    }
    if (got) return { backgroundColor: colors.mint, opacity: 1 };
    if (phase === 'result' && wrongTile === i) return { backgroundColor: colors.coral, opacity: 1 };
    if (phase === 'result' && lit) return { backgroundColor: colors.sun, opacity: 0.6 };
    return { backgroundColor: colors.primarySoft, opacity: 1 };
  };

  return (
    <View style={st.root}>
      <View style={st.col}>
        <TopBar title="Memory grid" onBack={onQuit} right={<Text style={st.score}>⭐ {hud.score}</Text>} />
        <View style={st.hud}>
          <Bar value={competition ? timeLeft : hud.done} max={competition ? 60 : total} color={competition ? colors.coral : colors.grape} height={12} />
          <View style={st.row}>
            <Text style={st.small}>{competition ? `⏱ ${Math.max(0, timeLeft)}s left` : `Round ${Math.min(hud.done + 1, total)}/${total}`}</Text>
            <Text style={st.small}>🔥 Streak {hud.streak}</Text>
          </View>
        </View>
        <Animated.View style={[st.center, { transform: [{ scale }] }]}>
          <Text style={st.msg}>{msg}</Text>
          <View style={{ width: tile * round.n + gap * (round.n - 1), flexDirection: 'row', flexWrap: 'wrap', gap }}>
            {Array.from({ length: round.n * round.n }, (_, i) => (
              <Pressable key={i} accessibilityRole="button" onPress={() => { fx.tap(); tap(i); }} disabled={phase !== 'recall' && phase !== 'fix'}
                style={[{ width: tile, height: tile, borderRadius: 14 }, tileStyle(i)]} />
            ))}
          </View>
          <Text style={st.hint}>{round.lit.length} tiles to remember</Text>
        </Animated.View>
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
  center: { alignItems: 'center', paddingTop: 12 },
  msg: { fontSize: 26, fontWeight: '900', color: colors.ink, textAlign: 'center', marginBottom: 16, paddingHorizontal: 16, minHeight: 64 },
  hint: { marginTop: 16, fontSize: 16, fontWeight: '700', color: colors.muted },
});
