import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Button } from '../common/Button';
import { PresetScenarios } from '../../constants/scenarios';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../../constants/theme';
import type { ScenarioAdjustment } from '../../types';

const PRESET_ICONS: Record<string, string> = {
  overfeeding: '🍖',
  'aeration-failure': '💨',
  'high-stocking': '🐟',
  'heat-wave': '☀️',
  'algae-bloom': '🌿',
};


const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
  },
  sectionLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
  },
  presetsScroll: {
    marginBottom: Spacing.lg,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingRight: Spacing.md,
  },
  presetCard: {
    width: 120,
    borderRadius: BorderRadius.xl,
    padding: Spacing.sm,
    borderWidth: 1.5,
  },
  presetCardActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  presetCardInactive: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  presetIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  presetName: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    marginBottom: 3,
  },
  presetNameActive: { color: Colors.textInverse },
  presetNameInactive: { color: Colors.textPrimary },
  presetDesc: {
    fontSize: 10,
    lineHeight: 13,
  },
  presetDescActive: { color: 'rgba(255,255,255,0.75)' },
  presetDescInactive: { color: Colors.textSecondary },
  adjustmentsCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadow.sm,
  },
  adjustmentsTitle: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  stepperContainer: {
    marginBottom: Spacing.md,
  },
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  stepperLabel: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.medium,
  },
  stepperValueBadge: {
    minWidth: 52,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
  },
  stepperValueBadgePositive: { backgroundColor: Colors.errorLight },
  stepperValueBadgeNegative: { backgroundColor: Colors.successLight },
  stepperValueBadgeZero: { backgroundColor: Colors.gray100 },
  stepperValueText: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
  },
  stepperValuePositive: { color: Colors.errorDark },
  stepperValueNegative: { color: Colors.successDark },
  stepperValueZero: { color: Colors.textTertiary },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stepperBtn: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.gray100,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  stepperBtnText: {
    fontSize: 20,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    lineHeight: 22,
  },
  track: {
    flex: 1,
    height: 6,
    backgroundColor: Colors.gray200,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: BorderRadius.full,
  },
  trackFillPositive: { backgroundColor: Colors.error },
  trackFillNegative: { backgroundColor: Colors.success },
  trackFillZero: { backgroundColor: Colors.gray300 },
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginBottom: Spacing.md,
  },
  durationSection: {},
  durationLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: Spacing.sm,
  },
  durationRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  durationBtn: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    borderWidth: 1,
  },
  durationBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  durationBtnInactive: {
    backgroundColor: Colors.gray50,
    borderColor: Colors.border,
  },
  durationBtnText: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
  },
  durationBtnTextActive: { color: Colors.textInverse },
  durationBtnTextInactive: { color: Colors.textSecondary },
  runSection: {
    marginBottom: Spacing.md,
  },
  noAdjustmentsHint: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
});

interface WhatIfPanelProps {
  onRun: (adjustments: ScenarioAdjustment, durationHours: number) => void;
  loading?: boolean;
}

interface StepperRowProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  unit?: string;
  min?: number;
  max?: number;
}

const StepperRow: React.FC<StepperRowProps> = ({
  label, value, onChange, step = 5, unit = '', min = -100, max = 100,
}) => {
  const dec = useCallback(() => onChange(Math.max(min, value - step)), [value, step, min, onChange]);
  const inc = useCallback(() => onChange(Math.min(max, value + step)), [value, step, max, onChange]);

  const isPos = value > 0;
  const isNeg = value < 0;
  const fillPct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));

  const badgeStyle = isPos ? styles.stepperValueBadgePositive : isNeg ? styles.stepperValueBadgeNegative : styles.stepperValueBadgeZero;
  const textStyle = isPos ? styles.stepperValuePositive : isNeg ? styles.stepperValueNegative : styles.stepperValueZero;
  const fillStyle = isPos ? styles.trackFillPositive : isNeg ? styles.trackFillNegative : styles.trackFillZero;

  return (
    <View style={styles.stepperContainer}>
      <View style={styles.stepperRow}>
        <Text style={styles.stepperLabel}>{label}</Text>
        <View style={[styles.stepperValueBadge, badgeStyle]}>
          <Text style={[styles.stepperValueText, textStyle]}>
            {isPos ? '+' : ''}{value}{unit ? unit : ''}
          </Text>
        </View>
      </View>
      <View style={styles.stepperControls}>
        <TouchableOpacity onPress={dec} style={styles.stepperBtn} activeOpacity={0.7}>
          <Text style={styles.stepperBtnText}>−</Text>
        </TouchableOpacity>
        <View style={styles.track}>
          <View style={[styles.trackFill, fillStyle, { width: `${fillPct}%` }]} />
        </View>
        <TouchableOpacity onPress={inc} style={styles.stepperBtn} activeOpacity={0.7}>
          <Text style={styles.stepperBtnText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export const WhatIfPanel: React.FC<WhatIfPanelProps> = ({ onRun, loading = false }) => {
  const [adjustments, setAdjustments] = useState<ScenarioAdjustment>({});
  const [durationHours, setDurationHours] = useState(6);
  const [activePreset, setActivePreset] = useState<string | null>(null);

  const updateField = (field: keyof ScenarioAdjustment, value: number) => {
    setAdjustments((prev) => ({ ...prev, [field]: value }));
    setActivePreset(null);
  };

  const applyPreset = (preset: (typeof PresetScenarios)[0]) => {
    setAdjustments(preset.adjustments);
    setDurationHours(preset.durationHours);
    setActivePreset(preset.id);
  };

  const handleRun = () => {
    const meaningful = Object.entries(adjustments).filter(
      ([k, v]) => !['stationId', 'speciesKey'].includes(k) && v !== 0 && v !== undefined
    );
    if (meaningful.length === 0) return;
    onRun(adjustments, durationHours);
  };

  const hasAdjustments = Object.entries(adjustments).some(
    ([k, v]) => !['stationId', 'speciesKey'].includes(k) && v !== 0 && v !== undefined
  );

  return (
    <View style={styles.wrapper}>
      {/* Preset Scenarios */}
      <Text style={styles.sectionLabel}>Quick Scenarios</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.presetsScroll}
        contentContainerStyle={styles.presetsRow}
      >
        {PresetScenarios.map((preset) => {
          const isActive = activePreset === preset.id;
          return (
            <TouchableOpacity
              key={preset.id}
              onPress={() => applyPreset(preset)}
              activeOpacity={0.8}
              style={[styles.presetCard, isActive ? styles.presetCardActive : styles.presetCardInactive]}
            >
              <Text style={styles.presetIcon}>{PRESET_ICONS[preset.id] ?? '⚙️'}</Text>
              <Text style={[styles.presetName, isActive ? styles.presetNameActive : styles.presetNameInactive]}>
                {preset.name}
              </Text>
              <Text style={[styles.presetDesc, isActive ? styles.presetDescActive : styles.presetDescInactive]}>
                {preset.description}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Manual Adjustments */}
      <Text style={styles.sectionLabel}>Manual Adjustments</Text>
      <View style={styles.adjustmentsCard}>
        <StepperRow
          label="Feeding Rate"
          value={adjustments.feedingRatePercentChange ?? 0}
          onChange={(v) => updateField('feedingRatePercentChange', v)}
          step={10} unit="%" min={-50} max={100}
        />
        <StepperRow
          label="Aeration Hours"
          value={adjustments.aerationHoursChange ?? 0}
          onChange={(v) => updateField('aerationHoursChange', v)}
          step={1} unit="h" min={-12} max={12}
        />
        <StepperRow
          label="Stock Density"
          value={adjustments.stockDensityPercentChange ?? 0}
          onChange={(v) => updateField('stockDensityPercentChange', v)}
          step={10} unit="%" min={-50} max={200}
        />
        <StepperRow
          label="Temperature Offset"
          value={adjustments.temperatureOffsetCelsius ?? 0}
          onChange={(v) => updateField('temperatureOffsetCelsius', v)}
          step={1} unit="°C" min={-5} max={10}
        />
        <StepperRow
          label="Turbidity Offset"
          value={adjustments.turbidityOffsetNTU ?? 0}
          onChange={(v) => updateField('turbidityOffsetNTU', v)}
          step={5} unit=" NTU" min={-20} max={100}
        />

        <View style={styles.divider} />

        {/* Duration */}
        <View style={styles.durationSection}>
          <Text style={styles.durationLabel}>Forecast Duration</Text>
          <View style={styles.durationRow}>
            {[2, 4, 6, 12, 24].map((h) => {
              const isSel = durationHours === h;
              return (
                <TouchableOpacity
                  key={h}
                  onPress={() => setDurationHours(h)}
                  activeOpacity={0.75}
                  style={[styles.durationBtn, isSel ? styles.durationBtnActive : styles.durationBtnInactive]}
                >
                  <Text style={[styles.durationBtnText, isSel ? styles.durationBtnTextActive : styles.durationBtnTextInactive]}>
                    {h}h
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      {/* Run Button */}
      <View style={styles.runSection}>
        <Button
          title={loading ? 'Running…' : 'Run Prediction'}
          onPress={handleRun}
          loading={loading}
          disabled={!hasAdjustments || loading}
        />
        {!hasAdjustments && (
          <Text style={styles.noAdjustmentsHint}>Select a quick scenario or adjust a parameter above</Text>
        )}
      </View>
    </View>
  );
};
