import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Loading } from '../components/common/Loading';
import { useTrainingStore } from '../store/useTrainingStore';
import { fetchTrainingSessions, fetchTrainingStats } from '../services/trainingSessionService';
import { formatTimestamp, formatDuration } from '../utils/formatters';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../constants/theme';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollViewContent: {
    padding: Spacing.md,
  },
  title: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  statsContainer: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  statsCard: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.lg,
    borderRadius: BorderRadius.xl,
    backgroundColor: Colors.surface,
    ...Shadow.md,
  },
  statsCardLeft: {
    marginRight: Spacing.sm,
  },
  statsCardMiddle: {
    marginHorizontal: Spacing.xs,
  },
  statsNumber: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.bold,
    color: Colors.primary,
  },
  statsLabel: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  sectionTitle: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  sessionCard: {
    marginBottom: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.xl,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  sessionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sessionInfo: {
    flex: 1,
  },
  sessionTitle: {
    fontSize: Typography.base,
    fontWeight: Typography.semibold,
    color: Colors.textPrimary,
  },
  sessionMeta: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    marginTop: Spacing.xs,
  },
  sourceBadge: {
    fontSize: 10,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  scoreBadge: {
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  scoreBadgeGood: {
    backgroundColor: Colors.successLight,
  },
  scoreBadgeWarning: {
    backgroundColor: Colors.warningLight,
  },
  scoreBadgeCritical: {
    backgroundColor: Colors.errorLight,
  },
  scoreText: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
  },
  scoreTextGood: {
    color: Colors.success,
  },
  scoreTextWarning: {
    color: Colors.warning,
  },
  scoreTextCritical: {
    color: Colors.error,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderStyle: 'dashed',
  },
  emptyStateIcon: {
    fontSize: 32,
    marginBottom: Spacing.sm,
  },
  emptyStateText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: Spacing.lg,
  },
});

export const ProgressScreen: React.FC = () => {
  const { sessions, stats, loading, setSessions, setStats, setLoading, setError } = useTrainingStore();
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sessionData, statsData] = await Promise.all([
        fetchTrainingSessions(50),
        fetchTrainingStats(),
      ]);
      setSessions(sessionData);
      setStats(statsData);
    } catch (e) {
      console.warn('Failed to load training data', e);
      setError('Failed to load training data');
    } finally {
      setLoading(false);
    }
  }, [setSessions, setStats, setLoading, setError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  if (loading && sessions.length === 0) {
    return <Loading message="Loading training history..." />;
  }

  const totalSessions = stats?.totalSessions ?? sessions.length;
  const avgScore = stats?.avgScore ?? 0;
  const bestScore = stats?.bestScore ?? 0;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollViewContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0EA5E9" />
        }
      >
        <Text style={styles.title}>Training Progress</Text>

        <View style={styles.statsContainer}>
          <View style={[styles.statsCard, styles.statsCardLeft]}>
            <Text style={styles.statsNumber}>{totalSessions}</Text>
            <Text style={styles.statsLabel}>Sessions</Text>
          </View>
          <View style={[styles.statsCard, styles.statsCardMiddle]}>
            <Text style={[styles.statsNumber, { color: Colors.secondary }]}>{avgScore}%</Text>
            <Text style={styles.statsLabel}>Avg Score</Text>
          </View>
          <View style={styles.statsCard}>
            <Text style={[styles.statsNumber, { color: Colors.success }]}>{bestScore}%</Text>
            <Text style={styles.statsLabel}>Best</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Recent Sessions</Text>

        {sessions.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateIcon}>📊</Text>
            <Text style={styles.emptyStateText}>
              No training sessions yet. Run a scenario prediction to get started.
            </Text>
          </View>
        ) : (
          sessions.map((session) => {
            const isGood = session.score >= 80;
            const isWarning = session.score >= 60 && session.score < 80;

            const scoreBadgeStyle = [
              styles.scoreBadge,
              isGood ? styles.scoreBadgeGood : isWarning ? styles.scoreBadgeWarning : styles.scoreBadgeCritical,
            ];

            const scoreTextStyle = [
              styles.scoreText,
              isGood ? styles.scoreTextGood : isWarning ? styles.scoreTextWarning : styles.scoreTextCritical,
            ];

            return (
              <View key={session.sessionId} style={styles.sessionCard}>
                <View style={styles.sessionContent}>
                  <View style={styles.sessionInfo}>
                    <Text style={styles.sessionTitle}>
                      {session.title ?? 'Scenario Run'}
                    </Text>
                    <Text style={styles.sessionMeta}>
                      {formatTimestamp(session.completedAt)} · {formatDuration(session.durationMinutes)}
                    </Text>
                    {session.source && (
                      <Text style={styles.sourceBadge}>
                        {session.source === 'ml-model' ? 'ML Model' : session.source === 'rule-based' ? 'Rule Engine' : session.source}
                      </Text>
                    )}
                  </View>
                  <View style={scoreBadgeStyle}>
                    <Text style={scoreTextStyle}>{session.score}</Text>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
};
