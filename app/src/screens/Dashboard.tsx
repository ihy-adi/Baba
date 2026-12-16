import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import type { Route } from '../../App';
import { api } from '../api';
import { useSession } from '../session';
import { Screen, Card, H1, H2, Muted, Bar, Stat, TopBar, Loading, Pill } from '../ui';
import { colors, subjectColor, subjectEmoji } from '../theme';

const SKILL_NAMES: Record<string, string> = {
  'math.count': 'Counting', 'math.add': 'Addition', 'math.sub': 'Subtraction', 'math.mul': 'Multiplication', 'math.div': 'Division',
  'math.frac': 'Fractions', 'read.spell': 'Spelling', 'memory.grid': 'Visual memory', 'sci.physics': 'Physics', 'sci.chem': 'Chemistry',
  'sci.bio': 'Biology', 'community.quiz': 'Community quizzes',
};
const MASTERY_COLOR: Record<string, string> = { New: colors.muted, Beginner: colors.coral, Developing: colors.sun, Proficient: colors.sky, Mastered: colors.mint };

export default function Dashboard({ go, childId }: { go: (r: Route) => void; childId: number }) {
  const s = useSession();
  const [days, setDays] = useState(7);
  const [r, setR] = useState<any>(null);
  const [err, setErr] = useState('');
  const [limit, setLimit] = useState<number | null>(null);

  useEffect(() => {
    setR(null);
    api(`/children/${childId}/report?days=${days}`, { token: s.parentToken }).then((d) => { setR(d); setLimit(d.child.dailyLimitMin); }).catch((e) => setErr(e.message));
  }, [childId, days]);

  const saveLimit = async (m: number) => {
    setLimit(m);
    await api(`/children/${childId}`, { token: s.parentToken, method: 'PATCH', body: { dailyLimitMin: m } });
  };

  if (err) return <Screen bg={colors.parentBg}><TopBar title="Progress" onBack={() => go({ name: 'parentHome' })} /><Text style={{ color: colors.coral }}>{err}</Text></Screen>;
  if (!r) return <Screen bg={colors.parentBg}><TopBar title="Progress" onBack={() => go({ name: 'parentHome' })} /><Loading /></Screen>;

  const maxMin = Math.max(r.child.dailyLimitMin, ...r.daily.map((d: any) => d.minutes));
  const t = r.totals, a = r.attention;
  const delta = (cur: number | null, prev: number | null, unit = '') => cur == null || prev == null ? undefined : `${cur - prev >= 0 ? '▲' : '▼'} ${Math.abs(cur - prev)}${unit} vs previous`;

  return (
    <Screen bg={colors.parentBg}>
      <TopBar title="Progress report" onBack={() => go({ name: 'parentHome' })} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 }}>
        <Text style={{ fontSize: 52 }}>{r.child.avatar}</Text>
        <View style={{ flex: 1 }}>
          <H1>{r.child.nickname}</H1>
          <Muted>Age {r.child.age} · Level {r.child.level} · 🔥 {r.streak}-day streak · {r.minutesToday}/{r.child.dailyLimitMin} min today</Muted>
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginBottom: 6 }}>
        {[7, 14, 30].map((d) => <Pill key={d} label={`${d} days`} active={days === d} onPress={() => setDays(d)} />)}
      </View>

      <Card style={{ marginBottom: 14, backgroundColor: '#FFFBEA' }}>
        <H2>💡 This week in plain words</H2>
        {r.insights.map((i: string) => <Text key={i} style={{ color: colors.ink, fontSize: 15, marginBottom: 6, lineHeight: 21 }}>• {i}</Text>)}
      </Card>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
        <Stat label="Time learning" value={`${t.minutes} min`} sub={delta(t.minutes, t.prevMinutes, ' min')} />
        <Stat label="Accuracy" value={t.accuracy != null ? `${t.accuracy}%` : '–'} sub={delta(t.accuracy, t.prevAccuracy, ' pts')} color={colors.mint} />
        <Stat label="Focused per session" value={`${a.avgFocusedMin} min`} sub={`Typical at age ${r.child.age}: ~${a.typicalForAgeMin} min`} color={colors.primary} />
        <Stat label="Active days" value={`${t.activeDays}/${days}`} sub={`${t.sessions} sessions · ${t.questions} questions`} color={colors.sun} />
      </View>

      <Card style={{ marginBottom: 14 }}>
        <H2>⏱️ Minutes per day</H2>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 160, gap: days > 14 ? 2 : 8 }}>
          {r.daily.map((d: any) => (
            <View key={d.date} style={{ flex: 1, alignItems: 'center' }}>
              {days <= 14 && <Text style={{ fontSize: 11, color: colors.muted, marginBottom: 2 }}>{d.minutes || ''}</Text>}
              <View style={{ width: '100%', maxWidth: 34, height: Math.max(3, (d.minutes / maxMin) * 120), borderRadius: 8,
                backgroundColor: d.minutes > r.child.dailyLimitMin ? colors.coral : colors.primary, opacity: d.minutes ? 1 : 0.25 }} />
              {days <= 14 && <Text style={{ fontSize: 11, color: colors.muted, marginTop: 4 }}>{d.label}</Text>}
            </View>
          ))}
        </View>
        <Muted style={{ fontSize: 12, marginTop: 8 }}>Bars turn red above the daily limit ({r.child.dailyLimitMin} min).</Muted>
      </Card>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 14 }}>
        <Card style={{ flex: 1, minWidth: 280 }}>
          <H2>📚 Time by subject</H2>
          {r.bySubject.map((b: any) => (
            <View key={b.subject} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontWeight: '700', color: colors.ink, textTransform: 'capitalize' }}>{subjectEmoji[b.subject]} {b.subject}</Text>
                <Muted style={{ fontSize: 13 }}>{b.minutes} min{b.accuracy != null ? ` · ${b.accuracy}% right` : ''}</Muted>
              </View>
              <Bar value={b.minutes} max={Math.max(1, t.minutes)} color={subjectColor[b.subject]} />
            </View>
          ))}
        </Card>
        <Card style={{ flex: 1, minWidth: 280 }}>
          <H2>🎯 Attention and focus</H2>
          <Row k="Average session" v={`${a.avgSessionMin} min`} />
          <Row k="Focused time per session" v={`${a.avgFocusedMin} min`} />
          <Row k="Focus breaks (idle or left app)" v={String(a.focusBreaks)} />
          <Row k="Slow-down late in sessions" v={`${a.lateSessionSlowdownPct > 0 ? '+' : ''}${a.lateSessionSlowdownPct}%`} />
          <Muted style={{ fontSize: 12, marginTop: 6 }}>We measure focus from answer timing and idle gaps, never from the camera or microphone.</Muted>
        </Card>
      </View>

      <Card style={{ marginBottom: 14 }}>
        <H2>🌱 Skills and mastery</H2>
        {r.skills.length === 0 && <Muted>Skills appear after the first games.</Muted>}
        {r.skills.map((sk: any) => (
          <View key={sk.skill} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 10 }}>
            <Text style={{ width: 140, fontWeight: '700', color: colors.ink }}>{SKILL_NAMES[sk.skill] || sk.skill}</Text>
            <View style={{ flex: 1 }}><Bar value={sk.level} max={10} color={MASTERY_COLOR[sk.mastery]} height={12} /></View>
            <Text style={{ width: 130, textAlign: 'right', color: MASTERY_COLOR[sk.mastery], fontWeight: '800', fontSize: 13 }}>{sk.mastery} · L{sk.level}</Text>
          </View>
        ))}
      </Card>

      <Card style={{ marginBottom: 14 }}>
        <H2>🕹️ Recent activity</H2>
        {r.recent.length === 0 && <Muted>Nothing yet.</Muted>}
        {r.recent.map((x: any) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.line, gap: 10 }}>
            <Text style={{ fontSize: 24 }}>{x.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: colors.ink }}>{x.game}</Text>
              <Muted style={{ fontSize: 12 }}>{new Date(x.at).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · {x.minutes} min · level {x.level}</Muted>
            </View>
            <Text style={{ fontWeight: '800', color: x.accuracy >= 70 ? colors.mint : colors.sun }}>{x.accuracy != null ? `${x.accuracy}%` : '–'}</Text>
          </View>
        ))}
      </Card>

      <Card>
        <H2>⚙️ Daily time limit</H2>
        <Muted style={{ marginBottom: 10 }}>When time is up, {r.child.nickname} sees a friendly break screen. No penalties, streaks are safe.</Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {[15, 30, 45, 60, 90].map((m) => <Pill key={m} label={`${m} min`} color={colors.mint} active={limit === m} onPress={() => saveLimit(m)} />)}
        </View>
      </Card>
    </Screen>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderColor: colors.line }}>
      <Muted>{k}</Muted><Text style={{ fontWeight: '800', color: colors.ink }}>{v}</Text>
    </View>
  );
}
