import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LiveParameterCard } from '../components/dashboard/LiveParameterCard';
import { ParameterChart } from '../components/dashboard/ParameterChart';
import { RealVsSimulatedToggle } from '../components/dashboard/RealVsSimulatedToggle';
import { Loading } from '../components/common/Loading';
import { usePondStore } from '../store/usePondStore';
import { useRealTimePond } from '../hooks/useRealTimePond';
import { fetchPondHistory } from '../services/pondService';
import { calculateOverallRisk, readinessScore } from '../utils/calculations';
import { formatTimestamp } from '../utils/formatters';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../constants/theme';

const FARM_ID = 'aquavolt-farm';
const POND_ID = 'aquavolt-pond-1';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollViewContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
  },
  header: {
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  pondText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
  },
  separator: {
    fontSize: Typography.sm,
    color: Colors.textTertiary,
    marginHorizontal: Spacing.xs,
  },
  statusText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
  },
  simulatedText: {
    color: Colors.info,
  },
  liveText: {
    color: Colors.success,
  },
  updateText: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    marginTop: Spacing.xs,
  },
  errorBanner: {
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.error,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    ...Shadow.sm,
  },
  errorText: {
    color: Colors.errorDark,
    fontSize: Typography.sm,
    fontWeight: Typography.medium,
  },
  parameterSection: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  chartSection: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  parameterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  chartSpacing: {
    marginTop: Spacing.md,
  },
  healthBanner: {
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    ...Shadow.md,
  },
  healthBannerGood: {
    backgroundColor: Colors.successLight,
    borderColor: Colors.success,
  },
  healthBannerWarning: {
    backgroundColor: Colors.warningLight,
    borderColor: Colors.warning,
  },
  healthBannerCritical: {
    backgroundColor: Colors.errorLight,
    borderColor: Colors.error,
  },
  healthBannerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  healthText: {
    fontSize: Typography.lg,
    fontWeight: Typography.extrabold,
  },
  textGood: {
    color: Colors.successDark,
  },
  textWarning: {
    color: Colors.warningDark,
  },
  textCritical: {
    color: Colors.errorDark,
  },
  scoreText: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
  },
  scoreGood: {
    color: Colors.success,
  },
  scoreWarning: {
    color: Colors.warning,
  },
  scoreCritical: {
    color: Colors.error,
  },
  scoreContainer: {
    alignItems: 'flex-end',
  },
  labelText: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.medium,
    textTransform: 'uppercase',
  },
});

const HealthBanner = ({ score, risk }: { score: number; risk: string }) => {
  const isGood = score >= 70;
  const isWarning = score >= 40 && score < 70;

  const bannerStyle = [
    styles.healthBanner,
    isGood ? styles.healthBannerGood : isWarning ? styles.healthBannerWarning : styles.healthBannerCritical,
  ];

  const healthTextStyle = [
    styles.healthText,
    isGood ? styles.textGood : isWarning ? styles.textWarning : styles.textCritical,
  ];

  const scoreTextStyle = [
    styles.scoreText,
    isGood ? styles.scoreGood : isWarning ? styles.scoreWarning : styles.scoreCritical,
  ];

  return (
    <View style={bannerStyle}>
      <View style={styles.healthBannerContent}>
        <View>
          <Text style={styles.labelText}>Farm Health</Text>
          <Text style={healthTextStyle}>
            {isGood ? 'All Good' : isWarning ? 'Needs Attention' : 'Critical Alert'}
          </Text>
        </View>
        <View style={styles.scoreContainer}>
          <Text style={styles.labelText}>Readiness</Text>
          <Text style={scoreTextStyle}>
            {score}%
          </Text>
        </View>
      </View>
      <View style={{ marginTop: 8 }}>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: '#D1D5DB', overflow: 'hidden' }}>
          <View
            style={{
              height: 4,
              borderRadius: 2,
              backgroundColor: isGood ? '#34C759' : isWarning ? '#F7DC6F' : '#EF4444',
              width: `${score}%`,
            }}
          />
        </View>
      </View>
    </View>
  );
};

export const DashboardScreen: React.FC = () => {
  const { currentPond, isSimulated, pondHistory, setPondHistory, loading, error } =
    usePondStore();
  const [refreshing, setRefreshing] = useState(false);

  useRealTimePond(FARM_ID, POND_ID);

  const loadHistory = async () => {
    try {
      const history = await fetchPondHistory(FARM_ID, POND_ID, 50);
      setPondHistory(history);
    } catch (e) {
      console.warn('Failed to load pond history', e);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  };

  const risk = useMemo(
    () => (currentPond ? calculateOverallRisk(currentPond) : 'low'),
    [currentPond]
  );
  const score = useMemo(
    () => (currentPond ? readinessScore(currentPond) : 0),
    [currentPond]
  );

  const parameters = useMemo(
    () => [
      { label: 'pH', param: 'ph', unit: '', value: currentPond?.ph },
      { label: 'Temperature', param: 'temperature', unit: '°C', value: currentPond?.temperature },
      { label: 'Dissolved O₂', param: 'dissolvedOxygen', unit: 'mg/L', value: currentPond?.dissolvedOxygen },
      { label: 'Ammonia', param: 'ammonia', unit: 'mg/L', value: currentPond?.ammonia },
      { label: 'Nitrate', param: 'nitrate', unit: 'mg/L', value: currentPond?.nitrate },
      { label: 'Turbidity', param: 'turbidity', unit: 'NTU', value: currentPond?.turbidity },
    ],
    [currentPond]
  );

  if (loading && !currentPond) {
    return <Loading message="Loading pond data..." />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollViewContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#0EA5E9" />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Digital Twin</Text>
          <View style={styles.headerRow}>
            <Text style={styles.pondText}>
              Pond {POND_ID}
            </Text>
            <Text style={styles.separator}>·</Text>
            <Text style={[styles.statusText, isSimulated ? styles.simulatedText : styles.liveText]}>
              {isSimulated ? 'Simulated View' : 'Live Sensors'}
            </Text>
          </View>
          {currentPond && (
            <Text style={styles.updateText}>
              Updated {formatTimestamp(currentPond.timestamp)}
            </Text>
          )}
        </View>

        {/* Error Banner */}
        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Health Banner */}
        <HealthBanner score={score} risk={risk} />

        {/* Simulation Toggle */}
        <RealVsSimulatedToggle />

        {/* Parameter Grid */}
        <View style={styles.parameterSection}>
          <Text style={styles.sectionTitle}>Live Parameters</Text>
          <View style={styles.parameterGrid}>
            {parameters.map((p) => (
              <LiveParameterCard
                key={p.param}
                label={p.label}
                parameter={p.param}
                value={p.value}
                unit={p.unit}
                isSimulated={isSimulated}
              />
            ))}
          </View>
        </View>

        {/* Charts */}
        <View style={styles.chartSection}>
          <Text style={styles.sectionTitle}>Trends</Text>
          <ParameterChart
            title="Temperature Trend"
            data={pondHistory}
            parameter="temperature"
            color="#F59E0B"
          />
          <View style={styles.chartSpacing}>
            <ParameterChart
              title="Dissolved Oxygen Trend"
              data={pondHistory}
              parameter="dissolvedOxygen"
              color="#0EA5E9"
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};
