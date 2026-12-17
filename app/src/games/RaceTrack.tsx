import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

export type RaceTrackProps = {
  skin: 'balloon' | 'dragon';
  myScore: number;
  oppScore: number;
  target: number;
  myAvatar: string;
  oppAvatar: string;
  myName: string;
  oppName: string;
  /** Dragon skin only: 0..1, rises while the child hasn't answered correctly, 0 right after a correct answer. */
  dragonPressure?: number;
};

const ND = Platform.OS !== 'web';

function useSpring(target: number) {
  const v = useRef(new Animated.Value(target)).current;
  useEffect(() => {
    const a = Animated.spring(v, { toValue: target, friction: 6, tension: 38, useNativeDriver: ND });
    a.start();
    return () => a.stop();
  }, [target, v]);
  return v;
}

function useGlide(target: number, ms = 160) {
  const v = useRef(new Animated.Value(target)).current;
  useEffect(() => {
    const a = Animated.timing(v, { toValue: target, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: ND });
    a.start();
    return () => a.stop();
  }, [target, ms, v]);
  return v;
}

function useLoop(ms: number, startAt = 0) {
  const v = useRef(new Animated.Value(startAt)).current;
  useEffect(() => {
    v.setValue(startAt);
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: ND }));
    a.start();
    return () => a.stop();
  }, [ms, startAt, v]);
  return v;
}

function Cloud({ width, top, ms, startAt, size }: { width: number; top: number; ms: number; startAt: number; size: number }) {
  const p = useLoop(ms, startAt);
  const x = p.interpolate({ inputRange: [0, 1], outputRange: [-70, width + 20] });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top, left: 0, transform: [{ translateX: x }], opacity: 0.9 }}>
      <Text style={{ fontSize: size }}>☁️</Text>
    </Animated.View>
  );
}

const BALLOON_H = 120;
const SKY_H = 260;

function BalloonPlayer({ progress, color, avatar, name, score, target, side, me }: {
  progress: number; color: string; avatar: string; name: string; score: number; target: number; side: 'left' | 'right'; me: boolean;
}) {
  const range = SKY_H - 34 - BALLOON_H - 22;
  const ty = useSpring((1 - progress) * range);
  const sway = useLoop(me ? 2600 : 3200);
  const rot = sway.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-3deg', '3deg', '-3deg'] });
  return (
    <View style={{ position: 'absolute', top: 34, [side]: 0, width: '50%', alignItems: 'center' } as any} pointerEvents="none">
      <Animated.View style={{ alignItems: 'center', transform: [{ translateY: ty }, { rotate: rot }] }}>
        <View style={[styles.balloonBody, { backgroundColor: color }]}>
          <View style={styles.balloonShine} />
          <View style={[styles.balloonStripe, { backgroundColor: '#ffffff55' }]} />
        </View>
        <View style={styles.ropes}>
          <View style={styles.rope} /><View style={styles.rope} />
        </View>
        <View style={styles.basket}>
          <Text style={{ fontSize: 22 }}>{avatar}</Text>
        </View>
        <View style={[styles.nameTag, me && { backgroundColor: colors.sun }]}>
          <Text style={styles.nameText} numberOfLines={1}>{name} · {score}/{target}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

function BalloonTrack(p: RaceTrackProps) {
  const [w, setW] = useState(340);
  const mine = Math.min(1, p.myScore / p.target);
  const theirs = Math.min(1, p.oppScore / p.target);
  return (
    <View style={styles.sky} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={[styles.band, { top: 0, height: 90, backgroundColor: '#6FC3F2' }]} />
      <View style={[styles.band, { top: 90, height: 80, backgroundColor: '#9AD8F8' }]} />
      <View style={[styles.band, { top: 170, height: 90, backgroundColor: '#C6EBFC' }]} />
      <Cloud width={w} top={60} ms={26000} startAt={0.1} size={42} />
      <Cloud width={w} top={130} ms={34000} startAt={0.55} size={34} />
      <Cloud width={w} top={190} ms={42000} startAt={0.8} size={50} />
      <View style={styles.finish}>
        <Text style={styles.finishText}>🏁 FINISH 🏁</Text>
      </View>
      <View style={styles.finishLine} />
      <View style={styles.hill} />
      <BalloonPlayer progress={mine} color={colors.coral} avatar={p.myAvatar} name={p.myName} score={p.myScore} target={p.target} side="left" me />
      <BalloonPlayer progress={theirs} color={colors.grape} avatar={p.oppAvatar} name={p.oppName} score={p.oppScore} target={p.target} side="right" me={false} />
    </View>
  );
}

const LANE_H = 76;

function Sprite({ x, children, y = 0 }: { x: Animated.Value; children: React.ReactNode; y?: number }) {
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: y, transform: [{ translateX: x }] }}>{children}</Animated.View>;
}

function Lane({ width, progress, pressure, avatar, name, score, target, me, bg }: {
  width: number; progress: number; pressure: number; avatar: string; name: string; score: number; target: number; me: boolean; bg: string;
}) {
  const startX = 44;
  const endX = Math.max(startX + 10, width - 64 - 40);
  const knightX = startX + progress * (endX - startX);
  const dist = 42 - 28 * pressure; // 42px behind at rest, 14px when "close"
  const kx = useGlide(knightX, 260);
  const dx = useGlide(knightX - dist, 180);
  const bob = useLoop(420);
  const by = bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -4, 0] });
  const close = pressure >= 1;
  return (
    <View style={[styles.lane, { backgroundColor: bg }]}>
      <Text style={styles.laneLabel} numberOfLines={1}>{name} · {score}/{target}</Text>
      <View style={styles.laneDash} />
      <Sprite x={dx} y={26}>
        <Text style={{ fontSize: 34, transform: [{ scaleX: -1 }] }}>🐉</Text>
        {close && me ? <Text style={styles.flame}>🔥</Text> : null}
      </Sprite>
      <Sprite x={kx} y={22}>
        <Animated.View style={[styles.knight, me && { borderColor: colors.sun }, { transform: [{ translateY: by }] }]}>
          <Text style={{ fontSize: 26 }}>{avatar}</Text>
        </Animated.View>
      </Sprite>
    </View>
  );
}

function DragonTrack(p: RaceTrackProps) {
  const [w, setW] = useState(340);
  const pressure = Math.max(0, Math.min(1, p.dragonPressure ?? 0));
  return (
    <View>
      {pressure >= 1 ? (
        <View style={styles.warn}><Text style={styles.warnText}>🔥 The dragon is close! Answer fast!</Text></View>
      ) : null}
      <View style={styles.dragonTrack} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        <Lane width={w} progress={Math.min(1, p.myScore / p.target)} pressure={pressure} avatar={p.myAvatar} name={p.myName} score={p.myScore} target={p.target} me bg="#B7E4A0" />
        <Lane width={w} progress={Math.min(1, p.oppScore / p.target)} pressure={0.3} avatar={p.oppAvatar} name={p.oppName} score={p.oppScore} target={p.target} me={false} bg="#A5D68C" />
        <View style={styles.castle} pointerEvents="none">
          <Text style={{ fontSize: 56 }}>🏰</Text>
        </View>
      </View>
    </View>
  );
}

export function RaceTrack(props: RaceTrackProps) {
  return (
    <View style={styles.wrap}>
      {props.skin === 'balloon' ? <BalloonTrack {...props} /> : <DragonTrack {...props} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  sky: { height: SKY_H, borderRadius: 22, overflow: 'hidden', backgroundColor: '#C6EBFC', borderWidth: 3, borderColor: '#fff' },
  band: { position: 'absolute', left: 0, right: 0 },
  finish: { position: 'absolute', top: 6, left: 0, right: 0, alignItems: 'center' },
  finishText: { fontWeight: '900', fontSize: 13, color: colors.ink, letterSpacing: 1 },
  finishLine: { position: 'absolute', top: 30, left: 0, right: 0, height: 4, backgroundColor: '#fff', opacity: 0.85 },
  hill: { position: 'absolute', bottom: -30, left: -20, right: -20, height: 56, borderRadius: 100, backgroundColor: '#7ED66B' },
  balloonBody: { width: 62, height: 70, borderRadius: 35, alignItems: 'center', overflow: 'hidden' },
  balloonShine: { position: 'absolute', top: 10, left: 12, width: 14, height: 20, borderRadius: 10, backgroundColor: '#ffffff88' },
  balloonStripe: { position: 'absolute', top: 0, bottom: 0, width: 14 },
  ropes: { flexDirection: 'row', width: 30, height: 10, justifyContent: 'space-between' },
  rope: { width: 2, height: 10, backgroundColor: '#8A5A2B' },
  basket: { width: 40, height: 34, borderRadius: 8, backgroundColor: '#E0A460', borderWidth: 2, borderColor: '#B97B35', alignItems: 'center', justifyContent: 'center' },
  nameTag: { marginTop: 4, backgroundColor: '#ffffffdd', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, maxWidth: 150 },
  nameText: { fontSize: 12, fontWeight: '800', color: colors.ink },
  dragonTrack: { borderRadius: 22, overflow: 'hidden', borderWidth: 3, borderColor: '#fff', backgroundColor: '#B7E4A0' },
  lane: { height: LANE_H },
  laneLabel: { position: 'absolute', top: 3, left: 8, fontSize: 12, fontWeight: '800', color: colors.ink, maxWidth: '70%' },
  laneDash: { position: 'absolute', bottom: 6, left: 0, right: 64, height: 0, borderTopWidth: 3, borderStyle: 'dashed', borderColor: '#ffffff99' },
  knight: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#ffffff' },
  flame: { position: 'absolute', right: -12, top: -2, fontSize: 18 },
  castle: { position: 'absolute', right: 4, top: 0, bottom: 0, width: 64, alignItems: 'center', justifyContent: 'center' },
  warn: { backgroundColor: '#FF6B3D', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, marginBottom: 8, alignItems: 'center' },
  warnText: { color: '#fff', fontWeight: '900', fontSize: 16 },
});
