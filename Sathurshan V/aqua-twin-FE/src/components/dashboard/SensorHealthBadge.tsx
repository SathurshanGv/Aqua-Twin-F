import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { SensorHealth } from '../../types';
import { Colors, Typography, BorderRadius } from '../../constants/theme';

interface SensorHealthBadgeProps {
  health: SensorHealth | null;
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  text: {
    fontSize: Typography.xs,
    fontWeight: Typography.semibold,
  },
});

const STATUS_STYLE: Record<string, { bg: string; border: string; dot: string; text: string; label: string }> = {
  ok: { bg: Colors.successLight, border: Colors.success, dot: Colors.success, text: Colors.successDark, label: 'Sensors Live' },
  degraded: { bg: Colors.warningLight, border: Colors.warning, dot: Colors.warning, text: Colors.warningDark, label: 'Sensors Unstable' },
  offline: { bg: Colors.errorLight, border: Colors.error, dot: Colors.error, text: Colors.errorDark, label: 'Sensor Offline' },
  unknown: { bg: Colors.gray100, border: Colors.gray300, dot: Colors.gray400, text: Colors.textSecondary, label: 'Sensor Status Unknown' },
};

export const SensorHealthBadge: React.FC<SensorHealthBadgeProps> = ({ health }) => {
  const s = STATUS_STYLE[health?.status ?? 'unknown'] ?? STATUS_STYLE.unknown;
  const label = health?.lastReason && health.status !== 'ok'
    ? `${s.label} · ${health.lastReason.replace(/_/g, ' ')}`
    : s.label;

  return (
    <View style={[styles.badge, { backgroundColor: s.bg, borderColor: s.border }]}>
      <View style={[styles.dot, { backgroundColor: s.dot }]} />
      <Text style={[styles.text, { color: s.text }]}>{label}</Text>
    </View>
  );
};
