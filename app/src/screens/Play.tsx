import React, { useEffect, useRef, useState } from 'react';
import { Text, View, Pressable } from 'react-native';
import type { Route } from '../../App';
import { api, Game } from '../api';
import { useSession } from '../session';
import { Screen, Card, H1, Muted, Button, Loading, TopBar } from '../ui';
import { colors } from '../theme';
import { fx } from '../feedback';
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
      setResult({ ...out, leveledUp, score: r.score, correct: r.answers.filter((a) => a.correct).length, total: r.answers.length });
    } catch (e: any) { setErr(e.message); }
  };
  const rate = async (n: number) => { fx.tap(); setStars(n); await api(`/games/${game.id}/rate`, { token: s.childToken, body: { stars: n } }).catch(() => {}); };

  if (err) return <Screen><TopBar title={game.title} onBack={() => go({ name: 'kid' })} /><Text style={{ color: colors.coral }}>{err}</Text></Screen>;
  if (level == null) return <Loading />;

  if (result) {
    const pct = result.total ? result.correct / result.total : 0;
    return (
      <Screen>
        <Card style={{ alignItems: 'center', marginTop: 30, paddingVertical: 30 }}>
          <Text style={{ fontSize: 70 }}>{pct >= 0.8 ? '🏆' : pct >= 0.5 ? '🌟' : '💪'}</Text>
          <H1 style={{ textAlign: 'center' }}>{pct >= 0.8 ? 'Amazing work!' : pct >= 0.5 ? 'Great effort!' : 'You kept going. That\'s how brains grow!'}</H1>
          <Muted style={{ fontSize: 18, marginTop: 8 }}>{result.correct} of {result.total} right · score {result.score}</Muted>
          <Text style={{ fontSize: 26, fontWeight: '900', color: colors.sun, marginTop: 14 }}>+{result.xpEarned} XP</Text>
          {result.leveledUp && <Text style={{ fontSize: 22, fontWeight: '900', color: colors.primary, marginTop: 4 }}>🎉 Level up! You're now level {result.level}</Text>}
          <Muted>Level {result.level} · {result.xp} XP total</Muted>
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
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 22 }}>
            {result.minutesLeft > 0 && <Button title="Play again" onPress={() => { setResult(null); setStars(0); }} color={colors.mint} />}
            <Button title="Back to games" onPress={() => go({ name: 'kid' })} />
          </View>
          {result.minutesLeft <= 0 && <Muted style={{ marginTop: 14 }}>That's today's play time. Brain break! 🌳</Muted>}
        </Card>
      </Screen>
    );
  }

  const G = entry.component;
  return <G key={String(!!result)} age={age} level={level} competition={!!competitionId} content={game.content} onFinish={finish} onQuit={() => go({ name: 'kid' })} />;
}
