import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { WhatIfPanel } from '../components/scenario/WhatIfPanel';
import { ScenarioCard } from '../components/scenario/ScenarioCard';
import { Loading } from '../components/common/Loading';
import { usePondStore } from '../store/usePondStore';
import { useScenarioStore } from '../store/useScenarioStore';
import { runLocalScenario } from '../services/scenarioService';
import { getScenarioHistory } from '../services/scenarioEngine';
import { runScenarioPrediction, checkBackendHealth } from '../services/api';
import type { ScenarioAdjustment, ScenarioResult } from '../types';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../constants/theme';
import { STATION_MAP } from '../constants/species';
import { usePondsData, PONDS_DATA_STATIONS } from '../constants/scenarioConfig';
import { showAlert } from '../utils/alert';

type NavProp = NativeStackNavigationProp<RootStackParamList, 'Main'>;

const FARM_ID = 'aquavolt-farm';

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    ...Shadow.sm,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  headerTitle: {
    fontSize: Typography.xxxl,
    fontWeight: Typography.extrabold,
    color: Colors.textPrimary,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  statusPillConnected: { backgroundColor: Colors.successLight },
  statusPillOffline: { backgroundColor: Colors.gray100 },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 5,
  },
  statusDotConnected: { backgroundColor: Colors.success },
  statusDotOffline: { backgroundColor: Colors.gray400 },
  statusPillText: {
    fontSize: 11,
    fontWeight: Typography.semibold,
  },
  statusPillTextConnected: { color: Colors.successDark },
  statusPillTextOffline: { color: Colors.gray500 },
  simLabBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.infoLight,
    borderWidth: 1,
    borderColor: Colors.info,
  },
  simLabBtnText: {
    fontSize: 11,
    fontWeight: Typography.semibold,
    color: Colors.infoDark,
  },
  headerSubtitle: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  stationRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  stationScroll: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingVertical: 2,
  },
  stationChip: {
    minWidth: 80,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    gap: 5,
  },
  stationChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  stationChipInactive: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
  },
  stationChipIcon: { fontSize: 14 },
  stationChipText: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
  },
  stationChipTextActive: { color: Colors.textInverse },
  stationChipTextInactive: { color: Colors.textPrimary },
  stationChipSub: {
    fontSize: 9,
    marginTop: 1,
  },
  stationChipSubActive: { color: 'rgba(255,255,255,0.7)' },
  stationChipSubInactive: { color: Colors.textTertiary },
  scrollView: { flex: 1 },
  scrollContent: {
    paddingBottom: Spacing.xxxl,
  },
  section: {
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
  pondStateCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadow.sm,
  },
  pondStateItem: {
    alignItems: 'center',
  },
  pondStateValue: {
    fontSize: Typography.base,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  pondStateLabel: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  pondStateUnit: {
    fontSize: 10,
    color: Colors.textTertiary,
  },
  loadingCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    ...Shadow.sm,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.lg,
  },
  historySection: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  historyTitle: {
    fontSize: Typography.base,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  historyCount: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    fontWeight: Typography.medium,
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

export const ScenarioScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { currentPond, selectedSpeciesId } = usePondStore();
  const { scenarios, loading, setLoading, setScenarios, addScenario, setPredictionResult } =
    useScenarioStore();

  // Default the station to the species picked on the Dashboard —
  // the user can still override it via the station chips below.
  const [selectedStation, setSelectedStation] = useState(
    () => STATION_MAP.find((s) => s.speciesKey === selectedSpeciesId) ?? STATION_MAP[0]
  );
  const [backendConnected, setBackendConnected] = useState<boolean | null>(null);

  useEffect(() => {
    loadHistory();
    checkBackendStatus();
    const interval = setInterval(checkBackendStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const checkBackendStatus = async () => {
    const isConnected = await checkBackendHealth();
    setBackendConnected(isConnected);
  };

  const loadHistory = async () => {
    try {
      const history = await getScenarioHistory(FARM_ID);
      setScenarios(history);
    } catch (e) {
      console.warn('Failed to load scenario history', e);
    }
  };

  const handleRun = async (adjustments: ScenarioAdjustment, durationHours: number, pondsMode?: boolean) => {
    if (!currentPond) {
      showAlert('No Data', 'Please wait for pond data to load before running scenarios.');
      return;
    }

    setLoading(true);

    const mode = pondsMode ?? usePondsData;
    const adjustmentsWithStation: ScenarioAdjustment = mode
      ? { ...adjustments, stationId: selectedStation.stationId, speciesKey: selectedStation.speciesKey }
      : { ...adjustments };  // No station/species in pH-only mode

    try {
      let result: ScenarioResult | null = await runScenarioPrediction(
        currentPond,
        adjustmentsWithStation,
        durationHours
      );

      if (!result) {
        console.log('Backend ML unavailable, using local simulation');
        result = runLocalScenario(currentPond, adjustmentsWithStation, durationHours);
        result.source = 'simulated';
      }

      // Keep the result in the store — PredictionResultScreen sends it to
      // Gemini for the action plan, and AdvisorScreen uses it for context.
      setPredictionResult(result);

      addScenario({
        scenarioId: result.scenarioId,
        farmId: FARM_ID,
        pondId: selectedStation.stationId,
        adjustments: adjustmentsWithStation,
        durationHours,
        createdBy: 'farmer',
        createdAt: result.createdAt,
      });

      // Save scenario context for the advisor to reference
      const adjParts: string[] = [];
      if (adjustments.feedingRatePercentChange) adjParts.push(`Feeding ${adjustments.feedingRatePercentChange > 0 ? '+' : ''}${adjustments.feedingRatePercentChange}%`);
      if (adjustments.aerationHoursChange) adjParts.push(`Aeration ${adjustments.aerationHoursChange > 0 ? '+' : ''}${adjustments.aerationHoursChange}h`);
      if (adjustments.stockDensityPercentChange) adjParts.push(`Density ${adjustments.stockDensityPercentChange > 0 ? '+' : ''}${adjustments.stockDensityPercentChange}%`);
      if (adjustments.temperatureOffsetCelsius) adjParts.push(`Temp ${adjustments.temperatureOffsetCelsius > 0 ? '+' : ''}${adjustments.temperatureOffsetCelsius}°C`);
      if (adjustments.turbidityOffsetNTU) adjParts.push(`Turbidity ${adjustments.turbidityOffsetNTU > 0 ? '+' : ''}${adjustments.turbidityOffsetNTU} NTU`);
      useScenarioStore.getState().setLastScenario(
        adjParts.length > 0 ? adjParts.join(' / ') : 'No adjustments',
        durationHours,
      );

      navigation.navigate('PredictionResult', {
        result,
        stationLabel: `${selectedStation.icon} ${selectedStation.displayName}`,
      });
    } catch (err) {
      showAlert('Prediction Failed', (err as Error).message ?? 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const isConnected = backendConnected === true;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Fixed Header ── */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>What-If Scenario</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
            <View style={[styles.statusPill, isConnected ? styles.statusPillConnected : styles.statusPillOffline]}>
              <View style={[styles.statusDot, isConnected ? styles.statusDotConnected : styles.statusDotOffline]} />
              <Text style={[styles.statusPillText, isConnected ? styles.statusPillTextConnected : styles.statusPillTextOffline]}>
                {backendConnected === null ? 'Checking…' : isConnected ? 'ML Backend' : 'Local Sim'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.simLabBtn}
              activeOpacity={0.75}
              onPress={() => navigation.navigate('SimulationLab')}
            >
              <Text style={styles.simLabBtnText}>🧪 Lab</Text>
            </TouchableOpacity>
          </View>
        </View>
        <Text style={styles.headerSubtitle}>
          Simulate environmental changes and forecast pond outcomes
        </Text>

        {/* Station / Species Selector — only in Pondsdata mode (trained models) */}
        {usePondsData && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.stationRow}
            contentContainerStyle={styles.stationScroll}
          >
            {STATION_MAP.filter((s) => PONDS_DATA_STATIONS.includes(s.stationId)).map((station) => {
              const isActive = selectedStation.stationId === station.stationId;
              return (
                <TouchableOpacity
                  key={station.stationId}
                  onPress={() => setSelectedStation(station)}
                  activeOpacity={0.75}
                  style={[styles.stationChip, isActive ? styles.stationChipActive : styles.stationChipInactive]}
                >
                  <Text style={styles.stationChipIcon}>{station.icon}</Text>
                  <View>
                    <Text style={[styles.stationChipText, isActive ? styles.stationChipTextActive : styles.stationChipTextInactive]}>
                      {station.speciesKey.charAt(0).toUpperCase() + station.speciesKey.slice(1)}
                    </Text>
                    <Text style={[styles.stationChipSub, isActive ? styles.stationChipSubActive : styles.stationChipSubInactive]}>
                      {station.stationId}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Current Pond Reference */}
        {currentPond && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Current Pond State</Text>
            <View style={styles.pondStateCard}>
              {[
                { label: 'Temp', value: currentPond.temperature, unit: '°C' },
                { label: 'pH', value: currentPond.ph, unit: '' },
                { label: 'DO', value: currentPond.dissolvedOxygen, unit: 'mg/L' },
                { label: 'NH₃', value: currentPond.ammonia, unit: 'mg/L' },
              ].map((item) => (
                <View key={item.label} style={styles.pondStateItem}>
                  <Text style={styles.pondStateValue}>
                    {typeof item.value === 'number' ? item.value.toFixed(1) : '—'}
                    <Text style={styles.pondStateUnit}>{item.unit}</Text>
                  </Text>
                  <Text style={styles.pondStateLabel}>{item.label}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* What-If Controls - key forces reset when species changes */}
        <WhatIfPanel key={selectedStation.stationId} onRun={handleRun} loading={loading} />

        {/* Loading State */}
        {loading && (
          <View style={[styles.section, { paddingTop: Spacing.md }]}>
            <View style={styles.loadingCard}>
              <Loading inline message="Running prediction…" />
            </View>
          </View>
        )}

        {/* History */}
        <View style={styles.divider} />
        <View style={styles.historySection}>
          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>Scenario History</Text>
            {scenarios.length > 0 && (
              <Text style={styles.historyCount}>{scenarios.length} run{scenarios.length !== 1 ? 's' : ''}</Text>
            )}
          </View>
          {scenarios.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateIcon}>🧪</Text>
              <Text style={styles.emptyStateText}>No scenarios yet. Run your first what-if prediction above.</Text>
            </View>
          ) : (
            scenarios.map((s) => <ScenarioCard key={s.scenarioId} scenario={s} />)
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};
