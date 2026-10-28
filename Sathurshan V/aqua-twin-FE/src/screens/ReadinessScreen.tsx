import React, { useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Card } from '../components/common/Card';
import { HealthStatus } from '../components/common/HealthStatus';
import { ParameterChart } from '../components/dashboard/ParameterChart';
import { Loading } from '../components/common/Loading';
import { useReadinessStore } from '../store/useReadinessStore';
import { useFarmReadiness } from '../hooks/useFarmReadiness';
import { calculateReadiness, fetchReadinessHistory } from '../services/readinessScoreService';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../constants/theme';
import type { RiskLevel } from '../types';

const FARM_ID = 'aquavolt-farm';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollViewContent: {
    padding: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
  },
  recalculateButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    ...Shadow.sm,
  },
  recalculateButtonText: {
    color: Colors.textInverse,
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
  },
  scoreCard: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: BorderRadius.xl,
    backgroundColor: Colors.surface,
    ...Shadow.md,
  },
  scoreRingOuter: {
    width: 150,
    height: 150,
    borderRadius: 75,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
    shadowColor: 'rgba(15, 55, 90, 0.15)',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 6,
  },
  scoreRingInner: {
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreNumber: {
    fontSize: Typography.huge,
    fontWeight: Typography.extrabold,
  },
  scoreNumberGood: {
    color: Colors.success,
  },
  scoreNumberWarning: {
    color: Colors.warning,
  },
  scoreNumberCritical: {
    color: Colors.error,
  },
  scoreLabel: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
  },
  metricsSection: {
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  metricCard: {
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  metricLabel: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    textTransform: 'capitalize',
  },
  metricValue: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surface,
    marginBottom: Spacing.sm,
    ...Shadow.sm,
  },
  checklistIcon: {
    fontSize: Typography.base,
    marginRight: Spacing.sm,
    width: 22,
    textAlign: 'center',
  },
  checklistBody: { flex: 1 },
  checklistLabel: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
  },
  checklistDetail: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    marginTop: 1,
  },
  componentRow: {
    marginBottom: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  componentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  componentLabel: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
  },
  componentValue: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.gray200,
    overflow: 'hidden',
  },
  barFill: {
    height: 6,
    borderRadius: 3,
  },
});

export const ReadinessScreen: React.FC = () => {
  const { latestScore, scoreHistory, setScoreHistory, loading } = useReadinessStore();
  const { refresh } = useFarmReadiness(FARM_ID);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const history = await fetchReadinessHistory(FARM_ID, 30);
      setScoreHistory(history);
    } catch (e) {
      console.warn('Failed to load readiness history', e);
    }
  };

  const handleRecalculate = async () => {
    try {
      await calculateReadiness(FARM_ID);
      await refresh();
      await loadHistory();
    } catch (e) {
      console.warn('Recalculate failed', e);
    }
  };

  if (loading && !latestScore) {
    return <Loading message="Calculating readiness..." />;
  }

  const score = latestScore?.score ?? 0;
  const metrics = latestScore?.metrics;
  const riskFactors = latestScore?.riskFactors;
  const components = latestScore?.components;
  const checklist = latestScore?.checklist;

  const isGood = score >= 80;
  const isWarning = score >= 60 && score < 80;

  const scoreNumberStyle = [
    styles.scoreNumber,
    isGood ? styles.scoreNumberGood : isWarning ? styles.scoreNumberWarning : styles.scoreNumberCritical
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollViewContent}>
        <View style={styles.header}>
          <Text style={styles.title}>
            Farm Readiness
          </Text>
          <TouchableOpacity
            onPress={handleRecalculate}
            style={styles.recalculateButton}
          >
            <Text style={styles.recalculateButtonText}>Recalculate</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.scoreCard}>
          {/* Gradient ring — premium gauge treatment around the score */}
          <LinearGradient
            colors={
              isGood ? ['#34D399', '#059669'] : isWarning ? ['#FBBF24', '#D97706'] : ['#F87171', '#DC2626']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.scoreRingOuter}
          >
            <View style={styles.scoreRingInner}>
              <Text style={scoreNumberStyle}>{score}</Text>
              <Text style={styles.scoreLabel}>out of 100</Text>
            </View>
          </LinearGradient>
          {riskFactors && (
            <HealthStatus level={riskFactors.overall as RiskLevel} label={`Overall: ${riskFactors.overall}`} />
          )}
        </View>

        {/* Setup checklist — what the farmer still needs to do */}
        {checklist && checklist.length > 0 && (
          <View style={styles.metricsSection}>
            <Text style={styles.sectionTitle}>Setup Checklist</Text>
            {checklist.map((item) => (
              <View key={item.id} style={styles.checklistRow}>
                <Text style={styles.checklistIcon}>{item.passed ? '✅' : '❌'}</Text>
                <View style={styles.checklistBody}>
                  <Text style={styles.checklistLabel}>{item.label}</Text>
                  {item.detail ? (
                    <Text style={styles.checklistDetail}>{item.detail}</Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Component breakdown — where the score comes from */}
        {components && (
          <View style={styles.metricsSection}>
            <Text style={styles.sectionTitle}>Score Breakdown</Text>
            {(
              [
                ['waterQuality', 'Water Quality', 40],
                ['sensorHealth', 'Sensors', 20],
                ['connectivity', 'Connectivity', 15],
                ['configuration', 'Configuration', 15],
                ['stability', 'Stability', 10],
              ] as [keyof NonNullable<typeof components>, string, number][]
            ).map(([key, label, weight]) => {
              const value = components[key] ?? 0;
              const barColor =
                value >= 80 ? Colors.success : value >= 60 ? Colors.warning : Colors.error;
              return (
                <View key={key} style={styles.componentRow}>
                  <View style={styles.componentHeader}>
                    <Text style={styles.componentLabel}>
                      {label} <Text style={{ color: Colors.textTertiary }}>({weight}%)</Text>
                    </Text>
                    <Text style={[styles.componentValue, { color: barColor }]}>{value}</Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View
                      style={[styles.barFill, { width: `${Math.min(value, 100)}%`, backgroundColor: barColor }]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {metrics && (
          <View style={styles.metricsSection}>
            <Text style={styles.sectionTitle}>
              Metric Breakdown
            </Text>
            {Object.entries(metrics).map(([key, value]) => (
              <View key={key} style={styles.metricCard}>
                <Text style={styles.metricLabel}>
                  {key}
                </Text>
                <Text style={styles.metricValue}>
                  {typeof value === 'number' ? value.toFixed(1) : value}
                </Text>
              </View>
            ))}
          </View>
        )}

        {scoreHistory.length > 0 && (
          <ParameterChart
            title="Score History"
            // FarmReadiness uses calculatedAt — ParameterChart expects
            // `timestamp`. Also history arrives newest-first; charts want
            // chronological order.
            data={[...scoreHistory]
              .reverse()
              .map((s) => ({ ...s, timestamp: s.calculatedAt })) as any}
            parameter="score"
            color={Colors.secondary}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
};
