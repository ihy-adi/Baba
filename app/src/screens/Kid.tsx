import React, { useEffect, useMemo, useState } from 'react';
import { Text, View, Pressable, StyleSheet, TextInput, Modal } from 'react-native';
import { Route, useNav } from '../../App';
import { api, Game, Competition } from '../api';
import { useSession } from '../session';
import { Screen, Card, H1, H2, Muted, Bar, Pill, Loading, Button } from '../ui';
import { colors, subjectColor, subjectEmoji, shadow } from '../theme';
import { useFeedbackSettings } from '../useFeedbackSettings';

type Tab = 'play' | 'ranks' | 'compete';

export default function KidHome({ go }: { go: (r: Route) => void }) {
  const s = useSession();
  const nav = useNav();
  const [tab, setTab] = useState<Tab>('play');
  const [home, setHome] = useState<any>(null);
  const [gate, setGate] = useState(false);
  const [fb, setFb] = useFeedbackSettings();

  useEffect(() => { api('/kid/home', { token: s.childToken }).then(setHome).catch(() => s.setChild(null, null)); }, []);
  if (!home) return <Loading />;
  const c = home.child;
  const prevLevelXp = 50 * (c.level - 1) * (c.level - 1);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        {/* Header: avatar, level, streak, time left */}
        <View style={[styles.header]}>
          <Text style={{ fontSize: 50 }}>{c.avatar}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 24, fontWeight: '900', color: '#fff' }}>Hi {c.nickname}!</Text>
            <Text style={{ color: '#ffffffdd', fontWeight: '700', marginBottom: 6 }}>Level {c.level} · {c.xp} XP</Text>
            <Bar value={c.xp - prevLevelXp} max={home.nextLevelXp - prevLevelXp} color={colors.sun} />
          </View>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Badge text={`🔥 ${home.streak}`} />
            <Badge text={`⏳ ${home.minutesLeft}m`} />
            <Pressable accessibilityRole="button" accessibilityLabel={fb.sound ? 'Turn sound off' : 'Turn sound on'} onPress={() => setFb({ sound: !fb.sound })}>
              <Badge text={fb.sound ? '🔊' : '🔇'} />
            </Pressable>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginVertical: 14 }}>
          {([['play', '🎮 Play'], ['ranks', '🏆 Ranks'], ['compete', '⚔️ Compete']] as const).map(([k, label]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={[styles.tab, tab === k && { backgroundColor: colors.primary }]}>
              <Text style={[styles.tabText, tab === k && { color: '#fff' }]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {home.minutesLeft > 0 && tab === 'play' && (
          <Pressable onPress={() => go({ name: 'arena' })} style={({ pressed }) => [styles.arena, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
            <Text style={{ fontSize: 44 }}>🎈🐉</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900' }}>Arena: 1v1 math races</Text>
              <Text style={{ color: '#ffffffdd', fontWeight: '700' }}>Balloon Race and Dragon Dash. Play a friend or find a player. Win trophies!</Text>
            </View>
            <Text style={{ color: '#fff', fontSize: 28, fontWeight: '900' }}>›</Text>
          </Pressable>
        )}
        {home.minutesLeft <= 0 ? <BreakCard name={c.nickname} /> : tab === 'play' ? <PlayTab age={c.age} go={go} /> : null}
        {tab === 'ranks' && <RanksTab region={c.region} />}
        {tab === 'compete' && <CompeteTab go={go} age={c.age} canPlay={home.minutesLeft > 0} />}

        <Pressable onPress={() => setGate(true)} style={{ marginTop: 24, alignSelf: 'center' }}>
          <Muted>🔒 Grown-ups</Muted>
        </Pressable>
      </Screen>
      <ParentGate visible={gate} onClose={() => setGate(false)} onPass={() => { s.setChild(null, null); nav.reset({ name: 'parentHome' }); }} />
    </View>
  );
}

function Badge({ text }: { text: string }) {
  return <View style={{ backgroundColor: '#ffffff33', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}><Text style={{ color: '#fff', fontWeight: '800' }}>{text}</Text></View>;
}

function BreakCard({ name }: { name: string }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 34 }}>
      <Text style={{ fontSize: 64 }}>🌳</Text>
      <H1 style={{ textAlign: 'center' }}>Brain break time, {name}!</H1>
      <Muted style={{ textAlign: 'center', marginTop: 8, fontSize: 17 }}>You played your minutes for today. Go stretch, draw, or read a book. Your streak is safe. See you tomorrow!</Muted>
    </Card>
  );
}

function PlayTab({ age, go }: { age: number; go: (r: Route) => void }) {
  const [games, setGames] = useState<Game[] | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  useEffect(() => { api(`/games?age=${age}`).then(setGames); }, [age]);
  const list = useMemo(() => (games || []).filter((g) => !subject || g.subject === subject), [games, subject]);
  if (!games) return <Loading />;
  const featured = list.filter((g) => g.kind === 'builtin');
  const community = list.filter((g) => g.kind === 'quiz');

  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
        <Pill label="All" active={!subject} onPress={() => setSubject(null)} />
        {['math', 'reading', 'science', 'memory'].map((s) => (
          <Pill key={s} label={`${subjectEmoji[s]} ${s[0].toUpperCase() + s.slice(1)}`} color={subjectColor[s]} active={subject === s} onPress={() => setSubject(s)} />
        ))}
      </View>
      {featured.length > 0 && <H2>⭐ BrightQuest games</H2>}
      <View style={styles.grid}>{featured.map((g) => <GameTile key={g.id} g={g} onPress={() => go({ name: 'play', game: g })} />)}</View>
      {community.length > 0 && <H2 style={{ marginTop: 18 }}>🔥 Popular community games</H2>}
      <View style={styles.grid}>{community.map((g) => <GameTile key={g.id} g={g} onPress={() => go({ name: 'play', game: g })} />)}</View>
    </View>
  );
}

function GameTile({ g, onPress }: { g: Game; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tile, { borderColor: subjectColor[g.subject], transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      <View style={[styles.tileTop, { backgroundColor: subjectColor[g.subject] }]}><Text style={{ fontSize: 46 }}>{g.emoji}</Text></View>
      <View style={{ padding: 12 }}>
        <Text style={{ fontSize: 17, fontWeight: '900', color: colors.ink }}>{g.title}</Text>
        <Muted style={{ fontSize: 13, marginTop: 2 }} >{g.description}</Muted>
        <Text style={{ fontSize: 12, color: colors.muted, marginTop: 6 }}>▶ {g.plays.toLocaleString()} plays{g.rating ? ` · ★ ${g.rating}` : ''}</Text>
      </View>
    </Pressable>
  );
}

function RanksTab({ region }: { region: string }) {
  const [scope, setScope] = useState<'Global' | string>(region);
  const [rows, setRows] = useState<any[] | null>(null);
  const s = useSession();
  useEffect(() => { setRows(null); api(`/leaderboard?region=${encodeURIComponent(scope)}`, { token: s.childToken }).then(setRows); }, [scope]);
  return (
    <View>
      <View style={{ flexDirection: 'row', marginBottom: 8 }}>
        <Pill label={`📍 ${region}`} active={scope === region} onPress={() => setScope(region)} />
        <Pill label="🌍 Global" active={scope === 'Global'} onPress={() => setScope('Global')} />
      </View>
      <Muted style={{ marginBottom: 10 }}>This week's points. Resets every Monday, so everyone gets a fresh start.</Muted>
      {!rows ? <Loading /> : (
        <Card style={{ padding: 8 }}>
          {rows.slice(0, 20).map((r) => (
            <View key={r.id} style={[styles.rankRow, r.isMe && { backgroundColor: colors.primarySoft }]}>
              <Text style={styles.rankNum}>{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</Text>
              <Text style={{ fontSize: 26 }}>{r.avatar}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '800', color: colors.ink }}>{r.nickname}{r.isMe ? ' (you)' : ''}</Text>
                <Muted style={{ fontSize: 12 }}>{r.region} · Lv {r.level}</Muted>
              </View>
              <Text style={{ fontWeight: '900', color: colors.primary }}>{r.points}</Text>
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

function CompeteTab({ go, age, canPlay }: { go: (r: Route) => void; age: number; canPlay: boolean }) {
  const s = useSession();
  const [comps, setComps] = useState<Competition[] | null>(null);
  useEffect(() => { api('/competitions', { token: s.childToken }).then(setComps); }, []);
  if (!comps) return <Loading />;
  const startGame = async (c: Competition) => {
    const g = await api<Game>(`/games/${c.gameSlug}`);
    go({ name: 'play', game: g, competitionId: c.id });
  };
  return (
    <View style={{ gap: 14 }}>
      {comps.map((c) => {
        const eligible = age >= c.minAge && age <= c.maxAge;
        const ends = Math.max(0, Math.ceil((c.endsAt - Date.now()) / 86400000));
        return (
          <Card key={c.id} style={{ borderLeftWidth: 6, borderLeftColor: subjectColor[c.subject] }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 19, fontWeight: '900', color: colors.ink }}>{subjectEmoji[c.subject]} {c.title}</Text>
                <Muted style={{ fontSize: 13 }}>{c.region} · Ages {c.minAge}–{c.maxAge} · {c.entrants} players{c.prize ? ` · 🎁 ${c.prize}` : ''}</Muted>
              </View>
              <Text style={{ fontWeight: '800', color: c.live ? colors.mint : colors.muted }}>{c.live ? `LIVE · ${ends}d left` : 'Next week'}</Text>
            </View>
            {c.myBest != null && <Text style={{ marginTop: 8, fontWeight: '800', color: colors.primary }}>Your best: {c.myBest} · Rank #{c.myRank}</Text>}
            {c.top.length > 0 && (
              <View style={{ marginTop: 10 }}>
                {c.top.slice(0, 5).map((t) => (
                  <Text key={t.rank} style={{ color: t.isMe ? colors.primary : colors.ink, fontWeight: t.isMe ? '900' : '500', marginBottom: 2 }}>
                    {t.rank}. {t.avatar} {t.nickname} ({t.region}) · {t.score}
                  </Text>
                ))}
              </View>
            )}
            {c.live && eligible && canPlay && <Button small title="Play 60-second round" style={{ marginTop: 12, alignSelf: 'flex-start' }} color={subjectColor[c.subject]} onPress={() => startGame(c)} />}
            {c.live && !eligible && <Muted style={{ marginTop: 8 }}>This one is for ages {c.minAge}–{c.maxAge}.</Muted>}
          </Card>
        );
      })}
    </View>
  );
}

/** Standard kids-app parental gate: a question young children can't answer by tapping randomly. */
function ParentGate({ visible, onClose, onPass }: { visible: boolean; onClose: () => void; onPass: () => void }) {
  const [q] = useState(() => { const a = 6 + Math.floor(Math.random() * 7), b = 3 + Math.floor(Math.random() * 7); return { a, b }; });
  const [v, setV] = useState('');
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <Card style={{ width: '100%', maxWidth: 360 }}>
          <H2>Grown-ups only</H2>
          <Muted style={{ marginBottom: 12 }}>What is {q.a} × {q.b}?</Muted>
          <TextInput value={v} onChangeText={setV} keyboardType="number-pad" style={styles.input} autoFocus />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Button small title="Cancel" color={colors.muted} onPress={() => { setV(''); onClose(); }} style={{ flex: 1 }} />
            <Button small title="Continue" onPress={() => { if (Number(v) === q.a * q.b) { setV(''); onPass(); } else setV(''); }} style={{ flex: 1 }} />
          </View>
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  arena: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#FF7A45', borderRadius: 24, padding: 16, marginBottom: 16, ...shadow },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.primary, borderRadius: 26, padding: 18, ...shadow },
  tab: { flex: 1, backgroundColor: '#fff', borderRadius: 16, paddingVertical: 12, alignItems: 'center', ...shadow },
  tabText: { fontWeight: '900', color: colors.ink, fontSize: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  tile: { width: 210, flexGrow: 1, maxWidth: 300, backgroundColor: '#fff', borderRadius: 22, overflow: 'hidden', borderWidth: 3, ...shadow },
  tileTop: { height: 90, alignItems: 'center', justifyContent: 'center' },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12 },
  rankNum: { width: 30, textAlign: 'center', fontWeight: '900', fontSize: 16, color: colors.muted },
  input: { borderWidth: 1.5, borderColor: colors.line, borderRadius: 12, padding: 12, fontSize: 20, color: colors.ink },
});
