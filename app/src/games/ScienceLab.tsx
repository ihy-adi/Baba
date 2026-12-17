import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Bar, Button, TopBar } from '../ui';
import { colors, radius } from '../theme';
import { TypeTheAnswer } from './Correction';
import { GameProps, nextLevel, useGameSession } from './useGameSession';

type SQ = { q: string; options: string[]; answer: string; level: number; skill: string; fact: string };
const B = 'sci.bio', P = 'sci.physics', C = 'sci.chem';
const mk = (skill: string, level: number, q: string, answer: string, wrong: string[], fact: string): SQ =>
  ({ skill, level, q, answer, options: [answer, ...wrong], fact });

const BANK: SQ[] = [
  mk(B, 1, 'What do plants need to grow?', 'Sunlight and water', ['Only candy', 'Loud music'], 'Plants use sunlight to make their own food. That is called photosynthesis!'),
  mk(P, 1, 'Which of these floats on water?', 'A wooden block', ['A rock', 'A coin'], 'Things float when they are lighter than the water they push aside.'),
  mk(P, 1, 'What does a magnet attract?', 'Iron', ['Wood', 'Paper', 'Plastic'], 'Magnets attract iron, nickel and cobalt.'),
  mk(C, 1, 'What does ice turn into when it melts?', 'Water', ['Steam', 'Sand', 'Milk'], 'Ice melts at 0°C (32°F).'),
  mk(B, 2, 'How many legs does an insect have?', '6', ['4', '8', '10'], 'Spiders have 8 legs, so they are not insects!'),
  mk(B, 2, 'Which part of a plant drinks water from the soil?', 'Roots', ['Leaves', 'Flowers', 'Petals'], 'Roots also hold the plant firmly in the ground.'),
  mk(B, 2, 'Which animal is a mammal?', 'Dolphin', ['Shark', 'Trout', 'Frog'], 'Dolphins breathe air and feed their babies milk.'),
  mk(B, 2, 'Which body part do we use for hearing?', 'Ears', ['Eyes', 'Nose', 'Elbows'], 'Your ears can even help you keep your balance.'),
  mk(C, 3, 'What do you get when water boils?', 'Steam', ['Ice', 'Snow', 'Mud'], 'Steam is water in its gas form, called water vapor.'),
  mk(B, 3, 'What does a caterpillar turn into?', 'A butterfly', ['A beetle', 'A bee', 'A bird'], 'The change is called metamorphosis.'),
  mk(P, 3, 'What gives us light during the day?', 'The Sun', ['The Moon', 'The stars', 'The clouds'], 'Sunlight takes about 8 minutes to reach Earth.'),
  mk(P, 3, 'What pulls things down to the ground?', 'Gravity', ['Wind', 'Shadows', 'Echoes'], 'Gravity keeps our feet on the ground and the Moon near Earth.'),
  mk(C, 4, 'What are the three common states of matter?', 'Solid, liquid, gas', ['Hot, cold, warm', 'Hard, soft, squishy', 'Ice, rain, snow'], 'Heating or cooling can change matter from one state to another.'),
  mk(C, 4, 'What is the chemical formula for water?', 'H2O', ['CO2', 'O2', 'NaCl'], 'H2O means 2 hydrogen atoms and 1 oxygen atom.'),
  mk(B, 4, 'What do plants make using sunlight?', 'Food (sugar)', ['Rocks', 'Plastic', 'Milk'], 'Plants also release oxygen that we breathe.'),
  mk(P, 4, 'How is gravity on the Moon compared with Earth?', 'Weaker', ['Stronger', 'The same', 'There is none'], 'Moon gravity is about one-sixth of Earth\'s, so astronauts bounce!'),
  mk(P, 5, 'What does a bulb need to light up in a simple circuit?', 'A complete loop with a battery', ['A gap in the wire', 'Only a switch', 'Just a bulb'], 'Electricity flows only around a closed loop.'),
  mk(P, 5, 'Which material is a good electrical conductor?', 'Copper', ['Rubber', 'Wood', 'Glass'], 'Wires are made of copper and wrapped in rubber or plastic to stay safe.'),
  mk(C, 5, 'At sea level, water boils at...', '100°C', ['50°C', '0°C', '10°C'], 'On a high mountain water boils at a lower temperature.'),
  mk(C, 6, 'Which gas makes up most of the air we breathe?', 'Nitrogen', ['Oxygen', 'Carbon dioxide', 'Hydrogen'], 'Air is about 78% nitrogen and 21% oxygen.'),
  mk(P, 6, 'What force slows down things that rub together?', 'Friction', ['Magnetism', 'Sound', 'Light'], 'Rubbing your hands together makes heat because of friction.'),
  mk(P, 6, 'Which is a renewable energy source?', 'Wind', ['Coal', 'Oil', 'Natural gas'], 'Wind, sunlight and water power never run out.'),
  mk(B, 6, 'What carries oxygen around in your blood?', 'Red blood cells', ['White blood cells', 'Bones', 'Hair'], 'Your body makes millions of new red blood cells every second.'),
  mk(P, 7, 'Newton\'s first law says a resting object...', 'Stays still unless a force acts on it', ['Always starts moving', 'Speeds up by itself', 'Floats away'], 'This idea is called inertia.'),
  mk(P, 7, 'Speed is equal to...', 'Distance divided by time', ['Time divided by distance', 'Distance times time', 'Mass times speed'], 'A car going 120 km in 2 hours moves at 60 km/h.'),
  mk(C, 7, 'Which particle in an atom has a positive charge?', 'Proton', ['Electron', 'Neutron', 'Photon'], 'Electrons are negative and neutrons have no charge.'),
  mk(C, 7, 'What is the chemical symbol for sodium?', 'Na', ['So', 'S', 'Sn'], 'Na comes from natrium, the Latin name for sodium.'),
  mk(P, 8, 'A car travels 150 km in 3 hours. What is its average speed?', '50 km/h', ['450 km/h', '30 km/h', '153 km/h'], 'Speed = 150 ÷ 3 = 50 km/h.'),
  mk(P, 8, 'Newton\'s second law is...', 'F = m × a', ['E = m × c²', 'V = I × R', 'P = F × d'], 'The same force makes a light object accelerate more than a heavy one.'),
  mk(P, 8, 'Newton\'s third law: every action has...', 'An equal and opposite reaction', ['A bigger reaction', 'No reaction', 'A slower reaction'], 'Rockets work by pushing gas down so they are pushed up.'),
  mk(C, 8, 'What is the chemical symbol for gold?', 'Au', ['Go', 'Gd', 'Ag'], 'Au comes from the Latin word aurum.'),
  mk(C, 8, 'What is the pH of pure water?', '7', ['1', '10', '14'], 'A pH of 7 is neutral. Lower is acidic and higher is basic.'),
  mk(C, 8, 'Lemon juice is an acid. Its pH is...', 'Below 7', ['Exactly 7', 'Above 7', 'Always 14'], 'Acids taste sour, but never taste unknown chemicals!'),
  mk(C, 9, 'Which of these is a chemical change?', 'Burning wood', ['Melting ice', 'Cutting paper', 'Boiling water'], 'In a chemical change new substances form, like ash and smoke.'),
  mk(C, 9, 'Which of these is a physical change?', 'Crumpling paper', ['Rusting iron', 'Baking a cake', 'Burning a candle'], 'A physical change alters shape or state, but not what the stuff is made of.'),
  mk(C, 9, 'How many protons does a carbon atom have?', '6', ['12', '4', '14'], 'The number of protons is the atomic number of an element.'),
  mk(P, 9, 'A stretched rubber band stores which energy?', 'Elastic potential energy', ['Kinetic energy', 'Nuclear energy', 'Sound energy'], 'Let go and the stored energy turns into motion!'),
  mk(C, 10, 'Which of these is a noble gas?', 'Neon', ['Oxygen', 'Chlorine', 'Nitrogen'], 'Noble gases barely react with anything. Neon glows in signs.'),
  mk(C, 10, 'A base turns red litmus paper...', 'Blue', ['Green', 'Yellow', 'It stays red'], 'Acids turn blue litmus paper red.'),
  mk(P, 10, 'What is the SI unit of force?', 'Newton', ['Joule', 'Watt', 'Pascal'], 'It is named after Sir Isaac Newton.'),
  mk(P, 10, 'Ohm\'s law links voltage, current and resistance as...', 'V = I × R', ['V = I ÷ R', 'V = R ÷ I', 'V = I + R'], 'Resistance is measured in ohms.'),
];

const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = rnd(0, i); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const PRAISE = ['Great job!', 'Super scientist!', 'You got it!', 'Brilliant!'];
const BTN = [colors.primary, colors.sky, colors.grape, colors.sun];

function pickQ(level: number, used: Set<number>): { idx: number; options: string[] } {
  let pool = BANK.map((_, i) => i).filter((i) => !used.has(i));
  if (!pool.length) { used.clear(); pool = BANK.map((_, i) => i); }
  const idx = pool.map((i) => ({ i, d: Math.abs(BANK[i].level - level) + Math.random() * 0.9 })).sort((a, b) => a.d - b.d)[0].i;
  used.add(idx);
  return { idx, options: shuffle(BANK[idx].options) };
}

export default function ScienceLab(props: GameProps) {
  const { competition, onQuit } = props;
  const { markShown, record, finish } = useGameSession();
  const propsRef = useRef(props); propsRef.current = props;
  const total = 8;
  const used = useRef(new Set<number>());
  const g = useRef({ level: props.level, right: 0, wrong: 0, streak: 0, score: 0, done: 0, over: false });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const scale = useRef(new Animated.Value(1)).current;
  const [cur, setCur] = useState(() => pickQ(props.level, used.current));
  const [picked, setPicked] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [hud, setHud] = useState({ score: 0, streak: 0, done: 0 });
  const [timeLeft, setTimeLeft] = useState(60);
  const q = BANK[cur.idx];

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
  useEffect(() => { markShown(); }, [cur, markShown]);

  const advance = () => {
    const s = g.current;
    if (s.over) return;
    if (!competition && s.done >= total) { endGame(); return; }
    const nl = nextLevel(s.level, s.right, s.wrong);
    if (nl !== s.level) { s.level = nl; s.right = 0; s.wrong = 0; }
    setCur(pickQ(s.level, used.current)); setPicked(null); setMsg('');
  };

  const pick = (opt: string) => {
    const s = g.current;
    if (picked !== null || s.over) return;
    const ok = opt === q.answer;
    record(q.skill, q.level, ok);
    s.done += 1;
    if (ok) {
      s.streak += 1; s.right += 1; s.wrong = 0; s.score += 10 + Math.min(s.streak - 1, 5) * 2;
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.1, duration: 120, useNativeDriver: false }),
        Animated.spring(scale, { toValue: 1, useNativeDriver: false }),
      ]).start();
    } else { s.streak = 0; s.wrong += 1; s.right = 0; }
    setPicked(opt);
    setMsg(ok ? PRAISE[rnd(0, PRAISE.length - 1)] : `Nice try—it was ${q.answer}`);
    setHud({ score: s.score, streak: s.streak, done: s.done });
    if (competition && ok) timers.current.push(setTimeout(advance, 1200));
  };

  const wrongPick = picked !== null && picked !== q.answer;

  return (
    <View style={st.root}>
      <View style={st.col}>
        <TopBar title="Science lab" onBack={onQuit} right={<Text style={st.score}>⭐ {hud.score}</Text>} />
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
            <TypeTheAnswer answer={q.answer} question={q.q} explanation={`💡 Did you know? ${q.fact}`} onDone={advance} />
          ) : cur.options.map((o, i) => {
            const state = picked === null ? 'idle' : o === q.answer ? 'right' : o === picked ? 'wrong' : 'dim';
            const bg = state === 'right' ? colors.mint : state === 'wrong' ? colors.coral : BTN[i % 4];
            return (
              <Pressable key={o} accessibilityRole="button" onPress={() => pick(o)}
                style={({ pressed }) => [st.opt, { backgroundColor: bg, opacity: state === 'dim' ? 0.4 : pressed ? 0.85 : 1 }]}>
                <Text style={st.optText}>{o}</Text>
              </Pressable>
            );
          })}
          {picked !== null && !wrongPick && (
            <View style={st.factBox}>
              <Text style={[st.msg, { color: picked === q.answer ? colors.mint : colors.primary }]}>{msg}</Text>
              <Text style={st.fact}>💡 Did you know? {q.fact}</Text>
              {!competition && <Button title={g.current.done >= total ? 'Finish' : 'Next'} onPress={advance} color={colors.primary} style={{ marginTop: 12, minHeight: 64 }} />}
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
  body: { padding: 16, paddingBottom: 40, gap: 12 },
  qCard: { backgroundColor: colors.card, borderRadius: radius, padding: 20, minHeight: 110, justifyContent: 'center' },
  qText: { fontSize: 26, fontWeight: '900', color: colors.ink, textAlign: 'center' },
  opt: { minHeight: 64, borderRadius: radius, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  optText: { fontSize: 22, fontWeight: '800', color: '#fff', textAlign: 'center' },
  factBox: { backgroundColor: colors.primarySoft, borderRadius: radius, padding: 16, marginTop: 4 },
  msg: { fontSize: 22, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  fact: { fontSize: 17, fontWeight: '600', color: colors.ink, textAlign: 'center' },
});
