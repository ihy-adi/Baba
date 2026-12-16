import React from 'react';
import { Text, View, Pressable, StyleSheet } from 'react-native';
import type { Route } from '../../App';
import { Screen, H1, Muted, Card } from '../ui';
import { colors, shadow } from '../theme';
import { useSession } from '../session';

export default function Welcome({ go }: { go: (r: Route) => void }) {
  const s = useSession();
  return (
    <Screen>
      <View style={{ alignItems: 'center', marginTop: 30, marginBottom: 24 }}>
        <Text style={{ fontSize: 72 }}>🌟</Text>
        <H1 style={{ fontSize: 40, textAlign: 'center' }}>BrightQuest</H1>
        <Muted style={{ textAlign: 'center', marginTop: 6, fontSize: 17 }}>Games that grow with your child. Insights that put you in the loop.</Muted>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'center' }}>
        <Pressable style={[styles.tile, { backgroundColor: colors.sun }]} onPress={() => go(s.parentToken ? { name: 'parentHome' } : { name: 'parentLogin' })}>
          <Text style={styles.emoji}>🧒</Text>
          <Text style={styles.tileTitle}>I'm a kid</Text>
          <Text style={styles.tileSub}>Ask a grown-up to pick your profile</Text>
        </Pressable>
        <Pressable style={[styles.tile, { backgroundColor: colors.primary }]} onPress={() => go(s.parentToken ? { name: 'parentHome' } : { name: 'parentLogin' })}>
          <Text style={styles.emoji}>👪</Text>
          <Text style={styles.tileTitle}>I'm a parent</Text>
          <Text style={styles.tileSub}>See progress, focus and time</Text>
        </Pressable>
      </View>

      <Card style={{ marginTop: 28 }}>
        <Text style={{ fontWeight: '800', color: colors.ink, marginBottom: 8 }}>Our promise to families</Text>
        {['No ads, no loot boxes, no pay-to-win', 'No open chat. Nicknames only on leaderboards', 'Daily time limits you control, with break reminders', 'Difficulty adapts so every child stays in the "just right" zone'].map((t) => (
          <Muted key={t} style={{ marginBottom: 4 }}>✓ {t}</Muted>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tile: { width: 280, minHeight: 200, borderRadius: 28, padding: 24, justifyContent: 'flex-end', ...shadow },
  emoji: { fontSize: 56, marginBottom: 8 },
  tileTitle: { color: '#fff', fontSize: 28, fontWeight: '900' },
  tileSub: { color: '#ffffffdd', fontSize: 15, marginTop: 4 },
});
