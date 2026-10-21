/**
 * PipelineFlow — live data-flow strip showing readings traveling
 * ESP32 → Upstash → Aquavolt → AquaTwin → App.
 *
 * Driven by the Aquavolt gateway's /api/validation-stats (5s poll).
 * Each time `received` increments, a pulse animates across the hops —
 * green = accepted, amber = flagged, red = rejected. The pulse carries
 * the actual reading values. Tap a stage for a tooltip describing the
 * payload that hop transfers. The dashed zone marks the hops that run
 * over Railway private networking.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AQUAVOLT_API_URL } from '@env';
import { Colors } from '../../constants/theme';

const AQUAVOLT = AQUAVOLT_API_URL;

interface ValidationStats {
  received: number;
  accepted: number;
  flagged: number;
  rejected: number;
  lastReading?: { ph: number; temp: number } | null;
  health: { status: string; lastReason?: string | null };
}

const STAGES = ['ESP32', 'Upstash', 'Aquavolt', 'AquaTwin', 'App'] as const;
type Stage = (typeof STAGES)[number];
const PRIVATE_ZONE_LEFT = '33%';
const PRIVATE_ZONE_WIDTH = '65%';

const VERDICT_COLOR = {
  accept: Colors.success,
  flag: Colors.warning,
  reject: Colors.error,
} as const;

type Verdict = keyof typeof VERDICT_COLOR;

const fmt = (v: number | undefined, dp = 2) =>
  v === undefined || !Number.isFinite(v) ? 'n/a' : v.toFixed(dp);

/** Payload each hop transfers — live values where available. */
function stageTip(
  stage: Stage,
  r: { ph: number; temp: number } | null | undefined,
  verdict: Verdict,
  reason: string | null,
): { title: string; lines: string[] } {
  switch (stage) {
    case 'ESP32':
      return {
        title: 'Sensor read',
        lines: [
          `GPIO35 → pH ${fmt(r?.ph)}`,
          `GPIO4  → ${r?.temp === undefined ? 'n/a' : `${fmt(r.temp, 1)}°C`}`,
          'MQTT + HTTPS POST',
        ],
      };
    case 'Upstash':
      return {
        title: 'RPUSH pond:readings',
        lines: [`{ ph: ${fmt(r?.ph)}, temp: ${fmt(r?.temp, 1)}, ts }`, 'instant queue — 1–3s path'],
      };
    case 'Aquavolt':
      return {
        title: 'Validator',
        lines: [
          `verdict → ${verdict}${reason ? ` (${reason})` : ''}`,
          `→ sync { ph, temp, DO, quality }`,
        ],
      };
    case 'AquaTwin':
      return {
        title: 'Ingest + persist',
        lines: ['predict DO → MongoDB', 'emit socket pond:update'],
      };
    case 'App':
      return {
        title: 'Socket.IO pond:update',
        lines: ['cards · tank · health badge', `health: ${verdict === 'reject' ? 'offline' : 'ok'}`],
      };
  }
}

export const PipelineFlow: React.FC = () => {
  const [stats, setStats] = useState<ValidationStats | null>(null);
  const [pulseVerdict, setPulseVerdict] = useState<Verdict>('accept');
  const [pulseValue, setPulseValue] = useState<string | null>(null);
  const [lastReason, setLastReason] = useState<string | null>(null);
  const [tip, setTip] = useState<Stage | null>(null);

  // Travel animation — one pulse sweeps the strip when a reading arrives.
  const travel = useRef(new Animated.Value(0)).current;
  const prevCounts = useRef({ received: 0, rejected: 0, flagged: 0 });
  const travelAnim = useRef<Animated.CompositeAnimation | null>(null);
  const tipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const firePulse = (verdict: Verdict, r?: { ph: number; temp: number } | null) => {
    setPulseVerdict(verdict);
    if (r) {
      const tempTxt = Number.isFinite(r.temp) ? `${r.temp.toFixed(1)}°C` : 'n/a';
      const phTxt = Number.isFinite(r.ph) ? r.ph.toFixed(2) : 'n/a';
      setPulseValue(`pH ${phTxt} · ${tempTxt}`);
    }
    travelAnim.current?.stop();
    travel.setValue(0);
    travelAnim.current = Animated.timing(travel, {
      toValue: 1,
      duration: 1400,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    });
    travelAnim.current.start();
  };

  const toggleTip = (s: Stage) => {
    setTip((cur) => (cur === s ? null : s));
    if (tipTimer.current) clearTimeout(tipTimer.current);
    tipTimer.current = setTimeout(() => setTip(null), 6000); // auto-hide
  };

  useEffect(() => {
    const poll = async () => {
      try {
        const res = await fetch(`${AQUAVOLT}/api/validation-stats`);
        const d: ValidationStats = await res.json();
        setStats(d);

        const prev = prevCounts.current;
        if (prev.received > 0 && d.received > prev.received) {
          const verdict: Verdict =
            d.rejected > prev.rejected ? 'reject'
            : d.flagged > prev.flagged ? 'flag'
            : 'accept';
          firePulse(verdict, d.lastReading);
        }
        if (prev.received === 0) prev.received = d.received; // baseline on first poll
        prevCounts.current = { received: d.received, rejected: d.rejected, flagged: d.flagged };
        const rs = d.health?.lastReason ?? null;
        if (rs) setLastReason(rs);
      } catch {
        // Gateway unreachable — keep last state, strip dims to offline color
      }
    };
    poll();
    const t = setInterval(poll, 5000);
    return () => clearInterval(t);
  }, []);

  const offline = !stats || stats.health.status === 'offline';
  const linkColor = offline ? Colors.gray300 : Colors.primaryLight;

  const left = travel.interpolate({ inputRange: [0, 1], outputRange: ['0%', '92%'] });

  const tipIdx = tip ? STAGES.indexOf(tip) : -1;
  // Node center = i*20 + 8 (%). Clamp so the bubble stays inside the card.
  const tipCenter = Math.max(16, Math.min(84, tipIdx * 20 + 8));
  const tipContent = tip ? stageTip(tip, stats?.lastReading, pulseVerdict, lastReason) : null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Live Pipeline</Text>
        <Text style={[styles.counts, offline && { color: Colors.error }]}>
          {stats
            ? `${stats.accepted}✓ ${stats.flagged}⚑ ${stats.rejected}✕`
            : 'connecting…'}
        </Text>
      </View>

      <View style={styles.track}>
        {/* private-network boundary — covers the in-Railway hops */}
        <View
          style={[styles.privateZone, { left: PRIVATE_ZONE_LEFT, width: PRIVATE_ZONE_WIDTH }]}
          pointerEvents="none"
        >
          <Text style={styles.privateLabel}>railway private network</Text>
        </View>

        {/* link lines */}
        {STAGES.slice(0, -1).map((s, i) => (
          <View
            key={`link-${s}`}
            style={[
              styles.link,
              { backgroundColor: linkColor, left: `${(i + 1) * 20 - 9}%` },
            ]}
          />
        ))}

        {/* stage nodes — tap for payload tooltip */}
        {STAGES.map((s, i) => (
          <TouchableOpacity
            key={s}
            activeOpacity={0.7}
            onPress={() => toggleTip(s)}
            style={[styles.nodeWrap, { left: `${i * 20}%` }]}
          >
            <View
              style={[
                styles.node,
                { borderColor: tip === s ? Colors.primary : linkColor },
                tip === s && { borderWidth: 3 },
              ]}
            >
              <View style={[styles.nodeDot, { backgroundColor: offline ? Colors.gray400 : Colors.primary }]} />
            </View>
            <Text style={styles.nodeLabel}>{s}</Text>
          </TouchableOpacity>
        ))}

        {/* traveling pulse — carries the reading values through the hops */}
        <Animated.View
          // @ts-ignore web/native both accept percentage left on Animated
          style={[styles.pulseWrap, { left }]}
        >
          {pulseValue && (
            <Text
              style={[styles.pulseLabel, { color: VERDICT_COLOR[pulseVerdict] }]}
              numberOfLines={1}
            >
              {pulseValue}
            </Text>
          )}
          <View style={[styles.pulseDot, { backgroundColor: VERDICT_COLOR[pulseVerdict] }]} />
        </Animated.View>

        {/* payload tooltip */}
        {tip && tipContent && (
          <View style={[styles.tooltip, { left: `${tipCenter}%` }]} pointerEvents="none">
            <View style={styles.tooltipCaret} />
            <Text style={styles.tooltipTitle}>{tipContent.title}</Text>
            {tipContent.lines.map((l, j) => (
              <Text key={j} style={styles.tooltipLine}>{l}</Text>
            ))}
          </View>
        )}
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.footerText}>
          {offline
            ? `sensors offline${lastReason ? ` — last: ${lastReason}` : ''} · tap a node for its payload`
            : `last hop: ${stats?.health.status} · tap a node for its payload`}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.gray200,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  title: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary },
  counts: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  track: { height: 108, position: 'relative' },
  privateZone: {
    position: 'absolute',
    top: 4,
    bottom: 44,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.primaryLight,
    borderRadius: 10,
  },
  privateLabel: {
    position: 'absolute',
    top: -7,
    alignSelf: 'center',
    fontSize: 8,
    fontWeight: '600',
    color: Colors.primaryLight,
    backgroundColor: Colors.white,
    paddingHorizontal: 4,
  },
  link: {
    position: 'absolute',
    top: 33,
    height: 2,
    width: '11%',
    borderRadius: 1,
  },
  nodeWrap: { position: 'absolute', top: 18, alignItems: 'center', width: '16%' },
  node: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeDot: { width: 10, height: 10, borderRadius: 5 },
  nodeLabel: { fontSize: 9, color: Colors.textSecondary, marginTop: 3 },
  pulseWrap: {
    position: 'absolute',
    top: 6,
    width: 110,
    marginLeft: -55, // center on the animated position
    alignItems: 'center',
    zIndex: 1,
  },
  pulseLabel: { fontSize: 8, fontWeight: '700', marginBottom: 2 },
  pulseDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  tooltip: {
    position: 'absolute',
    top: 56,
    width: 150,
    marginLeft: -75, // center under the tapped node
    backgroundColor: Colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.gray300,
    padding: 8,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
    zIndex: 5,
  },
  tooltipCaret: {
    position: 'absolute',
    top: -5,
    alignSelf: 'center',
    width: 10,
    height: 10,
    backgroundColor: Colors.white,
    borderLeftWidth: 1,
    borderTopWidth: 1,
    borderColor: Colors.gray300,
    transform: [{ rotate: '45deg' }],
  },
  tooltipTitle: { fontSize: 10, fontWeight: '700', color: Colors.textPrimary, marginBottom: 3 },
  tooltipLine: { fontSize: 9, color: Colors.textSecondary, fontFamily: 'monospace' },
  footerRow: { marginTop: 2 },
  footerText: { fontSize: 10, color: Colors.textSecondary },
});
