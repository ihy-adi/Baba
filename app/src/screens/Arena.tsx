import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { api } from '../api';
import { useSession } from '../session';
import { Bar, Button, Card, H1, H2, Loading, Muted, Pill, Screen, TopBar } from '../ui';
import { colors, radius } from '../theme';
import { fx } from '../feedback';
import { nextLevel, useGameSession } from '../games/useGameSession';
import { TypeTheAnswer } from '../games/Correction';
import { makeQuestion, MathQuestion } from '../games/mathQuestions';
import { RaceTrack } from '../games/RaceTrack';
import { Confetti, PopIn } from '../Celebration';

type GameId = 'balloon' | 'dragon';
type Side = { nickname: string; avatar: string; trophies: number; score: number; tier?: { name: string; emoji: string; next: number | null }; isBot?: boolean };
type MatchView = {
  id: number; code: string | null; mode: 'random' | 'friend'; game: GameId; target: number; now: number;
  status: 'waiting' | 'countdown' | 'live' | 'done' | 'cancelled'; startsAt: number | null;
  me: Side; opponent: Side | null; result: 'win' | 'lose' | 'draw' | null; trophyDelta: number | null;
};
type Phase = 'waiting' | 'countdown' | 'race' | 'result';

const GAMES: { id: GameId; emoji: string; title: string; blurb: string; color: string }[] = [
  { id: 'balloon', emoji: '🎈', title: 'Balloon Race', blurb: 'Every right answer lifts your balloon. First to the top wins!', color: colors.sky },
  { id: 'dragon', emoji: '🐉', title: 'Dragon Dash', blurb: 'Solve fast to outrun the dragon and reach the castle first!', color: colors.coral },
];
const TIERS = [
  { name: 'Bronze', emoji: '🥉', from: 0 }, { name: 'Silver', emoji: '🥈', from: 100 },
  { name: 'Gold', emoji: '🥇', from: 300 }, { name: 'Diamond', emoji: '💎', from: 600 },
];
const tierFloor = (name?: string) => TIERS.find((t) => t.name === name)?.from ?? 0;
const OPTION_COLORS = [colors.primary, colors.coral, colors.mint, colors.grape];
const DRAGON_MS = 6000;

/* ---------------------------------------------------------------- Arena (lobby + match host) */

export default function Arena({ go, back }: { go: (r: any) => void; back: () => void }) {
  const [run, setRun] = useState<{ key: number; initial: MatchView } | null>(null);
  const keyRef = useRef(0);
  const start = (initial: MatchView) => { keyRef.current += 1; setRun({ key: keyRef.current, initial }); };
  if (run) return <Match key={run.key} initial={run.initial} onExit={() => setRun(null)} onRematch={start} />;
  return <Lobby back={back} onStart={start} />;
}

/* ---------------------------------------------------------------- Lobby */

function Lobby({ back, onStart }: { back: () => void; onStart: (m: MatchView) => void }) {
  const { childToken: token } = useSession();
  const [game, setGame] = useState<GameId>('balloon');
  const [me, setMe] = useState<any>(null);
  const [board, setBoard] = useState<any[] | null>(null);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => {
    api('/arena/me', { token }).then((d) => alive.current && setMe(d)).catch(() => {});
    api('/arena/leaderboard', { token }).then((d) => alive.current && setBoard(d)).catch(() => alive.current && setBoard([]));
  }, [token]);

  const begin = async (path: string, body: any) => {
    if (busy) return;
    setBusy(true); setErr('');
    try {
      const m = await api<MatchView>(path, { token, body });
      if (alive.current) onStart(m);
    } catch (e: any) { if (alive.current) setErr(e.message || 'Something went wrong. Try again!'); }
    finally { if (alive.current) setBusy(false); }
  };

  const tier = me?.tier;
  return (
    <Screen>
      <TopBar title="⚔️ Arena" onBack={back} />
      <View style={styles.col}>
        <Card style={{ backgroundColor: colors.primary, marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: 46, marginRight: 12 }}>{tier?.emoji ?? '🏆'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontSize: 28, fontWeight: '900' }}>🏆 {me ? me.trophies : '…'}</Text>
              <Text style={{ color: '#ffffffcc', fontSize: 15, fontWeight: '700' }}>{tier ? `${tier.name} league` : 'Loading…'}{me ? ` · ${me.wins} wins` : ''}</Text>
            </View>
          </View>
        </Card>

        <H2>Choose your game</H2>
        {GAMES.map((g) => {
          const on = game === g.id;
          return (
            <Pressable key={g.id} onPress={() => { fx.tap(); setGame(g.id); }} accessibilityRole="button"
              style={[styles.gameCard, { borderColor: on ? g.color : 'transparent', backgroundColor: on ? g.color + '22' : '#fff' }]}>
              <Text style={{ fontSize: 44, marginRight: 12 }}>{g.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.gameTitle}>{g.title}</Text>
                <Muted style={{ fontSize: 14 }}>{g.blurb}</Muted>
              </View>
              <Text style={{ fontSize: 24 }}>{on ? '✅' : '⚪'}</Text>
            </Pressable>
          );
        })}

        <Button title="⚡ Quick match" color={colors.mint} disabled={busy} style={styles.big} onPress={() => begin('/arena/random', { game })} />
        <Button title="👫 Play a friend" color={colors.primary} disabled={busy} style={{ ...styles.big, marginTop: 10 }} onPress={() => begin('/arena/friend', { game })} />
        <Button title={joining ? 'Hide code box' : '🔑 Join with code'} color={colors.sun} disabled={busy} style={{ ...styles.big, marginTop: 10 }} onPress={() => { setJoining(!joining); setErr(''); }} />
        {joining ? (
          <Card style={{ marginTop: 10 }}>
            <Muted>Type your friend's 6-letter code</Muted>
            <TextInput value={code} onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} autoCapitalize="characters" autoCorrect={false}
              placeholder="ABC123" placeholderTextColor="#C9CBE0" maxLength={6} accessibilityLabel="Friend code" style={styles.codeInput}
              onSubmitEditing={() => code.length === 6 && begin('/arena/join', { code })} />
            <Button title="Join!" color={colors.mint} disabled={busy || code.length < 6} style={{ minHeight: 56 }} onPress={() => begin('/arena/join', { code })} />
          </Card>
        ) : null}
        {err ? <Text style={styles.err}>{err}</Text> : null}
        {busy ? <Loading /> : null}

        <H2 style={{ marginTop: 22 }}>Trophy leagues</H2>
        <Card>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            {TIERS.map((t) => (
              <View key={t.name} style={[styles.tier, tier?.name === t.name && { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
                <Text style={{ fontSize: 28 }}>{t.emoji}</Text>
                <Text style={{ fontWeight: '800', color: colors.ink }}>{t.name}</Text>
                <Muted style={{ fontSize: 12 }}>{t.from}+</Muted>
              </View>
            ))}
          </View>
          <Muted style={{ marginTop: 10, textAlign: 'center' }}>Win +25 🏆 · Lose −10 🏆</Muted>
        </Card>

        <H2 style={{ marginTop: 22 }}>🏅 Top players</H2>
        <Card>
          {board === null ? <Loading /> : board.length === 0 ? <Muted>No players yet. Be the first!</Muted> : board.slice(0, 10).map((r) => (
            <View key={r.id} style={[styles.row, r.isMe && { backgroundColor: '#FFF1C9', borderRadius: 12 }]}>
              <Text style={styles.rank}>{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</Text>
              <Text style={{ fontSize: 24, marginRight: 8 }}>{r.avatar}</Text>
              <Text style={[styles.rowName, r.isMe && { fontWeight: '900' }]} numberOfLines={1}>{r.nickname}{r.isMe ? ' (you)' : ''}</Text>
              <Text style={styles.rowVal}>{r.tier?.emoji} {r.trophies}</Text>
            </View>
          ))}
        </Card>

        {me?.recent?.length ? (
          <>
            <H2 style={{ marginTop: 22 }}>Recent matches</H2>
            <Card>
              {me.recent.map((m: any) => (
                <View key={m.id} style={styles.row}>
                  <Text style={{ fontSize: 22, marginRight: 8 }}>{m.game === 'dragon' ? '🐉' : '🎈'}</Text>
                  <Text style={{ fontSize: 22, marginRight: 8 }}>{m.avatar}</Text>
                  <Text style={styles.rowName} numberOfLines={1}>vs {m.opponent}</Text>
                  <Text style={[styles.rowVal, { color: m.result === 'win' ? colors.mint : m.result === 'lose' ? colors.coral : colors.muted }]}>
                    {m.result === 'win' ? 'Win' : m.result === 'lose' ? 'Close one' : 'Draw'} {m.delta ? (m.delta > 0 ? `+${m.delta}` : `−${Math.abs(m.delta)}`) : ''}
                  </Text>
                </View>
              ))}
            </Card>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

/* ---------------------------------------------------------------- Match (waiting, countdown, race, result) */

function phaseFor(m: MatchView): Phase | 'cancelled' {
  if (m.status === 'cancelled') return 'cancelled';
  if (m.status === 'done') return 'result';
  if (m.status === 'waiting') return 'waiting';
  return 'countdown';
}

function Match({ initial, onExit, onRematch }: { initial: MatchView; onExit: () => void; onRematch: (m: MatchView) => void }) {
  const { childToken: token } = useSession();
  const { markShown, record, finish } = useGameSession();
  const first = phaseFor(initial);

  const [match, setMatch] = useState<MatchView>(initial);
  const [phase, setPhase] = useState<Phase>(first === 'cancelled' ? 'waiting' : first);
  const [count, setCount] = useState(3);
  const [q, setQ] = useState<MathQuestion | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [correcting, setCorrecting] = useState(false);
  const [score, setScore] = useState(0);
  const [pressure, setPressure] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const phaseRef = useRef<Phase>(phase);
  const matchRef = useRef(match);
  const offset = useRef(initial.now - Date.now());
  const level = useRef(3);
  const streakR = useRef(0);
  const streakW = useRef(0);
  const scoreRef = useRef(0);
  const lock = useRef(false);
  const pressureStart = useRef(Date.now());
  const posted = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const alive = useRef(true);
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  const setPh = (p: Phase) => { phaseRef.current = p; setPhase(p); };
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(() => { if (alive.current) fn(); }, ms)); };

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; timers.current.forEach(clearTimeout); };
  }, []);

  // Adaptive starting level from the server.
  useEffect(() => {
    api<{ level: number }>('/adaptive/math.add', { token }).then((d) => { if (d?.level) level.current = d.level; }).catch(() => {});
  }, [token]);

  const apply = useCallback((m: MatchView) => {
    if (!alive.current) return;
    offset.current = m.now - Date.now();
    matchRef.current = m;
    setMatch(m);
    const next = phaseFor(m);
    const cur = phaseRef.current;
    if (next === 'cancelled') { if (cur !== 'result') exitRef.current(); return; }
    if (cur === 'result') return;
    if (next === 'result') { setPh('result'); return; }
    if (cur === 'waiting' && next === 'countdown') setPh('countdown');
  }, []);

  // Poll the match once a second while it's in progress.
  useEffect(() => {
    if (phase === 'result') return;
    const id = setInterval(() => {
      api<MatchView>(`/arena/${matchRef.current.id}`, { token }).then(apply).catch(() => {});
      const m = matchRef.current;
      // Safety net: re-send the final score if the first report got lost.
      if (scoreRef.current >= m.target && m.status !== 'done') {
        api<MatchView>(`/arena/${m.id}/progress`, { token, body: { score: scoreRef.current } }).then(apply).catch(() => {});
      }
    }, 1000);
    return () => clearInterval(id);
  }, [phase, token, apply]);

  const nextQuestion = useCallback(() => {
    lock.current = false;
    setPicked(null);
    setCorrecting(false);
    setQ(makeQuestion(level.current));
    pressureStart.current = Date.now();
    setPressure(0);
    markShown();
  }, [markShown]);

  const startRace = useCallback(() => {
    if (phaseRef.current !== 'countdown') return;
    setPh('race');
    nextQuestion();
  }, [nextQuestion]);

  // Countdown from the server's clock.
  useEffect(() => {
    if (phase !== 'countdown') return;
    const tick = () => {
      const startsAt = matchRef.current.startsAt;
      if (!startsAt) return;
      const left = startsAt - (Date.now() + offset.current);
      if (left <= 0) startRace();
      else setCount(Math.min(3, Math.ceil(left / 1000)));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [phase, startRace]);

  // Dragon pressure: rises over ~6s without a correct answer.
  const frozen = correcting || scoreRef.current >= match.target;
  useEffect(() => {
    if (phase !== 'race' || match.game !== 'dragon' || frozen) return;
    const id = setInterval(() => setPressure(Math.min(1, (Date.now() - pressureStart.current) / DRAGON_MS)), 150);
    return () => clearInterval(id);
  }, [phase, match.game, frozen]);

  const report = (s: number) => {
    api<MatchView>(`/arena/${matchRef.current.id}/progress`, { token, body: { score: s } }).then(apply).catch(() => {});
  };

  const onPick = (opt: number) => {
    if (!q || lock.current || phaseRef.current !== 'race') return;
    lock.current = true;
    setPicked(opt);
    const ok = opt === q.answer;
    record(q.skill, level.current, ok);
    if (ok) { streakR.current += 1; streakW.current = 0; } else { streakW.current += 1; streakR.current = 0; }
    const nl = nextLevel(level.current, streakR.current, streakW.current);
    if (nl !== level.current) { level.current = nl; streakR.current = 0; streakW.current = 0; }
    if (ok) {
      const s = scoreRef.current + 1;
      scoreRef.current = s;
      setScore(s);
      pressureStart.current = Date.now();
      setPressure(0);
      report(s);
      if (s < matchRef.current.target) later(nextQuestion, 450);
    } else {
      later(() => setCorrecting(true), 500);
    }
  };

  // Result: tell the parent-facing sessions API once.
  useEffect(() => {
    if (phase !== 'result' || posted.current) return;
    posted.current = true;
    if (matchRef.current.result === 'win') fx.finish();
    const myFinal = Math.max(scoreRef.current, matchRef.current.me.score);
    api('/sessions', { token, body: { gameSlug: 'number-ninja', ...finish(myFinal) } }).catch(() => {});
  }, [phase, token, finish]);

  const leave = () => {
    if (phaseRef.current === 'waiting') api(`/arena/${matchRef.current.id}/leave`, { token, method: 'POST', body: {} }).catch(() => {});
    onExit();
  };

  const rematch = async () => {
    if (busy) return;
    setBusy(true); setErr('');
    try {
      const m = await api<MatchView>(match.mode === 'friend' ? '/arena/friend' : '/arena/random', { token, body: { game: match.game } });
      if (alive.current) onRematch(m);
    } catch (e: any) { if (alive.current) { setErr(e.message || 'Could not start a rematch'); setBusy(false); } }
  };

  const botInstead = async () => {
    if (busy) return;
    setBusy(true); setErr('');
    try { apply(await api<MatchView>(`/arena/${match.id}/bot`, { token, body: {} })); }
    catch (e: any) { if (alive.current) setErr(e.message || 'Could not start'); }
    finally { if (alive.current) setBusy(false); }
  };

  const opp = match.opponent;
  const title = phase === 'race' ? (match.game === 'dragon' ? '🐉 Dragon Dash' : '🎈 Balloon Race') : '⚔️ Arena';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <Screen bg={colors.bg}>
      <TopBar title={title} onBack={leave} />
      <View style={styles.col}>
        {phase === 'waiting' ? <Waiting match={match} busy={busy} err={err} onBot={botInstead} onCancel={leave} /> : null}
        {phase === 'countdown' ? <Versus match={match} count={count} /> : null}
        {phase === 'race' ? (
          <>
            <RaceTrack skin={match.game} myScore={score} oppScore={opp?.score ?? 0} target={match.target}
              myAvatar={match.me.avatar} oppAvatar={opp?.avatar ?? '❓'} myName={match.me.nickname} oppName={opp?.nickname ?? 'Opponent'}
              dragonPressure={match.game === 'dragon' ? pressure : 0} />
            <View style={{ marginTop: 14 }}>
              {score >= match.target ? (
                <Card style={{ alignItems: 'center' }}><Text style={{ fontSize: 40 }}>🏁</Text><H2>You made it! Finishing…</H2></Card>
              ) : correcting && q ? (
                <TypeTheAnswer answer={String(q.answer)} question={q.text.replace('= ?', '')} onDone={nextQuestion} />
              ) : q ? (
                <Question q={q} picked={picked} onPick={onPick} />
              ) : null}
            </View>
          </>
        ) : null}
        {phase === 'result' ? <PopIn><Result match={match} busy={busy} err={err} onRematch={rematch} onExit={onExit} /></PopIn> : null}
      </View>
    </Screen>
    {phase === 'result' && match.result !== 'lose' ? <Confetti count={match.result === 'win' ? 120 : 50} /> : null}
    </View>
  );
}

/* ---------------------------------------------------------------- Pieces */

function Pulse({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(v, { toValue: 0, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
    ]));
    a.start();
    return () => a.stop();
  }, [v]);
  return <Animated.View style={{ transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.15] }) }] }}>{children}</Animated.View>;
}

function Dots() {
  const [n, setN] = useState(0);
  useEffect(() => { const id = setInterval(() => setN((x) => (x + 1) % 4), 450); return () => clearInterval(id); }, []);
  return <Text style={{ fontSize: 24, fontWeight: '900', color: colors.ink }}>{'.'.repeat(n)}</Text>;
}

function Waiting({ match, busy, err, onBot, onCancel }: { match: MatchView; busy: boolean; err: string; onBot: () => void; onCancel: () => void }) {
  const friend = match.mode === 'friend';
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
      <Pulse><Text style={{ fontSize: 64 }}>{friend ? '👫' : '🔍'}</Text></Pulse>
      {friend ? (
        <>
          <H2 style={{ marginTop: 14 }}>Waiting for your friend…</H2>
          <Muted>Share this code with them:</Muted>
          <Text selectable style={styles.bigCode}>{match.code}</Text>
          <Muted style={{ textAlign: 'center' }}>They tap “Join with code” in the Arena.</Muted>
        </>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 14 }}>
          <H2 style={{ marginBottom: 0 }}>Finding a player</H2><View style={{ width: 22 }}><Dots /></View>
        </View>
      )}
      {err ? <Text style={styles.err}>{err}</Text> : null}
      {friend ? <Button title="🤖 Play a bot instead" color={colors.sun} disabled={busy} style={{ ...styles.big, marginTop: 18, alignSelf: 'stretch' }} onPress={onBot} /> : null}
      <Button title="Cancel" color={colors.muted} style={{ ...styles.big, marginTop: 10, alignSelf: 'stretch' }} onPress={onCancel} />
    </Card>
  );
}

function Fighter({ s }: { s: Side }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <View style={styles.vsAvatar}><Text style={{ fontSize: 44 }}>{s.avatar}</Text></View>
      <Text style={styles.vsName} numberOfLines={1}>{s.nickname}</Text>
      <Muted style={{ fontSize: 13 }}>🏆 {s.trophies}</Muted>
    </View>
  );
}

function Versus({ match, count }: { match: MatchView; count: number }) {
  const { width } = useWindowDimensions();
  const g = GAMES.find((x) => x.id === match.game)!;
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
      <Text style={{ fontSize: 16, fontWeight: '800', color: colors.muted }}>{g.emoji} {g.title}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14, width: '100%' }}>
        <Fighter s={match.me} />
        <Text style={{ fontSize: width < 400 ? 30 : 38, fontWeight: '900', color: colors.coral }}>VS</Text>
        {match.opponent ? <Fighter s={match.opponent} /> : <View style={{ flex: 1 }} />}
      </View>
      <Pulse><Text key={count} style={styles.count}>{count}</Text></Pulse>
      <Muted>First to {match.target} right answers wins!</Muted>
    </Card>
  );
}

function Question({ q, picked, onPick }: { q: MathQuestion; picked: number | null; onPick: (n: number) => void }) {
  return (
    <View>
      <Card style={{ alignItems: 'center', paddingVertical: 22, marginBottom: 12 }}>
        <Text style={styles.qText} adjustsFontSizeToFit>{q.text}</Text>
      </Card>
      <View style={styles.grid}>
        {q.options.map((o, i) => {
          const done = picked !== null;
          const isRight = o === q.answer;
          const bg = !done ? OPTION_COLORS[i % 4] : isRight && picked === o ? colors.mint : picked === o ? colors.coral : OPTION_COLORS[i % 4];
          return (
            <Pressable key={`${q.text}-${o}`} accessibilityRole="button" onPress={() => { if (!done) { fx.tap(); onPick(o); } }}
              style={({ pressed }) => [styles.opt, { backgroundColor: bg, opacity: done && picked !== o ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
              <Text style={styles.optText}>{o}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Result({ match, busy, err, onRematch, onExit }: { match: MatchView; busy: boolean; err: string; onRematch: () => void; onExit: () => void }) {
  const r = match.result;
  const win = r === 'win', draw = r === 'draw';
  const tier = match.me.tier;
  const from = tierFloor(tier?.name);
  const span = tier?.next ? tier.next - from : 1;
  const nextTier = tier?.next ? TIERS.find((t) => t.from === tier.next) : null;
  const delta = match.trophyDelta ?? 0;
  const color = win ? colors.mint : draw ? colors.sun : colors.primary;
  const pop = useRef(new Animated.Value(0.6)).current;
  useEffect(() => { Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: Platform.OS !== 'web' }).start(); }, [pop]);
  return (
    <Animated.View style={{ transform: [{ scale: pop }] }}>
      <Card style={{ alignItems: 'center', paddingVertical: 28, borderWidth: 4, borderColor: color }}>
        <Text style={{ fontSize: 72 }}>{win ? '🏆' : draw ? '🤝' : '💪'}</Text>
        <H1 style={{ textAlign: 'center', marginTop: 6 }}>{win ? '🏆 Victory! +25 trophies' : draw ? "It's a draw! 🤝" : `So close! ${delta < 0 ? `−${Math.abs(delta)}` : '−10'} trophies. Rematch?`}</H1>
        <Muted style={{ textAlign: 'center', marginTop: 6 }}>
          {win ? 'Amazing maths! You crossed the line first.' : draw ? 'You were perfectly matched.' : 'Every race makes you faster. You can do it!'}
        </Muted>
        <View style={{ flexDirection: 'row', marginTop: 18, width: '100%' }}>
          <Fighter s={{ ...match.me, trophies: match.me.trophies }} />
          <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 26, fontWeight: '900', color: colors.ink }}>{match.me.score} – {match.opponent?.score ?? 0}</Text>
          </View>
          {match.opponent ? <Fighter s={match.opponent} /> : <View style={{ flex: 1 }} />}
        </View>
        {match.opponent?.isBot ? <Pill label="🤖 practice bot" color={colors.muted} /> : null}
        <View style={{ width: '100%', marginTop: 16 }}>
          <Text style={{ fontWeight: '800', color: colors.ink, marginBottom: 6 }}>{tier?.emoji} {tier?.name} · 🏆 {match.me.trophies}</Text>
          {tier?.next ? (
            <>
              <Bar value={match.me.trophies - from} max={span} color={colors.sun} height={16} />
              <Muted style={{ fontSize: 13, marginTop: 4 }}>{tier.next - match.me.trophies} more trophies to {nextTier?.emoji} {nextTier?.name}</Muted>
            </>
          ) : <Muted>You're in the top league! 💎</Muted>}
        </View>
      </Card>
      {err ? <Text style={styles.err}>{err}</Text> : null}
      <Button title="🔁 Rematch" color={colors.mint} disabled={busy} style={{ ...styles.big, marginTop: 14 }} onPress={onRematch} />
      <Button title="Back to Arena" color={colors.primary} style={{ ...styles.big, marginTop: 10 }} onPress={onExit} />
    </Animated.View>
  );
}

/* ---------------------------------------------------------------- Styles */

const styles = StyleSheet.create({
  col: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  big: { minHeight: 60 },
  gameCard: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: radius, borderWidth: 3, marginBottom: 10 },
  gameTitle: { fontSize: 20, fontWeight: '900', color: colors.ink },
  codeInput: { borderWidth: 3, borderColor: colors.primary, borderRadius: 16, padding: 12, fontSize: 32, fontWeight: '900', textAlign: 'center', letterSpacing: 6, color: colors.ink, backgroundColor: colors.primarySoft, marginVertical: 10 },
  bigCode: { fontSize: 54, fontWeight: '900', letterSpacing: 8, color: colors.primary, marginVertical: 10, backgroundColor: colors.primarySoft, paddingHorizontal: 18, borderRadius: 16, overflow: 'hidden' },
  err: { color: colors.coral, fontWeight: '800', fontSize: 15, textAlign: 'center', marginTop: 10 },
  tier: { width: '23%', minWidth: 70, alignItems: 'center', paddingVertical: 8, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 6, minHeight: 44 },
  rank: { width: 34, fontSize: 18, fontWeight: '900', color: colors.muted, textAlign: 'center' },
  rowName: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink },
  rowVal: { fontSize: 15, fontWeight: '800', color: colors.ink },
  vsAvatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#fff' },
  vsName: { fontSize: 18, fontWeight: '900', color: colors.ink, marginTop: 6, maxWidth: 130 },
  count: { fontSize: 96, fontWeight: '900', color: colors.primary, marginTop: 14, marginBottom: 4 },
  qText: { fontSize: 44, fontWeight: '900', color: colors.ink, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  opt: { width: '48.5%', minHeight: 84, borderRadius: radius, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  optText: { color: '#fff', fontSize: 34, fontWeight: '900' },
});
