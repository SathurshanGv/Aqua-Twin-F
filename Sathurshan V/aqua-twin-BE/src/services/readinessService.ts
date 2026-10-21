import { getAllPondStates, getPondHistory } from './pondService';
import {
  calculateFarmReadinessScore,
  calculateRisk,
  overallRiskLevel,
  TrendData,
} from '../utils/calculations';
import { FarmReadinessModel } from '../models/FarmReadiness';
import { FarmReadiness, PondState } from '../types';
import { logger } from '../utils/logger';

export async function calculateAndStoreReadiness(farmId: string): Promise<FarmReadiness> {
  const ponds = await getAllPondStates(farmId);

  if (ponds.length === 0) {
    throw new Error('No pond data available for farm');
  }

  const aggregated = aggregatePondMetrics(ponds);

  // Fetch recent history from first pond for trend analysis (last 12 readings ≈ 24h)
  let trends: TrendData | undefined;
  try {
    const history = await getPondHistory(farmId, ponds[0].pondId, 12);
    if (history.length >= 2) {
      trends = buildTrendData(history);
    }
  } catch (err) {
    logger.warn('Could not fetch pond history for trend analysis', err);
  }

  const score = calculateFarmReadinessScore(aggregated, trends);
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
    },
    riskFactors: {
      phRisk: risk.phRisk,
      oxygenRisk: risk.oxygenRisk,
      ammoniaRisk: risk.ammoniaRisk,
      temperatureRisk: risk.temperatureRisk,
      overall,
    },
    calculatedAt: new Date(),
  };

  await FarmReadinessModel.create(readiness);
  logger.info(`Farm readiness calculated for ${farmId}: ${score} (trend penalty applied: ${trends ? 'yes' : 'no'})`);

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
    ammonia: defined(sorted.map((p) => p.ammonia)),
    temperature: sorted.map((p) => p.temperature),
    turbidity: defined(sorted.map((p) => p.turbidity)),
  };
}
