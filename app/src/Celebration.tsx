import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors } from './theme';
import { onFx } from './feedback';

const native = Platform.OS !== 'web';
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

export type Title = { name: string; emoji: string; line: string; tier: 'legend' | 'great' | 'good' | 'growing' | 'comeback' };

/**
 * A fun title for the child based on how the round went. Every tier is positive:
 * high scores get bragging rights, low scores get a cool "comeback" identity that invites another try.
 */
export function titleFor(correct: number, total: number, subject: string): Title {
  const pct = total ? correct / total : 0;
  const genius: Record<string, string> = { math: 'Math Genius', reading: 'Word Wizard', science: 'Science Superstar', memory: 'Memory Master' };
  if (pct >= 0.95 && total >= 5) return { tier: 'legend', emoji: '🧠', name: genius[subject] || 'Quiz Champion', line: pick(['Flawless! Your brain is on fire.', 'Perfect round. Teachers would be jealous.', 'Every single one. Legendary!']) };
  if (pct >= 0.8) return { tier: 'great', ...pick([
    { emoji: '🎯', name: 'Sharp Shooter', line: 'Almost perfect. Can you go flawless next time?' },
    { emoji: '⚡', name: 'Brain Lightning', line: 'Fast and right. That is a rare combo!' },
    { emoji: '🦉', name: 'Wise Owl', line: 'You really know your stuff.' },
  ]) };
  if (pct >= 0.6) return { tier: 'good', ...pick([
    { emoji: '💪', name: 'Hard Worker', line: 'You put in the effort and it shows.' },
    { emoji: '🧗', name: 'Steady Climber', line: 'One step at a time, you are getting higher.' },
    { emoji: '🚀', name: 'Rocket Learner', line: 'Nice launch! A few more and you will be in orbit.' },
  ]) };
  if (pct >= 0.4) return { tier: 'growing', ...pick([
    { emoji: '🌱', name: 'Rising Star', line: 'Every mistake you fixed made your brain stronger.' },
    { emoji: '🥷', name: 'Never-Quit Ninja', line: 'Ninjas train. Ninjas come back sharper.' },
  ]) };
  return { tier: 'comeback', ...pick([
    { emoji: '🪨', name: 'Cold Stone', line: 'Cool as a stone. Stones get polished one try at a time. Next round is yours!' },
    { emoji: '🔄', name: 'Comeback Kid', line: 'Tough round! The best players always come back. Ready?' },
    { emoji: '🧭', name: 'Brave Explorer', line: 'You tried the hard stuff. Explorers get lost before they find treasure.' },
  ]) };
}

const CONFETTI_COLORS = ['#FF6B6B', '#FFB020', '#22C55E', '#38BDF8', '#A855F7', '#5B5BF7', '#FF7AC6'];

/** Falling confetti, pure Animated (no native dependency). */
export function Confetti({ count = 60, duration = 2600 }: { count?: number; duration?: number }) {
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(() => Array.from({ length: count }, (_, i) => ({
    x: Math.random() * width, drift: (Math.random() - 0.5) * 160, delay: Math.random() * 500,
    size: 7 + Math.random() * 8, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length], spin: 2 + Math.random() * 4, round: Math.random() < 0.3,
    v: new Animated.Value(0),
  })), [count, width]);
  useEffect(() => {
    Animated.parallel(pieces.map((p) => Animated.timing(p.v, { toValue: 1, duration: duration + Math.random() * 800, delay: p.delay, easing: Easing.in(Easing.quad), useNativeDriver: native }))).start();
  }, [pieces]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', left: p.x, top: -20, width: p.size, height: p.round ? p.size : p.size * 0.45, borderRadius: p.round ? p.size : 2, backgroundColor: p.color,
          opacity: p.v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
            { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
            { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${360 * p.spin}deg`] }) },
          ],
        }} />
      ))}
    </View>
  );
}

/** Springy pop-in wrapper for the result card. */
export function PopIn({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(v, { toValue: 1, friction: 5, tension: 80, delay, useNativeDriver: native }).start(); }, []);
  return <Animated.View style={{ opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>{children}</Animated.View>;
}

const STREAK_LINES: Record<number, string> = { 3: '3 in a row! 🔥', 5: '5 in a row! Unstoppable! ⚡', 10: '10 in a row! Legend! 👑', 15: '15 in a row! Are you a robot? 🤖', 20: '20 in a row!! 🌋' };

/** Duolingo-style toast that pops up on answer streaks during any game. */
export function StreakToast() {
  const [text, setText] = useState<string | null>(null);
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => onFx((e) => {
    if (e.type !== 'streak' || !e.n) return;
    setText(STREAK_LINES[e.n] || `${e.n} in a row!`);
    v.setValue(0);
    Animated.sequence([
      Animated.spring(v, { toValue: 1, friction: 5, useNativeDriver: native }),
      Animated.delay(1100),
      Animated.timing(v, { toValue: 0, duration: 250, useNativeDriver: native }),
    ]).start(() => setText(null));
  }), []);
  if (!text) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.toast, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }]}>
      <Text style={styles.toastText}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: { position: 'absolute', top: 70, alignSelf: 'center', backgroundColor: colors.sun, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  toastText: { color: '#fff', fontWeight: '900', fontSize: 20 },
});
