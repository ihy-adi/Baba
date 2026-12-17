import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle, TextStyle, ScrollView, ActivityIndicator } from 'react-native';
import { colors, radius, shadow } from './theme';
import { fx } from './feedback';

export function Screen({ children, bg = colors.bg, scroll = true }: { children: React.ReactNode; bg?: string; scroll?: boolean }) {
  const inner = <View style={styles.inner}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      {scroll ? <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>{inner}</ScrollView> : inner}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({ title, onPress, color = colors.primary, style, textStyle, disabled, small }: {
  title: string; onPress: () => void; color?: string; style?: ViewStyle; textStyle?: TextStyle; disabled?: boolean; small?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={() => { fx.press(); onPress(); }} disabled={disabled}
      style={({ pressed }) => [styles.btn, small && styles.btnSmall, { backgroundColor: color, opacity: disabled ? 0.5 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      <Text style={[styles.btnText, small && { fontSize: 14 }, textStyle]}>{title}</Text>
    </Pressable>
  );
}

export function H1({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.h1, style]}>{children}</Text>;
}
export function H2({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.h2, style]}>{children}</Text>;
}
export function Muted({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function Bar({ value, max = 100, color = colors.primary, height = 10 }: { value: number; max?: number; color?: string; height?: number }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <View style={{ height, backgroundColor: colors.line, borderRadius: height, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height, backgroundColor: color, borderRadius: height }} />
    </View>
  );
}

export function Pill({ label, color = colors.primary, active = true, onPress }: { label: string; color?: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress && (() => { fx.press(); onPress(); })} style={[styles.pill, { backgroundColor: active ? color : 'transparent', borderColor: color }]}>
      <Text style={{ color: active ? '#fff' : color, fontWeight: '700', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export function Stat({ label, value, sub, color = colors.ink }: { label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <Card style={{ flex: 1, minWidth: 140, padding: 14 }}>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
      <Text style={{ fontSize: 26, fontWeight: '800', color, marginTop: 4 }}>{value}</Text>
      {sub ? <Muted style={{ fontSize: 12, marginTop: 2 }}>{sub}</Muted> : null}
    </Card>
  );
}

export function Loading() {
  return <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator size="large" color={colors.primary} /></View>;
}

export function TopBar({ title, onBack, right }: { title: string; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <View style={styles.topbar}>
      {onBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => { fx.press(); onBack(); }} hitSlop={12}
          style={({ pressed }) => [styles.back, pressed && { opacity: 0.7 }]}>
          <Text style={{ fontSize: 18, fontWeight: '900', color: colors.primary }}>‹ Back</Text>
        </Pressable>
      ) : <View style={{ width: 84 }} />}
      <Text style={styles.topTitle} numberOfLines={1}>{title}</Text>
      <View style={{ minWidth: 84, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: 960, alignSelf: 'center', padding: 18 },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 18, ...shadow },
  btn: { paddingVertical: 16, paddingHorizontal: 22, borderRadius: radius, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12 },
  btnText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  h1: { fontSize: 30, fontWeight: '900', color: colors.ink },
  h2: { fontSize: 20, fontWeight: '800', color: colors.ink, marginBottom: 10 },
  muted: { color: colors.muted, fontSize: 15 },
  pill: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 999, borderWidth: 2, marginRight: 8, marginBottom: 8 },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 14, paddingBottom: 8 },
  back: { minWidth: 84, height: 44, borderRadius: 22, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderWidth: 2, borderColor: colors.primarySoft },
  topTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, flex: 1, textAlign: 'center' },
});
