import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { formatValue } from '../../utils/formatters';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../../constants/theme';
import type { ScenarioResult } from '../../types';

type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

const RISK_CONFIG: Record<RiskLevel, { bg: string; border: string; text: string; label: string; icon: string }> = {
  low:      { bg: Colors.successLight, border: Colors.success,  text: Colors.successDark,  label: 'Low Risk',      icon: '🛡' },
  medium:   { bg: Colors.warningLight, border: Colors.warning,  text: Colors.warningDark,  label: 'Medium Risk',   icon: '⚠️' },
  high:     { bg: Colors.errorLight,   border: Colors.error,    text: Colors.errorDark,    label: 'High Risk',     icon: '🔴' },
  critical: { bg: '#FFF0F0',           border: Colors.errorDark, text: Colors.errorDark,   label: 'Critical Risk', icon: '🚨' },
};

const SOURCE_CONFIG = {
  'ml-model':  { label: 'ML Model (AI)',     bg: Colors.success },
  'simulated': { label: 'Local Simulation',  bg: Colors.warning },
  'rule-based':{ label: 'Rule-Based Engine', bg: Colors.gray400 },
};

const styles = StyleSheet.create({
  container: { marginBottom: Spacing.md },

  sectionLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
  },

  /* Hero Card */
  heroCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    ...Shadow.md,
  },
  heroLeft: { flex: 1 },
  heroIcon: { fontSize: 28, marginBottom: 4 },
  heroRiskLabel: {
    fontSize: Typography.lg,
    fontWeight: Typography.extrabold,
  },
  heroRiskSub: {
    fontSize: Typography.xs,
    marginTop: 2,
    opacity: 0.75,
  },
  heroRight: { alignItems: 'flex-end' },
  heroConfLabel: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroConfValue: {
    fontSize: Typography.xxl,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
  },
  heroConfSub: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
  },

  /* Source badge */
  sourceBadge: {
    alignSelf: 'flex-start',
    borderRadius: BorderRadius.full,
    paddingVertical: 3,
    paddingHorizontal: Spacing.sm,
    marginBottom: Spacing.md,
  },
  sourceBadgeText: {
    fontSize: 11,
    fontWeight: Typography.bold,
    color: Colors.textInverse,
  },

  /* Parameter Table */
  tableCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadow.sm,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingBottom: Spacing.sm,
    marginBottom: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  thParam: { flex: 1, fontSize: Typography.xs, fontWeight: Typography.bold, color: Colors.textTertiary, textTransform: 'uppercase' },
  thBefore: { width: 68, fontSize: Typography.xs, fontWeight: Typography.bold, color: Colors.textTertiary, textAlign: 'right' },
  thArrow: { width: 28 },
  thAfter: { width: 68, fontSize: Typography.xs, fontWeight: Typography.bold, color: Colors.textTertiary, textAlign: 'right' },

  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  tableRowLast: { borderBottomWidth: 0 },
  paramName: { flex: 1, fontSize: Typography.sm, color: Colors.textPrimary, fontWeight: Typography.medium },
  beforeVal: { width: 68, textAlign: 'right', fontSize: Typography.sm, color: Colors.textTertiary },
  arrowCell: { width: 28, alignItems: 'center' },
  arrowUp:   { fontSize: 13, color: Colors.error, fontWeight: Typography.bold },
  arrowDown: { fontSize: 13, color: Colors.success, fontWeight: Typography.bold },
  arrowSame: { fontSize: 13, color: Colors.textTertiary },
  afterVal:  { width: 68, textAlign: 'right', fontSize: Typography.sm, fontWeight: Typography.bold },
  afterValUp:   { color: Colors.error },
  afterValDown: { color: Colors.success },
  afterValSame: { color: Colors.textSecondary },

  /* Projected Effects */
  effectsCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadow.sm,
  },
  effectRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  effectRowLast: { borderBottomWidth: 0 },
  effectBadge: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
    marginTop: 1,
  },
  effectBadgeUp:   { backgroundColor: Colors.errorLight },
  effectBadgeDown: { backgroundColor: Colors.successLight },
  effectBadgeStable: { backgroundColor: Colors.gray100 },
  effectBadgeIcon: { fontSize: 14 },
  effectBody: { flex: 1 },
  effectTitle: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
    textTransform: 'capitalize',
    marginBottom: 2,
  },
  effectRationale: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    lineHeight: 17,
  },
  effectPct: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    marginTop: 2,
  },
  effectPctUp:   { color: Colors.errorDark },
  effectPctDown: { color: Colors.successDark },
  effectPctStable: { color: Colors.textTertiary },

  /* Recommendation */
  recCard: {
    backgroundColor: Colors.infoLight,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  recTitle: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.infoDark,
  },
  recText: {
    fontSize: Typography.sm,
    color: Colors.infoDark,
    lineHeight: 20,
    opacity: 0.85,
  },
});

interface PredictionResultProps {
  result: ScenarioResult;
}

export const PredictionResult: React.FC<PredictionResultProps> = ({ result }) => {
  const base = result.baseState;
  const predicted = result.predictedState;
  const risk = RISK_CONFIG[result.riskLevel] ?? RISK_CONFIG.medium;
  const effects = result.projectedEffects ?? {};
  const effectEntries = Object.entries(effects);

  const params = [
    { key: 'temperature',    label: 'Temperature', unit: '°C' },
    { key: 'ph',             label: 'pH',          unit: '' },
    { key: 'dissolvedOxygen',label: 'Dissolved O₂', unit: ' mg/L' },
    { key: 'ammonia',        label: 'Ammonia',     unit: ' mg/L' },
    { key: 'turbidity',      label: 'Turbidity',   unit: ' NTU' },
  ];

  const visibleParams = params.filter((p) => {
    const b = base ? (base as Record<string, number>)[p.key] : undefined;
    const a = predicted ? (predicted as Record<string, number>)[p.key] : undefined;
    return b !== undefined || a !== undefined;
  });

  const source = result.source as keyof typeof SOURCE_CONFIG | undefined;
  const sourceConf = source ? SOURCE_CONFIG[source] : null;

  return (
    <View style={styles.container}>
      <Text style={styles.sectionLabel}>Prediction Result</Text>

      {/* Hero Risk + Confidence — subtle vertical gradient for depth */}
      <LinearGradient
        colors={[risk.bg, Colors.surface]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.heroCard, { borderColor: risk.border }]}
      >
        <View style={styles.heroLeft}>
          <Text style={styles.heroIcon}>{risk.icon}</Text>
          <Text style={[styles.heroRiskLabel, { color: risk.text }]}>{risk.label}</Text>
          <Text style={[styles.heroRiskSub, { color: risk.text }]}>
            {result.riskLevel === 'low' ? 'Conditions look safe' :
             result.riskLevel === 'medium' ? 'Monitor closely' :
             result.riskLevel === 'high' ? 'Action recommended soon' :
             'Immediate action required'}
          </Text>
        </View>
        <View style={styles.heroRight}>
          <Text style={styles.heroConfLabel}>Confidence</Text>
          <Text style={styles.heroConfValue}>{Math.round(result.confidence * 100)}%</Text>
          <Text style={styles.heroConfSub}>forecast accuracy</Text>
        </View>
      </LinearGradient>

      {/* Source Badge */}
      {sourceConf && (
        <View style={[styles.sourceBadge, { backgroundColor: sourceConf.bg }]}>
          <Text style={styles.sourceBadgeText}>{sourceConf.label}</Text>
        </View>
      )}

      {/* Parameter Comparison */}
      {visibleParams.length > 0 && (
        <View style={styles.tableCard}>
          <Text style={[styles.sectionLabel, { marginBottom: Spacing.sm }]}>Parameter Changes</Text>
          <View style={styles.tableHeader}>
            <Text style={styles.thParam}>Parameter</Text>
            <Text style={styles.thBefore}>Before</Text>
            <View style={styles.thArrow} />
            <Text style={styles.thAfter}>After</Text>
          </View>
          {visibleParams.map((p, idx) => {
            const beforeVal = base ? (base as Record<string, number>)[p.key] : undefined;
            const afterVal  = predicted ? (predicted as Record<string, number>)[p.key] : undefined;
            const bv = beforeVal ?? 0;
            const av = afterVal ?? 0;
            const diff = av - bv;
            const isUp   = diff > 0.01;
            const isDown = diff < -0.01;
            const isLast = idx === visibleParams.length - 1;
            return (
              <View key={p.key} style={[styles.tableRow, isLast && styles.tableRowLast]}>
                <Text style={styles.paramName}>{p.label}</Text>
                <Text style={styles.beforeVal}>{formatValue(bv)}{p.unit}</Text>
                <View style={styles.arrowCell}>
                  <Text style={isUp ? styles.arrowUp : isDown ? styles.arrowDown : styles.arrowSame}>
                    {isUp ? '↑' : isDown ? '↓' : '→'}
                  </Text>
                </View>
                <Text style={[styles.afterVal, isUp ? styles.afterValUp : isDown ? styles.afterValDown : styles.afterValSame]}>
                  {formatValue(av)}{p.unit}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Projected Effects */}
      {effectEntries.length > 0 && (
        <View style={styles.effectsCard}>
          <Text style={[styles.sectionLabel, { marginBottom: Spacing.sm }]}>Projected Effects</Text>
          {effectEntries.map(([key, eff], idx) => {
            const isUp     = eff.direction === 'increase';
            const isDown   = eff.direction === 'decrease';
            const isLast   = idx === effectEntries.length - 1;
            const icon     = isUp ? '↑' : isDown ? '↓' : '→';
            const badgeStyle = isUp ? styles.effectBadgeUp : isDown ? styles.effectBadgeDown : styles.effectBadgeStable;
            const pctStyle   = isUp ? styles.effectPctUp : isDown ? styles.effectPctDown : styles.effectPctStable;
            return (
              <View key={key} style={[styles.effectRow, isLast && styles.effectRowLast]}>
                <View style={[styles.effectBadge, badgeStyle]}>
                  <Text style={styles.effectBadgeIcon}>{icon}</Text>
                </View>
                <View style={styles.effectBody}>
                  <Text style={styles.effectTitle}>{key.replace(/([A-Z])/g, ' $1').trim()}</Text>
                  <Text style={styles.effectRationale}>{eff.rationale}</Text>
                  <Text style={[styles.effectPct, pctStyle]}>
                    {isUp ? '+' : isDown ? '-' : ''}{Math.abs(eff.magnitudePercent)}% change
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Recommendation */}
      <View style={styles.recCard}>
        <Text style={styles.recTitle}>Recommendation</Text>
        <Text style={styles.recText}>{result.recommendation}</Text>
      </View>
    </View>
  );
};
