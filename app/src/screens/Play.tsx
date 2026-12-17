import React, { useEffect, useRef, useState } from 'react';
import { Text, View, Pressable } from 'react-native';
import { Route, useNav } from '../../App';
import { api, Game } from '../api';
import { useSession } from '../session';
import { Screen, Card, H1, Muted, Button, Loading, TopBar } from '../ui';
import { colors } from '../theme';
import { fx } from '../feedback';
import { Confetti, PopIn, StreakToast, titleFor } from '../Celebration';
import type { GameProps, GameResult } from '../games/useGameSession';
import NumberNinja from '../games/NumberNinja';
import MemoryGrid from '../games/MemoryGrid';
import WordBuilder from '../games/WordBuilder';
import ScienceLab from '../games/ScienceLab';
import QuizGame from '../games/QuizGame';

const REGISTRY: Record<string, { component: React.ComponentType<GameProps>; skill: string }> = {
  'number-ninja': { component: NumberNinja, skill: 'math.add' },
  'memory-grid': { component: MemoryGrid, skill: 'memory.grid' },
  'word-builder': { component: WordBuilder, skill: 'read.spell' },
  'science-lab': { component: ScienceLab, skill: 'sci.physics' },
};

export default function Play({ go, game, competitionId }: { go: (r: Route) => void; game: Game; competitionId?: number }) {
  const s = useSession();
  const nav = useNav();
  const entry = REGISTRY[game.slug] || { component: QuizGame, skill: 'community.quiz' };
  const [level, setLevel] = useState<number | null>(null);
  const [age, setAge] = useState(8);
  const prevLevel = useRef<number | null>(null);
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState('');
  const [stars, setStars] = useState(0);

  useEffect(() => {
    api('/kid/home', { token: s.childToken }).then((h) => { setAge(h.child.age); prevLevel.current = h.child.level; });
    api(`/adaptive/${entry.skill}`, { token: s.childToken }).then((a) => setLevel(a.level)).catch(() => setLevel(3));
  }, []);

  const finish = async (r: GameResult) => {
    try {
      const out = await api('/sessions', { token: s.childToken, body: { gameSlug: game.slug, competitionId, ...r } });
      const leveledUp = prevLevel.current != null && out.level > prevLevel.current;
      leveledUp ? fx.levelUp() : fx.finish();
      prevLevel.current = out.level;
      setResult({ ...out, leveledUp, title: titleFor(r.answers.filter((a) => a.correct).length, r.answers.length, game.subject), score: r.score, correct: r.answers.filter((a) => a.correct).length, total: r.answers.length });
    } catch (e: any) { setErr(e.message); }
  };
  const rate = async (n: number) => { fx.tap(); setStars(n); await api(`/games/${game.id}/rate`, { token: s.childToken, body: { stars: n } }).catch(() => {}); };

  if (err) return <Screen><TopBar title={game.title} onBack={() => nav.back()} /><Text style={{ color: colors.coral }}>{err}</Text></Screen>;
  if (level == null) return <Loading />;

  if (result) {
    const t = result.title;
    const confetti = { legend: 140, great: 100, good: 70, growing: 40, comeback: 25 }[t.tier as string] ?? 60;
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Screen>
          <PopIn>
            <Card style={{ alignItems: 'center', marginTop: 24, paddingVertical: 28 }}>
              <Muted style={{ fontSize: 16, fontWeight: '800', letterSpacing: 1 }}>{competitionId ? 'COMPETITION ROUND DONE' : 'SESSION COMPLETE'}</Muted>
              <Text style={{ fontSize: 84, marginTop: 6 }}>{t.emoji}</Text>
              <Muted style={{ fontSize: 16 }}>You are a…</Muted>
              <H1 style={{ textAlign: 'center', fontSize: 36, color: colors.primary }}>{t.name}!</H1>
              <Text style={{ fontSize: 17, color: colors.ink, textAlign: 'center', marginTop: 6, maxWidth: 420, lineHeight: 24 }}>{t.line}</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, flexWrap: 'wrap', justifyContent: 'center' }}>
                <Chip label="Correct" value={`${result.correct}/${result.total}`} color={colors.mint} />
                <Chip label="XP" value={`+${result.xpEarned}`} color={colors.sun} />
                <Chip label="Score" value={String(result.score)} color={colors.primary} />
              </View>
              {result.leveledUp && <PopIn delay={500}><Text style={{ fontSize: 22, fontWeight: '900', color: colors.grape, marginTop: 14 }}>🎉 Level up! You're now level {result.level}</Text></PopIn>}
              {result.skills.map((sk: any) => (
                <Text key={sk.skill} style={{ marginTop: 6, color: colors.ink, fontWeight: '700' }}>
                  {sk.delta > 0 ? '📈' : '🔁'} {sk.skill.split('.').pop()} → level {sk.level} ({sk.mastery})
                </Text>
              ))}
              {competitionId && <Text style={{ marginTop: 10, fontWeight: '800', color: colors.primary }}>Score submitted to the competition!</Text>}
              <Muted style={{ marginTop: 18 }}>Did you like this game?</Muted>
              <View style={{ flexDirection: 'row', marginTop: 6 }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Pressable key={n} onPress={() => rate(n)}><Text style={{ fontSize: 34, opacity: n <= stars ? 1 : 0.3 }}>⭐</Text></Pressable>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 12, marginTop: 22, flexWrap: 'wrap', justifyContent: 'center' }}>
                {result.minutesLeft > 0 && <Button title={t.tier === 'comeback' || t.tier === 'growing' ? 'Try again 💪' : 'Play again'} onPress={() => { setResult(null); setStars(0); }} color={colors.mint} />}
                <Button title="Back to games" onPress={() => nav.back()} />
              </View>
              {result.minutesLeft <= 0 && <Muted style={{ marginTop: 14 }}>That's today's play time. Brain break! 🌳</Muted>}
            </Card>
          </PopIn>
        </Screen>
        <Confetti count={confetti} />
      </View>
    );
  }

  const G = entry.component;
  return (
    <View style={{ flex: 1 }}>
      <G key={String(!!result)} age={age} level={level} competition={!!competitionId} content={game.content} onFinish={finish} onQuit={() => nav.back()} />
      <StreakToast />
    </View>
  );
}

function Chip({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={{ borderWidth: 2, borderColor: color, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 16, alignItems: 'center', minWidth: 90 }}>
      <Text style={{ fontSize: 12, fontWeight: '800', color }}>{label.toUpperCase()}</Text>
      <Text style={{ fontSize: 22, fontWeight: '900', color: colors.ink }}>{value}</Text>
    </View>
  );
}
