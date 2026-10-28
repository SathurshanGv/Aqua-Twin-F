import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Card } from '../common/Card';
import { getRiskLevel } from '../../constants/thresholds';
import { formatValue } from '../../utils/formatters';
import { Colors, Typography, BorderRadius, Spacing } from '../../constants/theme';

interface LiveParameterCardProps {
  label: string;
  parameter: string;
  value: number | undefined;
  unit: string;
  isSimulated?: boolean;
  lowConfidence?: boolean;
  subLabel?: string;
}

type Level = 'low' | 'medium' | 'high' | 'critical';

const styles = StyleSheet.create({
  card: {
    width: '48%',
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: Typography.xs,
    fontWeight: Typography.medium,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  simBadge: {
    backgroundColor: Colors.infoLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  simBadgeText: {
    fontSize: 10,
    fontWeight: Typography.bold,
    color: Colors.infoDark,
  },
  estBadge: {
    backgroundColor: Colors.warningLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  estBadgeText: {
    fontSize: 10,
    fontWeight: Typography.bold,
    color: Colors.warningDark,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 10,
  },
  value: {
    fontSize: Typography.huge,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  unit: {
    fontSize: Typography.sm,
    color: Colors.textTertiary,
    marginLeft: 4,
  },
  subLabel: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  riskBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  riskBadgeLow: { backgroundColor: Colors.successLight },
  riskBadgeMedium: { backgroundColor: Colors.warningLight },
  riskBadgeHigh: { backgroundColor: '#FFEDD5' },
  riskBadgeCritical: { backgroundColor: Colors.errorLight },
  riskBadgeText: {
    fontSize: Typography.xs,
    fontWeight: Typography.semibold,
  },
  riskTextLow: { color: Colors.successDark },
  riskTextMedium: { color: Colors.warningDark },
  riskTextHigh: { color: '#C2410C' },
  riskTextCritical: { color: Colors.errorDark },
  bar: {
    marginTop: 10,
    height: 5,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
    backgroundColor: Colors.gray100,
  },
  barFill: {
    height: '100%',
    borderRadius: BorderRadius.full,
  },
  barLow: { backgroundColor: Colors.success, width: '75%' },
  barMedium: { backgroundColor: Colors.warning, width: '50%' },
  barHigh: { backgroundColor: '#F97316', width: '33%' },
  barCritical: { backgroundColor: Colors.error, width: '100%' },
});

const RISK_BADGE_STYLE: Record<Level, object> = {
  low: styles.riskBadgeLow,
  medium: styles.riskBadgeMedium,
  high: styles.riskBadgeHigh,
  critical: styles.riskBadgeCritical,
};

const RISK_TEXT_STYLE: Record<Level, object> = {
  low: styles.riskTextLow,
  medium: styles.riskTextMedium,
  high: styles.riskTextHigh,
  critical: styles.riskTextCritical,
};

const BAR_STYLE: Record<Level, object> = {
  low: styles.barLow,
  medium: styles.barMedium,
  high: styles.barHigh,
  critical: styles.barCritical,
};

const RISK_LABEL: Record<Level, string> = {
  low: 'Good',
  medium: 'Warning',
  high: 'Risk',
  critical: 'Critical',
};

const RiskBadge = ({ level }: { level: Level }) => (
  <View style={[styles.riskBadge, RISK_BADGE_STYLE[level]]}>
    <Text style={[styles.riskBadgeText, RISK_TEXT_STYLE[level]]}>
      {RISK_LABEL[level]}
    </Text>
  </View>
);

export const LiveParameterCard: React.FC<LiveParameterCardProps> = ({
  label,
  parameter,
  value,
  unit,
  isSimulated = false,
  lowConfidence = false,
  subLabel,
}) => {
  // Missing params render '--' with no risk badge — a fabricated 0 would
  // silently score as 'Good'.
  const hasValue = value !== undefined && value !== null;
  const risk = hasValue ? (getRiskLevel(parameter, value) as Level) : undefined;
  const formatted = formatValue(value);

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>{label}</Text>
        {lowConfidence && (
          <View style={styles.estBadge}>
            <Text style={styles.estBadgeText}>EST</Text>
          </View>
        )}
        {isSimulated && (
          <View style={styles.simBadge}>
            <Text style={styles.simBadgeText}>SIM</Text>
          </View>
        )}
      </View>

      <View style={styles.valueRow}>
        <Text style={styles.value}>{formatted}</Text>
        <Text style={styles.unit}>{unit}</Text>
      </View>
      {subLabel ? <Text style={styles.subLabel}>{subLabel}</Text> : null}

      {risk !== undefined ? (
        <>
          <View style={styles.badgeRow}>
            <RiskBadge level={risk} />
          </View>
          <View style={styles.bar}>
            <View style={[styles.barFill, BAR_STYLE[risk]]} />
          </View>
        </>
      ) : (
        <View style={styles.badgeRow}>
          <Text style={styles.riskBadgeText}>no data</Text>
        </View>
      )}
    </Card>
  );
};
