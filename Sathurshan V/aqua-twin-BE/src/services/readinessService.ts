import { getAllPondStates, getPondHistory } from './pondService';
import {
  calculateRisk,
  overallRiskLevel,
  calculateTrendPenalty,
  calculateStabilityBonus,
  scoreParamContinuous,
  TrendData,
} from '../utils/calculations';
import { getSensorHealth } from './sensorHealthService';
import { getSpeciesProfile, SpeciesProfile } from '../constants/speciesProfiles';
import { PondProfileModel, DEFAULT_THRESHOLDS } from '../models/PondProfile';
import { FarmReadinessModel } from '../models/FarmReadiness';
import { FarmReadiness, PondState } from '../types';
import { logger } from '../utils/logger';

// Composite weights — readiness means "sensors attached, setup done, water
// right for the species". Water quality is the largest term; sensor health
// keeps an honestly-faulted probe from hiding behind sim-substituted data.
const WEIGHTS = { waterQuality: 0.4, sensorHealth: 0.2, connectivity: 0.15, configuration: 0.15, stability: 0.1 };
const PARAM_WEIGHTS = { dissolvedOxygen: 30, ammonia: 20, ph: 20, temperature: 15, turbidity: 10, nitrite: 5 };

const SENSOR_STATUS_SCORE = { ok: 100, degraded: 60, offline: 10, unknown: 30 };

export async function calculateAndStoreReadiness(farmId: string): Promise<FarmReadiness> {
  const ponds = await getAllPondStates(farmId);

  if (ponds.length === 0) {
    throw new Error('No pond data available for farm');
  }

  const aggregated = aggregatePondMetrics(ponds);

  // Species context comes from the pond profile — water quality is judged
  // against the stocked species' bands, not generic thresholds.
  const profile = await PondProfileModel.findOne({ farmId, pondId: ponds[0].pondId }).lean();
  const speciesKey = profile?.speciesKey;
  const species = getSpeciesProfile(speciesKey);

  // Time-windowed trends (last 24h) — NOT a fixed count: under the sim
  // heartbeat cadence "last 12 readings" would span only minutes.
  let trends: TrendData | undefined;
  try {
    const history = await getPondHistory(farmId, ponds[0].pondId, 96, 1);
    if (history.length >= 2) {
      trends = buildTrendData(history);
    }
  } catch (err) {
    logger.warn('Could not fetch pond history for trend analysis', err);
  }

  const components = {
    waterQuality: scoreWaterQuality(aggregated, species),
    sensorHealth: scoreSensorHealth(farmId, ponds),
    connectivity: scoreConnectivity(ponds),
    configuration: scoreConfiguration(profile),
    stability: scoreStability(trends),
  };

  const score = Math.round(
    Object.entries(WEIGHTS).reduce(
      (s, [k, w]) => s + components[k as keyof typeof components] * w,
      0
    )
  );

  const risk = calculateRisk(aggregated);
  const overall = overallRiskLevel(risk);

  const readiness: FarmReadiness = {
    farmId,
    score,
    metrics: {
      ph: aggregated.ph,
      temperature: aggregated.temperature,
      dissolvedOxygen: aggregated.dissolvedOxygen,
      ammonia: aggregated.ammonia,
      toxicAmmonia: aggregated.toxicAmmonia,
    },
    riskFactors: {
      phRisk: risk.phRisk,
      oxygenRisk: risk.oxygenRisk,
      ammoniaRisk: risk.ammoniaRisk,
      temperatureRisk: risk.temperatureRisk,
      overall,
    },
    components,
    checklist: buildChecklist(components, farmId, ponds, profile),
    speciesKey,
    calculatedAt: new Date(),
  };

  await FarmReadinessModel.create(readiness);
  logger.info(
    `Farm readiness for ${farmId}: ${score} ` +
    `(wq:${components.waterQuality} sh:${components.sensorHealth} conn:${components.connectivity} ` +
    `cfg:${components.configuration} stab:${components.stability})`
  );

  return readiness;
}

export async function getLatestReadiness(farmId: string): Promise<FarmReadiness | null> {
  const doc = await FarmReadinessModel.findOne({ farmId }).sort({ calculatedAt: -1 }).lean();
  return doc;
}

export async function getReadinessHistory(farmId: string, limit = 30): Promise<FarmReadiness[]> {
  const docs = await FarmReadinessModel.find({ farmId })
    .sort({ calculatedAt: -1 })
    .limit(limit)
    .lean();
  return docs;
}

// --- Component scorers -----------------------------------------------------

/** Species-aware water quality: continuous score per param vs species bands, weighted. */
function scoreWaterQuality(metrics: PondState, species: SpeciesProfile): number {
  const bands: Record<string, { min: number; max: number }> = {
    dissolvedOxygen: species.optimalDissolvedOxygen,
    ammonia: species.optimalAmmonia,
    ph: species.optimalPh,
    temperature: species.optimalTemperature,
    // Turbidity/nitrite have no species table entry — pond-wide defaults.
    turbidity: { min: 10, max: 80 },
    nitrite: { min: 0, max: 0.3 },
  };
  // Derived toxic NH3 takes the ammonia slot when present — scored against
  // an NH3-scale band (the TAN band would let a dangerous fraction pass).
  const ammoniaValue = metrics.toxicAmmonia ?? metrics.ammonia;
  if (metrics.toxicAmmonia !== undefined) bands.ammonia = { min: 0, max: 0.05 };
  let total = 0;
  let weight = 0;
  const pairs: [keyof typeof bands, number | undefined, number][] = [
    ['dissolvedOxygen', metrics.dissolvedOxygen, PARAM_WEIGHTS.dissolvedOxygen],
    ['ammonia', ammoniaValue, PARAM_WEIGHTS.ammonia],
    ['ph', metrics.ph, PARAM_WEIGHTS.ph],
    ['temperature', metrics.temperature, PARAM_WEIGHTS.temperature],
    ['turbidity', metrics.turbidity, PARAM_WEIGHTS.turbidity],
    ['nitrite', metrics.nitrite, PARAM_WEIGHTS.nitrite],
  ];
  for (const [key, value, w] of pairs) {
    if (value === undefined) continue;
    total += scoreParamContinuous(value, bands[key]) * w;
    weight += w;
  }
  return weight ? Math.round(total / weight) : 50;
}

/** Validator-reported hardware health, averaged over farm ponds. */
function scoreSensorHealth(farmId: string, ponds: PondState[]): number {
  const scores = ponds.map(
    (p) => SENSOR_STATUS_SCORE[getSensorHealth(farmId, p.pondId).status] ?? SENSOR_STATUS_SCORE.unknown
  );
  return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
}

/** Freshness of the newest reading — is data actually flowing right now? */
function scoreConnectivity(ponds: PondState[]): number {
  const newest = Math.max(...ponds.map((p) => new Date(p.timestamp).getTime()));
  const ageMin = (Date.now() - newest) / 60000;
  if (ageMin < 5) return 100;
  if (ageMin < 30) return 80;
  if (ageMin < 120) return 50;
  return 15;
}

/** Setup completeness: profile exists + species chosen + thresholds tuned. */
function scoreConfiguration(profile: { speciesKey?: string; stockingDate?: Date; criticalThresholds?: Record<string, number> } | null): number {
  if (!profile) return 15;
  let s = 40;
  if (profile.speciesKey) s += 30;
  const t = profile.criticalThresholds;
  const tuned = t && Object.entries(DEFAULT_THRESHOLDS).some(([k, v]) => (t as Record<string, number>)[k] !== v);
  if (tuned || profile.stockingDate) s += 30;
  return s;
}

/** Stability from 24h trends — steady readings score high. */
function scoreStability(trends?: TrendData): number {
  if (!trends) return 70; // no history → neutral
  const penalty = calculateTrendPenalty(trends);
  const bonus = calculateStabilityBonus(trends);
  return Math.max(0, Math.min(100, 70 + 3 * bonus - 2 * penalty));
}

// --- Checklist ---------------------------------------------------------------

function buildChecklist(
  components: FarmReadiness['components'] & Record<string, number>,
  farmId: string,
  ponds: PondState[],
  profile: {
    speciesKey?: string;
    criticalThresholds?: Record<string, number>;
    tanTest?: { tanMgL?: number; testedAt?: Date };
  } | null
): NonNullable<FarmReadiness['checklist']> {
  const newestMs = Math.max(...ponds.map((p) => new Date(p.timestamp).getTime()));
  const ageMin = Math.round((Date.now() - newestMs) / 60000);
  const ageDetail = ageMin < 1 ? 'last reading <1 min ago' : `last reading ${ageMin} min ago`;

  const statuses = ponds.map((p) => getSensorHealth(farmId, p.pondId).status);
  const worst = statuses.includes('offline') ? 'offline' : statuses.includes('degraded') ? 'degraded' : statuses[0] ?? 'unknown';
  const tuned = profile?.criticalThresholds &&
    Object.entries(DEFAULT_THRESHOLDS).some(([k, v]) => (profile.criticalThresholds as Record<string, number>)[k] !== v);

  return [
    { id: 'sensors_reporting', label: 'Sensors reporting', passed: components.sensorHealth >= 60, detail: `health: ${worst}` },
    { id: 'data_flowing', label: 'Data flowing', passed: components.connectivity >= 80, detail: ageDetail },
    { id: 'species_configured', label: 'Species configured', passed: !!profile?.speciesKey, detail: profile?.speciesKey ?? 'not set' },
    { id: 'thresholds_set', label: 'Thresholds configured', passed: !!tuned, detail: tuned ? 'custom' : 'defaults' },
    { id: 'water_safe', label: 'Water in range', passed: components.waterQuality >= 80, detail: `${components.waterQuality}/100` },
    { id: 'readings_stable', label: 'Readings stable', passed: components.stability >= 70, detail: `${components.stability}/100` },
    { id: 'ammonia_tested', label: 'Ammonia test recorded', passed: !!profile?.tanTest?.tanMgL, detail: profile?.tanTest?.tanMgL !== undefined ? `TAN ${profile.tanTest.tanMgL} mg/L` : 'weekly test needed' },
  ];
}

// --- Helpers ----------------------------------------------------------------

function aggregatePondMetrics(ponds: PondState[]): PondState {
  // Average over the ponds that actually report a param — missing sensors
  // produce undefined, not a fake 0 dragged into the mean.
  const avg = (arr: (number | undefined)[]) => {
    const vals = arr.filter((v): v is number => v !== undefined);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : undefined;
  };

  return {
    pondId: 'aggregated',
    farmId: ponds[0].farmId,
    timestamp: new Date(),
    ph: avg(ponds.map((p) => p.ph)) as number,
    temperature: avg(ponds.map((p) => p.temperature)) as number,
    dissolvedOxygen: avg(ponds.map((p) => p.dissolvedOxygen)) as number,
    ammonia: avg(ponds.map((p) => p.ammonia)),
    toxicAmmonia: avg(ponds.map((p) => p.toxicAmmonia)),
    nitrite: avg(ponds.map((p) => p.nitrite)),
    turbidity: avg(ponds.map((p) => p.turbidity)),
  };
}

function buildTrendData(history: PondState[]): TrendData {
  const sorted = [...history].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const defined = (arr: (number | undefined)[]) =>
    arr.filter((v): v is number => v !== undefined);
  return {
    ph: sorted.map((p) => p.ph),
    dissolvedOxygen: sorted.map((p) => p.dissolvedOxygen),
    // NH3 varies with live pH/temp so it carries a real trend signal;
    // TAN readings only change when the farmer retests.
    ammonia: defined(sorted.map((p) => p.toxicAmmonia ?? p.ammonia)),
    temperature: sorted.map((p) => p.temperature),
    turbidity: defined(sorted.map((p) => p.turbidity)),
  };
}
