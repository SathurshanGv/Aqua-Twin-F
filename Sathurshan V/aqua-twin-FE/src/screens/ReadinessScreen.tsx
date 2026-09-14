import React, { useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
  scoreCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  scoreCircleGood: {
    borderColor: Colors.successLight,
  },
  scoreCircleWarning: {
    borderColor: Colors.warningLight,
  },
  scoreCircleCritical: {
    borderColor: Colors.errorLight,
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

  const isGood = score >= 80;
  const isWarning = score >= 60 && score < 80;

  const scoreCircleStyle = [
    styles.scoreCircle,
    isGood ? styles.scoreCircleGood : isWarning ? styles.scoreCircleWarning : styles.scoreCircleCritical
  ];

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
          <View style={scoreCircleStyle}>
            <Text style={scoreNumberStyle}>{score}</Text>
            <Text style={styles.scoreLabel}>out of 100</Text>
          </View>
          {riskFactors && (
            <HealthStatus level={riskFactors.overall as RiskLevel} label={`Overall: ${riskFactors.overall}`} />
          )}
        </View>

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
            data={scoreHistory as any}
            parameter="score"
            color={Colors.secondary}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
};
