import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing, LayoutChangeEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  SpeciesConfig,
  BehaviorState,
  POSITION_Y,
  STRESS_POSITIONS,
  CRITICAL_POSITIONS,
} from '../../constants/aquavoltSpecies';

interface TankData {
  state: string;
  predictedDoPercent: number; // DO % saturation
  temperature: number;
  ph: number;
}

interface AquaTankProps {
  data: TankData;
  selectedSpecies: SpeciesConfig;
  behaviorState: BehaviorState;
}

const TANK_HEIGHT = 280;
const CREATURE_COUNT = 8;
const BUBBLE_COUNT = 15;

const STATE_COLORS = {
  0: { glow: '#34D399', core: '#10B981', dark: '#047857' },  // emerald
  1: { glow: '#FBBF24', core: '#F59E0B', dark: '#B45309' },  // amber
  2: { glow: '#F87171', core: '#EF4444', dark: '#B91C1C' },  // red
} as const;

/* ── Creature spawn spec (matches web dashboard) ── */
const CREATURES = [
  { id: 1, delay: 0,    speed: 17, xOffset: 18 },
  { id: 2, delay: 3,    speed: 20, xOffset: -12 },
  { id: 3, delay: 6.5,  speed: 23, xOffset: 30 },
  { id: 4, delay: 1.5,  speed: 25, xOffset: -22 },
  { id: 5, delay: 5,    speed: 22, xOffset: 8 },
  { id: 6, delay: 0.5,  speed: 12, xOffset: -30 },
  { id: 7, delay: 4,    speed: 14, xOffset: 5 },
  { id: 8, delay: 7.5,  speed: 16, xOffset: 38 },
];

interface BubbleSpec { id: number; delay: number; left: number; size: number; duration: number }

export const AquaTank: React.FC<AquaTankProps> = ({ data, selectedSpecies, behaviorState }) => {
  const [tankWidth, setTankWidth] = useState(0);

  /* ── Zone target ── */
  const targetZoneY =
    behaviorState === 0
      ? POSITION_Y[selectedSpecies.healthyPosition] ?? 50
      : behaviorState === 1
      ? STRESS_POSITIONS[selectedSpecies.type] ?? 80
      : CRITICAL_POSITIONS[selectedSpecies.type] ?? 5;

  const speedModifier = behaviorState === 1 ? 2.0 : behaviorState === 2 ? 0.5 : 1.0;
  const isMild = behaviorState === 1;
  const isCritical = behaviorState === 2;
  const isCrustacean =
    selectedSpecies.type === 'shrimp' ||
    selectedSpecies.type === 'crab' ||
    selectedSpecies.type === 'prawn';
  const colors = STATE_COLORS[behaviorState];

  /* ── Creature animation state ── */
  // One Animated.Value per creature for X swim + one per creature for Y zone
  const xAnims = useRef(CREATURES.map(() => new Animated.Value(0))).current;
  const yAnims = useRef(CREATURES.map(() => new Animated.Value(0.5))).current; // 0..1 of height
  const pulse = useRef(new Animated.Value(0.3)).current;
  const scanAnim = useRef(new Animated.Value(0)).current;

  // Rebuild X loops when behavior changes (swim pattern depends on state)
  useEffect(() => {
    if (!tankWidth) return;
    const loops: Animated.CompositeAnimation[] = [];

    CREATURES.forEach((c, i) => {
      const even = c.id % 2 === 0;
      let xRange: [number, number];
      if (isCrustacean && isCritical) {
        xRange = even ? [0.05, 0.10] : [0.90, 0.95]; // wall climbing
      } else if (isCrustacean && isMild) {
        xRange = even ? [0.10, 0.30] : [0.70, 0.90]; // wall pacing
      } else {
        xRange = even ? [-0.10, 1.10] : [1.10, -0.10]; // free swim
      }
      const [a, b] = xRange.map((v) => v * tankWidth);
      const duration = c.speed * speedModifier * 1000;
      xAnims[i].setValue(a);
      loops.push(
        Animated.loop(
          Animated.sequence([
            Animated.delay(c.delay * 1000),
            Animated.timing(xAnims[i], {
              toValue: b,
              duration,
              easing: Easing.linear,
              useNativeDriver: true,
            }),
            Animated.timing(xAnims[i], {
              toValue: a,
              duration: isCrustacean && behaviorState !== 0 ? duration : 0, // mirror for pacing/climbing
              easing: Easing.linear,
              useNativeDriver: true,
            }),
          ])
        )
      );
    });

    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [behaviorState, tankWidth, selectedSpecies.id]);

  // Zone transitions (rare — JS driver OK for top-percentage)
  useEffect(() => {
    CREATURES.forEach((c, i) => {
      const yDrift = (c.id % 2 === 0 ? 1 : -1) * (c.id * 2.5);
      const target = Math.min(95, Math.max(3, targetZoneY + yDrift)) / 100;
      Animated.timing(yAnims[i], {
        toValue: target,
        duration: 2500,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true, // translateY works on native driver
      }).start();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetZoneY]);

  // Glow pulse + scan line
  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.7, duration: 1500, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.3, duration: 1500, useNativeDriver: true }),
      ])
    );
    const scanLoop = Animated.loop(
      Animated.timing(scanAnim, { toValue: 1, duration: 4000, easing: Easing.linear, useNativeDriver: true })
    );
    pulseLoop.start();
    scanLoop.start();
    return () => { pulseLoop.stop(); scanLoop.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bubbles = useMemo<BubbleSpec[]>(
    () =>
      Array.from({ length: BUBBLE_COUNT }, (_, i) => ({
        id: i,
        delay: i * 1.0,
        left: 12 + Math.random() * 76,
        size: 4 + Math.random() * 6,
        duration: 6 + Math.random() * 5,
      })),
    []
  );

  const zoneLabel = isCritical ? 'Critical' : isMild ? 'Warning' : 'Healthy';
  const zoneConf = isCritical ? '98%' : isMild ? '82%' : '94%';
  const labelColor = isCritical ? '#DC2626' : isMild ? '#D97706' : '#059669';

  const onLayout = (e: LayoutChangeEvent) => setTankWidth(e.nativeEvent.layout.width);

  return (
    <View style={styles.tank} onLayout={onLayout}>
      {/* Water body */}
      <LinearGradient
        colors={['#E0F2FE', '#BAE6FD', '#38BDF8']}
        style={StyleSheet.absoluteFill}
      />
      {/* Deep water overlay */}
      <LinearGradient
        colors={['transparent', 'rgba(3,105,161,0.5)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Light rays */}
      <View style={[styles.ray, { left: '55%', transform: [{ rotate: '-12deg' }] }]} pointerEvents="none">
        <LinearGradient colors={['rgba(255,255,255,0.55)', 'transparent']} style={styles.rayFill} />
      </View>
      <View style={[styles.ray, styles.rayNarrow, { left: '20%', transform: [{ rotate: '12deg' }] }]} pointerEvents="none">
        <LinearGradient colors={['rgba(255,255,255,0.45)', 'transparent']} style={styles.rayFill} />
      </View>
      {/* Surface caustic */}
      <LinearGradient
        colors={['rgba(255,255,255,0.8)', 'transparent']}
        style={styles.caustic}
        pointerEvents="none"
      />
      {/* Scan line */}
      <Animated.View
        style={[
          styles.scanLine,
          { transform: [{ translateY: scanAnim.interpolate({ inputRange: [0, 1], outputRange: [0, TANK_HEIGHT] }) }] },
        ]}
        pointerEvents="none"
      />

      {/* Zone indicators (right edge) */}
      <View style={styles.zones} pointerEvents="none">
        {['CRITICAL', 'OPTIMAL', 'POOR'].map((z) => (
          <View key={z} style={styles.zoneRow}>
            <Text style={styles.zoneText}>{z}</Text>
            <View style={styles.zoneLine} />
          </View>
        ))}
      </View>

      {/* Bubbles */}
      {bubbles.map((b) => (
        <RisingBubble key={b.id} spec={b} />
      ))}

      {/* Creatures */}
      {tankWidth > 0 &&
        CREATURES.map((c, i) => {
          const showTag = c.id === 1 || c.id === 4;
          return (
            <Animated.View
              key={c.id}
              style={[
                styles.creatureTrack,
                {
                  transform: [
                    { translateX: xAnims[i] },
                    { translateY: Animated.add(
                        yAnims[i].interpolate({ inputRange: [0, 1], outputRange: [0, TANK_HEIGHT - 40] }),
                        c.xOffset
                      ) },
                  ],
                },
              ]}
            >
              <View style={styles.creature}>
                <Animated.View style={[styles.glow, { backgroundColor: colors.glow, opacity: pulse }]} />
                <View style={styles.sphere}>
                  <View style={[styles.core, { backgroundColor: colors.core }]} />
                </View>
              </View>
              {showTag && (
                <View style={styles.tag}>
                  <View style={styles.tagHeader}>
                    <View style={[styles.tagDot, { backgroundColor: colors.core }]} />
                    <Text style={styles.tagSpecies}>{selectedSpecies.name}</Text>
                  </View>
                  <Text style={styles.tagStatus}>
                    Status: <Text style={{ color: labelColor }}>{zoneLabel}</Text>
                    <Text style={styles.tagConf}>  ({zoneConf})</Text>
                  </Text>
                </View>
              )}
            </Animated.View>
          );
        })}

      {/* Bottom label overlay */}
      <View style={styles.overlay}>
        <View style={styles.overlayRow}>
          <View style={[styles.liveDot, { backgroundColor: colors.core }]} />
          <Text style={styles.overlayTitle}>Digital Twin · {selectedSpecies.emoji}</Text>
        </View>
        <Text style={styles.overlaySub}>
          DO: {data.predictedDoPercent.toFixed(1)}% · T: {data.temperature.toFixed(1)}°C · pH: {data.ph.toFixed(2)}
        </Text>
      </View>
    </View>
  );
};

/* Rising bubble — self-contained loop */
const RisingBubble: React.FC<{ spec: BubbleSpec }> = ({ spec }) => {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(spec.delay * 1000),
        Animated.timing(anim, {
          toValue: 1,
          duration: spec.duration * 1000,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(anim, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View
      style={[
        styles.bubble,
        {
          left: `${spec.left}%`,
          width: spec.size,
          height: spec.size,
          borderRadius: spec.size / 2,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, -TANK_HEIGHT - 20] }) }],
          opacity: anim.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, 0.7, 0.7, 0] }),
        },
      ]}
      pointerEvents="none"
    />
  );
};

const styles = StyleSheet.create({
  tank: {
    height: TANK_HEIGHT,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  ray: {
    position: 'absolute',
    top: -TANK_HEIGHT * 0.2,
    width: '33%',
    height: TANK_HEIGHT * 1.4,
    opacity: 0.5,
  },
  rayNarrow: { width: '25%', opacity: 0.4 },
  rayFill: { flex: 1 },
  caustic: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 20,
    borderTopWidth: 2,
    borderTopColor: 'rgba(255,255,255,0.9)',
    zIndex: 10,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.45)',
    shadowColor: '#fff',
    shadowOpacity: 0.8,
    shadowRadius: 6,
    zIndex: 20,
  },
  zones: {
    position: 'absolute',
    right: 12,
    top: 0,
    bottom: 0,
    justifyContent: 'space-between',
    paddingVertical: 40,
    opacity: 0.7,
    zIndex: 10,
  },
  zoneRow: { flexDirection: 'row', alignItems: 'center' },
  zoneText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 2,
    color: '#0369A1',
    marginRight: 6,
  },
  zoneLine: { width: 20, height: 1, backgroundColor: '#0369A1' },
  bubble: {
    position: 'absolute',
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    zIndex: 10,
  },
  creatureTrack: {
    position: 'absolute',
    left: 0,
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 15,
  },
  creature: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    opacity: 0.5,
    // blur approximation: larger soft-edged circle behind sphere
    transform: [{ scale: 1.2 }],
  },
  sphere: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  core: { width: 8, height: 8, borderRadius: 4 },
  tag: {
    position: 'absolute',
    top: -52,
    left: 8,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    zIndex: 50,
  },
  tagHeader: { flexDirection: 'row', alignItems: 'center' },
  tagDot: { width: 6, height: 6, borderRadius: 3, marginRight: 5 },
  tagSpecies: { fontSize: 9, fontWeight: '700', color: '#1F2937', letterSpacing: 0.5, textTransform: 'uppercase' },
  tagStatus: { fontSize: 10, fontWeight: '500', color: '#4B5563', marginTop: 1 },
  tagConf: { color: '#9CA3AF' },
  overlay: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#ECEDF2',
    zIndex: 20,
  },
  overlayRow: { flexDirection: 'row', alignItems: 'center' },
  liveDot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  overlayTitle: { fontSize: 10, fontWeight: '700', color: '#1A1D2B' },
  overlaySub: { fontSize: 9, color: '#8B8FA3', marginTop: 2 },
});
