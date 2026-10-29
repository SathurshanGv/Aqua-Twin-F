import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { LiveParameterCard } from '../components/dashboard/LiveParameterCard';
import { TanTestCard } from '../components/dashboard/TanTestCard';
import { ParameterChart } from '../components/dashboard/ParameterChart';
import { RealVsSimulatedToggle } from '../components/dashboard/RealVsSimulatedToggle';
import { Loading } from '../components/common/Loading';
import { usePondStore } from '../store/usePondStore';
import { useRealTimePond } from '../hooks/useRealTimePond';
import { getSocket, joinFarmRoom, leaveFarmRoom } from '../services/websocketService';
import { showAlert } from '../utils/alert';
import { SensorHealthBadge } from '../components/dashboard/SensorHealthBadge';
import { AquaTank } from '../components/dashboard/AquaTank';
import { SpeciesPicker } from '../components/dashboard/SpeciesPicker';
import { PipelineFlow } from '../components/dashboard/PipelineFlow';
import { fetchPondHistory } from '../services/pondService';
import { fetchPondProfile, updatePondSpecies } from '../services/pondProfileService';
import { SPECIES, classifyBehavior, BEHAVIOR_COLORS } from '../constants/aquavoltSpecies';
import { doMgLToPercent } from '../utils/doConversion';
import api from '../api/axiosInstance';
import type { SensorHealth } from '../types';
import { readinessScore } from '../utils/calculations';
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
  offlineText: {
    color: Colors.textTertiary,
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
  rangeRow: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
    gap: 8,
  },
  rangeChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.gray100,
    borderWidth: 1,
    borderColor: Colors.gray300,
  },
  rangeChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  rangeChipText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
    color: Colors.textSecondary,
  },
  rangeChipTextActive: {
    color: Colors.white,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
    gap: 8,
    flexWrap: 'wrap',
  },
  aiStatusRow: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  aiStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  aiStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  aiStatusText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semibold,
  },
  tankSection: {
    marginBottom: Spacing.md,
  },
  simLabCard: {
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadow.sm,
  },
  simLabGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
  },
  simLabIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(99,102,241,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  simLabIcon: { fontSize: 20 },
  simLabTextWrap: { flex: 1 },
  simLabTitle: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  simLabSub: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  simLabChevron: {
    fontSize: 22,
    color: Colors.textTertiary,
    marginLeft: Spacing.xs,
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

const HealthBanner = ({ score }: { score: number }) => {
  const isGood = score >= 70;
  const isWarning = score >= 40 && score < 70;

  const gradient: [string, string] = isGood
    ? ['#ECFDF5', '#F0FDF8']
    : isWarning
      ? ['#FFFBEB', '#FEF9EC']
      : ['#FEF2F2', '#FDF4F4'];
  const accent = isGood ? Colors.success : isWarning ? Colors.warning : Colors.error;

  const healthTextStyle = [
    styles.healthText,
    isGood ? styles.textGood : isWarning ? styles.textWarning : styles.textCritical,
  ];

  const scoreTextStyle = [
    styles.scoreText,
    isGood ? styles.scoreGood : isWarning ? styles.scoreWarning : styles.scoreCritical,
  ];

  return (
    <LinearGradient
      colors={gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.healthBanner, { borderColor: accent + '55' }]}
    >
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
      <View style={{ marginTop: 12 }}>
        <View style={{ height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.9)', overflow: 'hidden' }}>
          <LinearGradient
            colors={[accent, accent + 'CC']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ height: 5, borderRadius: 3, width: `${score}%` }}
          />
        </View>
      </View>
    </LinearGradient>
  );
};

const HISTORY_RANGES = [
  { label: '24H', days: 1 },
  { label: '7D', days: 7 },
  { label: '30D', days: 30 },
  { label: '3M', days: 90 },
  { label: '6M', days: 180 },
] as const;

export const DashboardScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { currentPond, isSimulated, pondHistory, setPondHistory, loading, error,
    sensorHealth, setSensorHealth, selectedSpeciesId, setSelectedSpecies,
    speciesLoaded, setSpeciesLoaded } = usePondStore();
  const [refreshing, setRefreshing] = useState(false);
  const [farmAlert, setFarmAlert] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [rangeDays, setRangeDays] = useState<number>(1);

  useRealTimePond(FARM_ID, POND_ID);

  // Farm-wide critical alerts (emitted by the BE when a reading crosses the
  // pond's configured thresholds on transition into critical).
  useEffect(() => {
    const socket = getSocket();
    const onFarmAlert = (alert: { pondId: string; riskLevel: string; params: Record<string, number> }) => {
      const PARAM_LABELS: Record<string, string> = {
        ph: 'pH', temperature: 'temp', dissolvedOxygen: 'DO',
        ammonia: 'TAN', toxicAmmonia: 'Toxic NH₃',
      };
      const detail = Object.entries(alert.params)
        .map(([k, v]) => `${PARAM_LABELS[k] ?? k} ${v}`)
        .join(', ');
      const msg = `Pond ${alert.pondId}: ${detail}`;
      setFarmAlert(msg);
      showAlert('Critical water quality', msg);
    };
    const onSensorHealth = (health: SensorHealth) => setSensorHealth(health);
    const join = () => joinFarmRoom(FARM_ID);
    socket.on('farm:alert', onFarmAlert);
    socket.on('sensor:health', onSensorHealth);
    socket.on('connect', join);
    if (socket.connected) join();
    return () => {
      socket.off('farm:alert', onFarmAlert);
      socket.off('sensor:health', onSensorHealth);
      socket.off('connect', join);
      leaveFarmRoom(FARM_ID);
    };
  }, [setSensorHealth]);

  // Sensor health — initial fetch + 5s poll (socket 'sensor:health' updates it
  // between polls too; poll covers socket gaps on web/reconnects)
  useEffect(() => {
    const fetchHealth = () => {
      api.get(`/farms/${FARM_ID}/ponds/${POND_ID}/sensor-health/public`)
        .then(({ data }) => setSensorHealth(data.data ?? data))
        .catch(() => setSensorHealth({ status: 'unknown' }));
    };
    fetchHealth();
    const t = setInterval(fetchHealth, 5000);
    return () => clearInterval(t);
  }, [setSensorHealth]);

  // Species selection: persisted server-side on PondProfile.speciesKey —
  // 404 just means no profile yet, keep the default.
  useEffect(() => {
    fetchPondProfile(FARM_ID, POND_ID)
      .then((profile) => {
        if (profile?.speciesKey) setSelectedSpecies(profile.speciesKey);
      })
      .catch(() => {})
      .finally(() => setSpeciesLoaded(true));
  }, [setSelectedSpecies, setSpeciesLoaded]);

  const onSelectSpecies = (species: { id: string }) => {
    setSelectedSpecies(species.id);
    updatePondSpecies(FARM_ID, POND_ID, species.id).catch((e) =>
      console.warn('Failed to persist species', e)
    );
  };

  const selectedSpecies = useMemo(
    () => SPECIES.find((s) => s.id === selectedSpeciesId) ?? SPECIES[0],
    [selectedSpeciesId]
  );

  // Composite species-aware AI status (Healthy / Mild Stress / Critical).
  // classifyBehavior thresholds are DO% — convert stored mg/L first.
  const behaviorState = useMemo(() => {
    if (!currentPond) return 0 as const;
    const doPct = doMgLToPercent(
      currentPond.dissolvedOxygen ?? 0,
      currentPond.temperature ?? 28
    );
    return classifyBehavior(
      selectedSpecies,
      doPct,
      currentPond.temperature ?? 0,
      currentPond.ph ?? 7,
      currentPond.ammonia,
      currentPond.turbidity
    );
  }, [currentPond, selectedSpecies]);

  const behavior = BEHAVIOR_COLORS[behaviorState];
  const doPercent = currentPond
    ? doMgLToPercent(currentPond.dissolvedOxygen ?? 0, currentPond.temperature ?? 28)
    : 0;

  // Re-render periodically so the staleness badge stays accurate.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const [historyLoading, setHistoryLoading] = useState(false);
  const historySeq = useRef(0); // ignore stale fetches — latest tap wins

  const loadHistory = async (days: number = rangeDays) => {
    const seq = ++historySeq.current;
    setHistoryLoading(true);
    try {
      const history = await fetchPondHistory(FARM_ID, POND_ID, 500, days);
      if (seq !== historySeq.current) return; // a newer fetch already in flight
      // API returns newest-first — charts expect oldest-first
      setPondHistory([...history].reverse());
    } catch (e) {
      console.warn('Failed to load pond history', e);
    } finally {
      if (seq === historySeq.current) setHistoryLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSelectRange = (days: number) => {
    if (days === rangeDays) return; // no-op for re-tap
    setRangeDays(days);
    loadHistory(days);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  };

  const score = useMemo(
    () => (currentPond ? readinessScore(currentPond) : 0),
    [currentPond]
  );

  // Sensor-health: stale beyond 5 min means the edge device is down.
  const isStale = currentPond
    ? now - new Date(currentPond.timestamp).getTime() > 5 * 60 * 1000
    : false;

  const statusLabel = isSimulated
    ? 'Simulated View'
    : isStale
      ? 'Sensor offline'
      : currentPond?.source === 'manual_test'
        ? 'Test Data'
        : currentPond?.source === 'upstash'
          ? 'Live via Upstash'
          : currentPond?.source === 'thingspeak'
            ? 'Live via ThingSpeak'
            : 'Live Sensors';
  const statusStyle = isStale ? styles.offlineText : isSimulated ? styles.simulatedText : styles.liveText;

  const tanAgeDays = currentPond?.tanTestedAt
    ? Math.floor((now - new Date(currentPond.tanTestedAt).getTime()) / 86_400_000)
    : null;

  const parameters = useMemo(
    (): { label: string; param: string; unit: string; value: number | undefined; subLabel?: string }[] => [
      {
        label: 'pH', param: 'ph', unit: '', value: currentPond?.ph,
        subLabel: `optimal ${selectedSpecies.phRange[0]}–${selectedSpecies.phRange[1]}`,
      },
      {
        label: 'Temperature', param: 'temperature', unit: '°C', value: currentPond?.temperature,
        subLabel: `${selectedSpecies.tempRange[0]}–${selectedSpecies.tempRange[1]}°C`,
      },
      {
        label: 'Dissolved O₂', param: 'dissolvedOxygen', unit: 'mg/L', value: currentPond?.dissolvedOxygen,
        subLabel: `≈${doPercent.toFixed(0)}% · optimal >${selectedSpecies.optimalDo}%`,
      },
      {
        label: 'Toxic NH₃', param: 'toxicAmmonia', unit: 'mg/L', value: currentPond?.toxicAmmonia,
        subLabel: currentPond?.tanMgL !== undefined
          ? `from TAN ${currentPond.tanMgL} · tested ${tanAgeDays ?? '?'}d ago`
          : 'log a weekly test below',
      },
      { label: 'Ammonia (TAN)', param: 'ammonia', unit: 'mg/L', value: currentPond?.ammonia },
      { label: 'Nitrite', param: 'nitrite', unit: 'mg/L', value: currentPond?.nitrite },
      { label: 'Turbidity', param: 'turbidity', unit: 'NTU', value: currentPond?.turbidity },
    ],
    [currentPond, selectedSpecies, doPercent, tanAgeDays]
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
            <Text style={[styles.statusText, statusStyle]}>
              {statusLabel}
            </Text>
          </View>
          <View style={styles.badgeRow}>
            <SensorHealthBadge health={sensorHealth} />
            <SpeciesPicker selectedId={selectedSpeciesId} onSelect={onSelectSpecies} />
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

        {/* Critical farm alert banner (dismissible) */}
        {farmAlert && (
          <View style={[styles.errorBanner, { flexDirection: 'row', alignItems: 'center' }]}>
            <Text style={[styles.errorText, { flex: 1 }]}>{farmAlert}</Text>
            <TouchableOpacity onPress={() => setFarmAlert(null)}>
              <Text style={styles.errorText}>✕</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Health Banner */}
        <HealthBanner score={score} />

        {/* Simulation Toggle */}
        <RealVsSimulatedToggle />

        {/* AI Status — composite species-aware state */}
        <View style={styles.aiStatusRow}>
          <View style={[styles.aiStatusBadge, { backgroundColor: behavior.bg }]}>
            <View style={[styles.aiStatusDot, { backgroundColor: behavior.dot }]} />
            <Text style={[styles.aiStatusText, { color: behavior.color }]}>
              AI Status: {behavior.label}
            </Text>
          </View>
        </View>

        {/* Live pipeline — readings traveling through the services */}
        <PipelineFlow />

        {/* Digital Twin Tank */}
        {currentPond && (
          <View style={styles.tankSection}>
            <AquaTank
              data={{
                state: behavior.label,
                predictedDoPercent: doPercent,
                temperature: currentPond.temperature,
                ph: currentPond.ph,
              }}
              selectedSpecies={selectedSpecies}
              behaviorState={behaviorState}
            />
          </View>
        )}

        {/* Simulation Lab entry */}
        <TouchableOpacity
          style={styles.simLabCard}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('SimulationLab')}
        >
          <LinearGradient
            colors={['#EEF2FF', '#E0E7FF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.simLabGradient}
          >
            <View style={styles.simLabIconWrap}>
              <Text style={styles.simLabIcon}>🧪</Text>
            </View>
            <View style={styles.simLabTextWrap}>
              <Text style={styles.simLabTitle}>Simulation Lab</Text>
              <Text style={styles.simLabSub}>Adjust parameters → watch the pond react</Text>
            </View>
            <Text style={styles.simLabChevron}>›</Text>
          </LinearGradient>
        </TouchableOpacity>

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
                lowConfidence={currentPond?.dataQuality === 'low_confidence'}
                subLabel={p.subLabel}
              />
            ))}
          </View>
          <TanTestCard farmId={FARM_ID} pondId={POND_ID} />
        </View>

        {/* Charts */}
        <View style={styles.chartSection}>
          <Text style={styles.sectionTitle}>Trends</Text>
          <View style={styles.rangeRow}>
            {HISTORY_RANGES.map((r) => {
              const active = r.days === rangeDays;
              return (
                <TouchableOpacity
                  key={r.label}
                  style={[styles.rangeChip, active && styles.rangeChipActive]}
                  onPress={() => onSelectRange(r.days)}
                  disabled={historyLoading}
                >
                  <Text style={[styles.rangeChipText, active && styles.rangeChipTextActive]}>
                    {r.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {historyLoading && (
              <ActivityIndicator size="small" color={Colors.primary} style={{ marginLeft: 8 }} />
            )}
          </View>
          <ParameterChart
            title="pH Trend"
            data={pondHistory}
            parameter="ph"
            color="#10B981"
          />
          <View style={styles.chartSpacing}>
            <ParameterChart
              title="Temperature Trend"
              data={pondHistory}
              parameter="temperature"
              color="#F59E0B"
            />
          </View>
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
