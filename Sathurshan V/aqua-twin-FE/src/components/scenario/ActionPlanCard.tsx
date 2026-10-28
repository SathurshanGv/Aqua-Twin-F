import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../../constants/theme';
import type { AdvisorResponse } from '../../types';

type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

const RISK_CHIP: Record<RiskLevel, { bg: string; text: string; label: string }> = {
  low:      { bg: Colors.successLight, text: Colors.successDark, label: 'LOW RISK' },
  medium:   { bg: Colors.warningLight, text: Colors.warningDark, label: 'MEDIUM RISK' },
  high:     { bg: Colors.errorLight,   text: Colors.errorDark,   label: 'HIGH RISK' },
  critical: { bg: '#FFF0F0',           text: Colors.errorDark,   label: 'CRITICAL' },
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadow.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  title: {
    fontSize: Typography.base,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  aiChip: {
    backgroundColor: Colors.infoLight,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  aiChipText: {
    fontSize: 10,
    fontWeight: Typography.bold,
    color: Colors.textInverse,
    letterSpacing: 0.5,
  },
  riskChip: {
    alignSelf: 'flex-start',
    borderRadius: BorderRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: Spacing.sm,
  },
  riskChipText: {
    fontSize: 11,
    fontWeight: Typography.bold,
  },
  sectionTitle: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.primary,
    marginTop: Spacing.sm,
    marginBottom: 2,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 2,
    paddingLeft: 4,
  },
  bulletDot: {
    fontSize: Typography.sm,
    color: Colors.primary,
    marginRight: 6,
    lineHeight: 19,
  },
  bulletText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  plainText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
});

interface Props {
  plan: AdvisorResponse;
}

/** Renders Gemini's markdown-lite master plan: **headers** → section titles, "- " → bullets. */
export const ActionPlanCard: React.FC<Props> = ({ plan }) => {
  const chip = RISK_CHIP[plan.riskLevel] ?? RISK_CHIP.medium;

  const lines = (plan.advice ?? '').split('\n').filter((l) => l.trim().length > 0);
  const blocks = lines.map((line, i) => {
    const t = line.trim();
    if (t.startsWith('**') && t.endsWith('**')) {
      return (
        <Text key={i} style={styles.sectionTitle}>
          {t.replace(/\*\*/g, '')}
        </Text>
      );
    }
    if (t.startsWith('- ') || t.startsWith('* ')) {
      return (
        <View key={i} style={styles.bulletRow}>
          <Text style={styles.bulletDot}>•</Text>
          <Text style={styles.bulletText}>{t.replace(/^[-*]\s+/, '').replace(/\*\*/g, '')}</Text>
        </View>
      );
    }
    return (
      <Text key={i} style={styles.plainText}>
        {t.replace(/\*\*/g, '')}
      </Text>
    );
  });

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>AI Action Plan</Text>
        <LinearGradient colors={['#38BDF8', '#0284C7']} style={styles.aiChip}>
          <Text style={styles.aiChipText}>GEMINI</Text>
        </LinearGradient>
      </View>
      <View style={[styles.riskChip, { backgroundColor: chip.bg }]}>
        <Text style={[styles.riskChipText, { color: chip.text }]}>{chip.label}</Text>
      </View>
      {blocks}
    </View>
  );
};
