import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { AquaTank } from '../components/dashboard/AquaTank';
import { SpeciesPicker } from '../components/dashboard/SpeciesPicker';
import { ParamSlider } from '../components/simLab/ParamSlider';
import { Button } from '../components/common/Button';
import { Loading } from '../components/common/Loading';
import { usePondStore } from '../store/usePondStore';
import { SPECIES, classifyBehavior, BEHAVIOR_COLORS } from '../constants/aquavoltSpecies';
import { doMgLToPercent } from '../utils/doConversion';
import {
  predictWaterQuality,
  predictFishBehavior,
  WaterQualityPrediction,
  FishBehaviorPrediction,
} from '../services/predictionService';
import { fetchPondProfile } from '../services/pondProfileService';
import { showAlert } from '../utils/alert';
import { Colors, Spacing, Typography, BorderRadius, Shadow } from '../constants/theme';

const FARM_ID = 'aquavolt-farm';
const POND_ID = 'aquavolt-pond-1';

type NavProp = NativeStackNavigationProp<RootStackParamList, 'SimulationLab'>;

interface SimState {
  temperature: number;
  ph: number;
  dissolvedOxygen: number;
  ammonia: number;
  turbidity: number;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    ...Shadow.sm,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.gray100,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  backBtnText: { fontSize: Typography.lg, color: Colors.textPrimary, lineHeight: 22 },
  headerTitle: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textPrimary },
  headerSub: { fontSize: Typography.xs, color: Colors.textTertiary, marginTop: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: Spacing.xxxl },
  section: { paddingHorizontal: Spacing.md, paddingTop: Spacing.lg },
  sectionLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
  },
  speciesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4, marginRight: 5 },
  statusText: { fontSize: 11, fontWeight: Typography.semibold },
  sliderCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadow.sm,
  },
  resetBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.gray100,
    marginBottom: Spacing.sm,
  },
  resetText: { fontSize: 11, fontWeight: Typography.semibold, color: Colors.textSecondary },
  resultCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadow.sm,
  },
  resultTitle: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  deltaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  deltaRowLast: { borderBottomWidth: 0 },
  deltaParam: { flex: 1, fontSize: Typography.sm, color: Colors.textPrimary, fontWeight: Typography.medium },
  deltaFrom: { width: 60, textAlign: 'right', fontSize: Typography.sm, color: Colors.textTertiary },
  deltaArrow: { width: 26, textAlign: 'center', fontSize: 13, fontWeight: Typography.bold },
  deltaTo: { width: 64, textAlign: 'right', fontSize: Typography.sm, fontWeight: Typography.bold },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.sm },
  chip: {
    flexShrink: 1,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.warningLight,
  },
  chipText: { fontSize: 11, fontWeight: Typography.semibold, color: Colors.warningDark, flexShrink: 1, flexWrap: 'wrap' },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  metricLabel: { fontSize: Typography.sm, color: Colors.textSecondary },
  metricValue: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  stressBarTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.gray100,
    overflow: 'hidden',
    marginTop: 4,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 5,
  },
  alertIcon: { fontSize: 13, marginRight: 6, marginTop: 1 },
  alertText: { flex: 1, fontSize: Typography.xs, color: Colors.textSecondary, lineHeight: 17 },
  confText: { fontSize: Typography.xs, color: Colors.textTertiary, marginTop: Spacing.xs, textAlign: 'right' },
  runWrap: { paddingHorizontal: Spacing.md, marginTop: Spacing.md },
});

const PARAMS: {
  key: keyof SimState;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
}[] = [
  { key: 'temperature', label: 'Temperature', unit: '°C', min: 10, max: 45, step: 0.5, decimals: 1 },
  { key: 'ph', label: 'pH', unit: '', min: 4, max: 10, step: 0.1, decimals: 1 },
  { key: 'dissolvedOxygen', label: 'Dissolved O₂', unit: ' mg/L', min: 0, max: 15, step: 0.1, decimals: 1 },
  { key: 'ammonia', label: 'Ammonia', unit: ' mg/L', min: 0, max: 2, step: 0.02, decimals: 2 },
  { key: 'turbidity', label: 'Turbidity', unit: ' NTU', min: 0, max: 150, step: 2, decimals: 0 },
];

const DELTA_LABELS: Record<string, { label: string; unit: string }> = {
  temperature: { label: 'Temperature', unit: '°C' },
  ph: { label: 'pH', unit: '' },
  dissolvedOxygen: { label: 'Dissolved O₂', unit: ' mg/L' },
  ammonia: { label: 'Ammonia', unit: ' mg/L' },
  turbidity: { label: 'Turbidity', unit: ' NTU' },
  nitrite: { label: 'Nitrite', unit: ' mg/L' },
};

export const SimulationLabScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { currentPond, selectedSpeciesId, setSelectedSpecies } = usePondStore();
  const species = SPECIES.find((s) => s.id === selectedSpeciesId) ?? SPECIES[0];

  // Slider state — seeded from live pond, species midpoint as fallback.
  const [sim, setSim] = useState<SimState>({
    temperature: 29,
    ph: 7.8,
    dissolvedOxygen: 7,
    ammonia: 0.1,
    turbidity: 20,
  });
  const [seeded, setSeeded] = useState(false);
  const [feedSchedule, setFeedSchedule] = useState<
    { dailyRationGrams?: number; feedingTimesPerDay?: number; feedType?: string } | undefined
  >(undefined);

  useEffect(() => {
    if (!seeded && currentPond) {
      setSim({
        temperature: currentPond.temperature ?? 29,
        ph: currentPond.ph ?? 7.8,
        dissolvedOxygen: currentPond.dissolvedOxygen ?? 7,
        ammonia: currentPond.ammonia ?? 0.1,
        turbidity: currentPond.turbidity ?? 20,
      });
      setSeeded(true);
    }
    fetchPondProfile(FARM_ID, POND_ID)
      .then((p) => { if (p?.feedSchedule) setFeedSchedule(p.feedSchedule); })
      .catch(() => {});
  }, [currentPond, seeded]);

  const [predicting, setPredicting] = useState(false);
  const [wqResult, setWqResult] = useState<WaterQualityPrediction | null>(null);
  const [fbResult, setFbResult] = useState<FishBehaviorPrediction | null>(null);

  // Tank reacts instantly to slider state — the "simulation" the web version
  // had: drag params → creature migrates/stresses via the rule classifier.
  const doPct = doMgLToPercent(sim.dissolvedOxygen, sim.temperature);
  const behavior = classifyBehavior(species, doPct, sim.temperature, sim.ph, sim.ammonia, sim.turbidity);
  const behaviorInfo = BEHAVIOR_COLORS[behavior];

  const setParam = (key: keyof SimState) => (v: number) =>
    setSim((s) => ({ ...s, [key]: v }));

  const resetToLive = () => {
    if (!currentPond) return;
    setSim({
      temperature: currentPond.temperature ?? sim.temperature,
      ph: currentPond.ph ?? sim.ph,
      dissolvedOxygen: currentPond.dissolvedOxygen ?? sim.dissolvedOxygen,
      ammonia: currentPond.ammonia ?? sim.ammonia,
      turbidity: currentPond.turbidity ?? sim.turbidity,
    });
  };

  const runPrediction = async () => {
    setPredicting(true);
    try {
      const pondState = {
        pondId: POND_ID,
        farmId: FARM_ID,
        temperature: sim.temperature,
        ph: sim.ph,
        dissolvedOxygen: sim.dissolvedOxygen,
        ammonia: sim.ammonia,
        turbidity: sim.turbidity,
        timestamp: new Date().toISOString(),
      };
      const [wq, fb] = await Promise.all([
        predictWaterQuality(pondState),
        predictFishBehavior(pondState, feedSchedule),
      ]);
      setWqResult(wq);
      setFbResult(fb);
    } catch (err) {
      showAlert('Prediction Failed', (err as Error).message ?? 'Could not reach ML backend');
    } finally {
      setPredicting(false);
    }
  };

  const deltas = useMemo(() => {
    if (!wqResult) return [];
    return Object.entries(wqResult.predictions)
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([key, predicted]) => ({
        key,
        label: DELTA_LABELS[key]?.label ?? key,
        unit: DELTA_LABELS[key]?.unit ?? '',
        before: (sim as unknown as Record<string, number>)[key],
        after: predicted as number,
      }));
  }, [wqResult, sim]);

  const stressPct = fbResult ? Math.round(fbResult.stressIndex * 100) : 0;
  const stressColor =
    stressPct <= 25 ? Colors.success : stressPct <= 55 ? Colors.warning : Colors.error;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.75}>
          <Text style={styles.backBtnText}>‹</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Simulation Lab</Text>
          <Text style={styles.headerSub}>Adjust parameters → watch the pond react</Text>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Species + live behavior status */}
        <View style={styles.speciesRow}>
          <SpeciesPicker
            selectedId={selectedSpeciesId}
            onSelect={(s) => setSelectedSpecies(s.id)}
          />
          <View style={[styles.statusChip, { backgroundColor: behaviorInfo.bg }]}>
            <View style={[styles.statusDot, { backgroundColor: behaviorInfo.dot }]} />
            <Text style={[styles.statusText, { color: behaviorInfo.color }]}>{behaviorInfo.label}</Text>
          </View>
        </View>

        {/* Tank — instant reaction to slider values */}
        <View style={styles.section}>
          <AquaTank
            data={{
              state: behaviorInfo.label,
              predictedDoPercent: doPct,
              temperature: sim.temperature,
              ph: sim.ph,
            }}
            selectedSpecies={species}
            behaviorState={behavior}
          />
        </View>

        {/* Parameter sliders */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Adjust Parameters</Text>
          <View style={styles.sliderCard}>
            <TouchableOpacity style={styles.resetBtn} onPress={resetToLive} activeOpacity={0.7}>
              <Text style={styles.resetText}>↺ Reset to live</Text>
            </TouchableOpacity>
            {PARAMS.map((p) => (
              <ParamSlider
                key={p.key}
                label={p.label}
                value={sim[p.key]}
                onChange={setParam(p.key)}
                min={p.min}
                max={p.max}
                step={p.step}
                unit={p.unit}
                decimals={p.decimals}
              />
            ))}
          </View>
        </View>

        <View style={styles.runWrap}>
          <Button
            title={predicting ? 'Running models…' : '🧠 Run ML Prediction'}
            onPress={runPrediction}
            loading={predicting}
          />
        </View>

        {predicting && (
          <View style={styles.section}>
            <Loading inline message="Querying trained models…" />
          </View>
        )}

        {/* Water quality forecast */}
        {wqResult && !predicting && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Predicted Next State</Text>
            <View style={styles.resultCard}>
              {deltas.map((d, i) => {
                const diff = d.after - (d.before ?? 0);
                const isUp = diff > 0.01;
                const isDown = diff < -0.01;
                const arrowColor = isUp ? Colors.error : isDown ? Colors.success : Colors.textTertiary;
                return (
                  <View key={d.key} style={[styles.deltaRow, i === deltas.length - 1 && styles.deltaRowLast]}>
                    <Text style={styles.deltaParam}>{d.label}</Text>
                    <Text style={styles.deltaFrom}>
                      {d.before !== undefined ? d.before.toFixed(1) : '—'}{d.unit}
                    </Text>
                    <Text style={[styles.deltaArrow, { color: arrowColor }]}>
                      {isUp ? '↑' : isDown ? '↓' : '→'}
                    </Text>
                    <Text style={[styles.deltaTo, { color: arrowColor }]}>
                      {d.after.toFixed(2)}{d.unit}
                    </Text>
                  </View>
                );
              })}
              {wqResult.anomalies.length > 0 && (
                <View style={styles.chipsRow}>
                  {wqResult.anomalies.map((a, i) => (
                    <View key={i} style={styles.chip}>
                      <Text style={styles.chipText}>⚠ {a.message ?? a.param ?? 'anomaly'}</Text>
                    </View>
                  ))}
                </View>
              )}
              <Text style={styles.confText}>
                risk: {wqResult.riskLevel} · confidence {Math.round(wqResult.confidence * 100)}%
              </Text>
            </View>
          </View>
        )}

        {/* Fish behavior forecast */}
        {fbResult && !predicting && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Behavior & Feeding Forecast</Text>
            <View style={styles.resultCard}>
              <View style={styles.metricRow}>
                <Text style={styles.metricLabel}>Stress index</Text>
                <Text style={[styles.metricValue, { color: stressColor }]}>{stressPct}%</Text>
              </View>
              <View style={styles.stressBarTrack}>
                <View style={{ height: 8, width: `${stressPct}%`, backgroundColor: stressColor, borderRadius: 4 }} />
              </View>
              <View style={[styles.metricRow, { marginTop: Spacing.sm }]}>
                <Text style={styles.metricLabel}>Feeding response</Text>
                <Text style={styles.metricValue}>{fbResult.feedingResponse}</Text>
              </View>
              <View style={styles.metricRow}>
                <Text style={styles.metricLabel}>Feed conversion ratio</Text>
                <Text style={styles.metricValue}>{fbResult.feedConversionRatio}</Text>
              </View>
              {fbResult.optimalFeedingWindow && (
                <View style={styles.metricRow}>
                  <Text style={styles.metricLabel}>Best feeding window</Text>
                  <Text style={styles.metricValue}>
                    {fbResult.optimalFeedingWindow.start} – {fbResult.optimalFeedingWindow.end}
                  </Text>
                </View>
              )}
              {fbResult.behaviorAlerts.map((a, i) => (
                <View key={i} style={styles.alertRow}>
                  <Text style={styles.alertIcon}>⚠️</Text>
                  <Text style={styles.alertText}>{a.message ?? a.type}</Text>
                </View>
              ))}
              {fbResult.recommendations.map((r, i) => (
                <View key={i} style={styles.alertRow}>
                  <Text style={styles.alertIcon}>💡</Text>
                  <Text style={styles.alertText}>{r}</Text>
                </View>
              ))}
              <Text style={styles.confText}>confidence {Math.round(fbResult.confidence * 100)}%</Text>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};
