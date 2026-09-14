import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../../constants/theme';
import { formatDateShort } from '../../utils/formatters';
import type { SavedScenario } from '../../types';

const ADJUSTMENT_META: Record<string, { label: string; unit: string; icon: string }> = {
  feedingRatePercentChange:  { label: 'Feeding Rate',       unit: '%',   icon: '🍖' },
  aerationHoursChange:       { label: 'Aeration',           unit: 'h',   icon: '💨' },
  stockDensityPercentChange: { label: 'Stock Density',      unit: '%',   icon: '🐟' },
  temperatureOffsetCelsius:  { label: 'Temperature Offset', unit: '°C',  icon: '🌡' },
  turbidityOffsetNTU:        { label: 'Turbidity',          unit: ' NTU',icon: '🌊' },
};

const STATION_ICONS: Record<string, string> = {
  station1: '🐟',
  station2: '🐠',
  station3: '🌊',
};

const styles = StyleSheet.create({
  card: {
    marginBottom: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
    ...Shadow.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.gray100,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  iconText: { fontSize: 18 },
  titleBlock: { flex: 1 },
  title: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: Spacing.xs,
  },
  metaText: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
  },
  metaDot: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
  },
  durationPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.gray100,
  },
  durationText: {
    fontSize: 11,
    fontWeight: Typography.bold,
    color: Colors.textSecondary,
  },
  adjustmentsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    gap: Spacing.xs,
  },
  adjChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.gray50,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    gap: 3,
  },
  adjChipPositive: { borderColor: '#FCA5A5', backgroundColor: Colors.errorLight },
  adjChipNegative: { borderColor: '#6EE7B7', backgroundColor: Colors.successLight },
  adjIcon: { fontSize: 11 },
  adjLabel: { fontSize: 11, color: Colors.textSecondary },
  adjValue: {
    fontSize: 11,
    fontWeight: Typography.bold,
  },
  adjValuePositive: { color: Colors.errorDark },
  adjValueNegative: { color: Colors.successDark },
  adjValueZero: { color: Colors.textTertiary },
  notes: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
  },
});

interface ScenarioCardProps {
  scenario: SavedScenario;
  onPress?: (scenario: SavedScenario) => void;
}

export const ScenarioCard: React.FC<ScenarioCardProps> = ({ scenario, onPress }) => {
  const createdDate = formatDateShort(scenario.createdAt);
  const stationIcon = STATION_ICONS[scenario.pondId] ?? '🧪';

  const meaningfulAdj = Object.entries(scenario.adjustments).filter(
    ([k, v]) => !['stationId', 'speciesKey'].includes(k) && v !== 0 && v !== undefined
  );

  return (
    <TouchableOpacity onPress={() => onPress?.(scenario)} activeOpacity={0.85}>
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconText}>{stationIcon}</Text>
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.title}>
              Scenario #{scenario.scenarioId.slice(-6).toUpperCase()}
            </Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaText}>{scenario.pondId}</Text>
              <Text style={styles.metaDot}>·</Text>
              <Text style={styles.metaText}>{createdDate}</Text>
            </View>
          </View>
          <View style={styles.durationPill}>
            <Text style={styles.durationText}>{scenario.durationHours}h</Text>
          </View>
        </View>

        {meaningfulAdj.length > 0 && (
          <View style={styles.adjustmentsRow}>
            {meaningfulAdj.map(([key, val]) => {
              const meta = ADJUSTMENT_META[key];
              if (!meta) return null;
              const numVal = typeof val === 'number' ? val : Number(val);
              const isPos = numVal > 0;
              const isNeg = numVal < 0;
              return (
                <View key={key} style={[
                  styles.adjChip,
                  isPos ? styles.adjChipPositive : isNeg ? styles.adjChipNegative : null,
                ]}>
                  <Text style={styles.adjIcon}>{meta.icon}</Text>
                  <Text style={styles.adjLabel}>{meta.label}</Text>
                  <Text style={[styles.adjValue, isPos ? styles.adjValuePositive : isNeg ? styles.adjValueNegative : styles.adjValueZero]}>
                    {isPos ? '+' : ''}{numVal}{meta.unit}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {scenario.notes && (
          <Text style={styles.notes}>{scenario.notes}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
};
