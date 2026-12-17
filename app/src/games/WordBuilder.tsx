import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { fx } from '../feedback';
import { Bar, TopBar } from '../ui';
import { colors, radius } from '../theme';
import { TypeTheAnswer } from './Correction';
import { GameProps, nextLevel, useGameSession } from './useGameSession';

const SKILL = 'read.spell';
const RAW = [
  ['cat 🐱', 'dog 🐶', 'sun ☀️', 'bus 🚌', 'hat 🎩', 'pig 🐷', 'cup ☕', 'bed 🛏️'],
  ['fish 🐟', 'frog 🐸', 'star ⭐', 'cake 🎂', 'apple 🍎', 'train 🚆', 'house 🏠'],
  ['rocket 🚀', 'planet 🪐', 'rainbow 🌈', 'dolphin 🐬', 'giraffe 🦒', 'volcano 🌋', 'umbrella ☂️'],
];
const BANK = RAW.map((band) => band.map((s) => { const [w, e] = s.split(' '); return { w, e }; }));
const PRAISE = ['Great job!', 'You spelled it!', 'Awesome!', 'Super speller!'];
const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = rnd(0, i); [r[i], r[j]] = [r[j], r[i]]; } return r; };

type Tile = { id: number; ch: string };
type Word = { w: string; e: string; tiles: Tile[]; level: number };

function newWord(level: number, used: Set<string>): Word {
  const band = BANK[level <= 3 ? 0 : level <= 6 ? 1 : 2];
  let pool = band.filter((x) => !used.has(x.w));
  if (!pool.length) { band.forEach((x) => used.delete(x.w)); pool = band; }
  const pick = pool[rnd(0, pool.length - 1)];
  used.add(pick.w);
  const letters = pick.w.split('');
  const nDecoy = level >= 8 ? 2 : level >= 5 ? 1 : 0;
  const abc = 'abcdefghijklmnopqrstuvwxyz'.split('').filter((c) => !letters.includes(c));
  letters.push(...shuffle(abc).slice(0, nDecoy));
  return { w: pick.w, e: pick.e, level, tiles: shuffle(letters).map((ch, id) => ({ id, ch })) };
}

export default function WordBuilder(props: GameProps) {
  const { competition, onQuit } = props;
  const { markShown, record, finish } = useGameSession();
  const { width } = useWindowDimensions();
  const propsRef = useRef(props); propsRef.current = props;
  const total = 8;
  const used = useRef(new Set<string>());
  const g = useRef({ level: props.level, right: 0, wrong: 0, streak: 0, score: 0, done: 0, over: false });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const scale = useRef(new Animated.Value(1)).current;
  const [word, setWord] = useState<Word>(() => newWord(props.level, used.current));
  const [slots, setSlots] = useState<(number | null)[]>(() => Array(word.w.length).fill(null));
  const [result, setResult] = useState<'ok' | 'bad' | null>(null);
  const [msg, setMsg] = useState('Tap the letters in order!');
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
  useEffect(() => { markShown(); }, [word, markShown]);

  const check = (ns: (number | null)[]) => {
    const s = g.current;
    const guess = ns.map((id) => word.tiles.find((t) => t.id === id)?.ch ?? '').join('');
    const ok = guess === word.w;
    record(SKILL, word.level, ok);
    s.done += 1;
    if (ok) {
      s.streak += 1; s.right += 1; s.wrong = 0; s.score += 10 + Math.min(s.streak - 1, 5) * 2;
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.15, duration: 120, useNativeDriver: false }),
        Animated.spring(scale, { toValue: 1, useNativeDriver: false }),
      ]).start();
    } else { s.streak = 0; s.wrong += 1; s.right = 0; }
    setResult(ok ? 'ok' : 'bad');
    setMsg(ok ? PRAISE[rnd(0, PRAISE.length - 1)] : 'Nice try!');
    setHud({ score: s.score, streak: s.streak, done: s.done });
    // Wrong spellings wait for the child to type the word (TypeTheAnswer -> advance).
    if (ok) timers.current.push(setTimeout(advance, 900));
  };

  const advance = () => {
    const s = g.current;
    if (s.over) return;
    if (!competition && s.done >= total) { endGame(); return; }
    const nl = nextLevel(s.level, s.right, s.wrong);
    if (nl !== s.level) { s.level = nl; s.right = 0; s.wrong = 0; }
    const w = newWord(s.level, used.current);
    setWord(w); setSlots(Array(w.w.length).fill(null)); setResult(null); setMsg('Tap the letters in order!');
  };

  const tapTile = (id: number) => {
    if (result || slots.includes(id)) return;
    const idx = slots.indexOf(null); if (idx < 0) return;
    const ns = [...slots]; ns[idx] = id; setSlots(ns);
    if (ns.every((x) => x !== null)) check(ns);
  };
  const tapSlot = (i: number) => {
    if (result || slots[i] === null) return;
    const ns = [...slots]; ns[i] = null; setSlots(ns);
  };

  const avail = Math.min(width, 640) - 32;
  const slotW = Math.min(64, Math.floor((avail - 8 * (word.w.length - 1)) / word.w.length));
  const slotColor = result === 'ok' ? colors.mint : result === 'bad' ? colors.coral : colors.primarySoft;

  return (
    <View style={st.root}>
      <View style={st.col}>
        <TopBar title="Word builder" onBack={onQuit} right={<Text style={st.score}>⭐ {hud.score}</Text>} />
        <View style={st.hud}>
          <Bar value={competition ? timeLeft : hud.done} max={competition ? 60 : total} color={competition ? colors.coral : colors.mint} height={12} />
          <View style={st.row}>
            <Text style={st.small}>{competition ? `⏱ ${Math.max(0, timeLeft)}s left` : `${hud.done}/${total} words`}</Text>
            <Text style={st.small}>🔥 Streak {hud.streak}</Text>
          </View>
        </View>
        <ScrollView contentContainerStyle={st.body}>
          <Animated.Text style={[st.emoji, { transform: [{ scale }] }]}>{word.e}</Animated.Text>
          <View style={st.slots}>
            {slots.map((id, i) => (
              <Pressable key={i} accessibilityRole="button" onPress={() => { fx.tap(); tapSlot(i); }}
                style={[st.slot, { width: slotW, backgroundColor: slotColor, borderColor: id === null ? colors.primary : slotColor }]}>
                <Text style={st.letter}>{id === null ? '' : word.tiles.find((t) => t.id === id)?.ch.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[st.msg, { color: result === 'ok' ? colors.mint : colors.primary }]}>{msg}</Text>
          {result === 'bad' ? (
            <View style={{ alignSelf: 'stretch' }}>
              <TypeTheAnswer answer={word.w.toUpperCase()} question={`Spell ${word.e}`} onDone={advance} />
            </View>
          ) : (
          <View style={st.tiles}>
            {word.tiles.map((t) => {
              const usedUp = slots.includes(t.id);
              return (
                <Pressable key={t.id} accessibilityRole="button" onPress={() => { fx.tap(); tapTile(t.id); }} disabled={usedUp || !!result}
                  style={({ pressed }) => [st.tile, { opacity: usedUp ? 0.25 : pressed ? 0.8 : 1 }]}>
                  <Text style={st.tileText}>{t.ch.toUpperCase()}</Text>
                </Pressable>
              );
            })}
          </View>
          )}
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
  body: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  emoji: { fontSize: 96, lineHeight: 116, textAlign: 'center' },
  slots: { flexDirection: 'row', gap: 8, marginTop: 12, justifyContent: 'center' },
  slot: { height: 64, borderRadius: 14, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  letter: { fontSize: 32, fontWeight: '900', color: colors.ink },
  msg: { fontSize: 22, fontWeight: '800', textAlign: 'center', marginVertical: 18, minHeight: 30 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  tile: { width: 64, height: 64, borderRadius: radius, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontSize: 30, fontWeight: '900', color: '#fff' },
});
