import { PondReadingModel } from '../models/PondReading';
import { PondProfileModel, DEFAULT_THRESHOLDS, CriticalThresholds } from '../models/PondProfile';
import { PondState } from '../types';
import { logger } from '../utils/logger';
import { enqueueNotification } from './queueService';
import { emitPondUpdate, emitFarmAlert, emitReadinessUpdate } from './websocketService';
import { UserModel } from '../models/User';

// Cached pond profiles (thresholds) — avoids a DB hit on every reading.
const PROFILE_CACHE_TTL_MS = 60_000;
const profileCache = new Map<string, { at: number; thresholds: CriticalThresholds }>();

// Edge-triggered alert state: alert only on transition INTO critical.
const lastCriticalByPond = new Map<string, boolean>();

// Readiness auto-recalc throttle — the sim heartbeat writes every ~30s, so
// recalc at most once per 5 min per farm.
const READINESS_RECALC_MS = 5 * 60 * 1000;
const lastReadinessCalcByFarm = new Map<string, number>();

function maybeRecalculateReadiness(farmId: string): void {
  const last = lastReadinessCalcByFarm.get(farmId) ?? 0;
  if (Date.now() - last < READINESS_RECALC_MS) return;
  lastReadinessCalcByFarm.set(farmId, Date.now());
  void import('./readinessService')
    .then(({ calculateAndStoreReadiness }) => calculateAndStoreReadiness(farmId))
    .then((readiness) => emitReadinessUpdate(farmId, { ...readiness }))
    .catch((err) => logger.warn('Readiness auto-recalc failed', err));
}

async function getThresholds(farmId: string, pondId: string): Promise<CriticalThresholds> {
  const key = `${farmId}:${pondId}`;
  const cached = profileCache.get(key);
  if (cached && Date.now() - cached.at < PROFILE_CACHE_TTL_MS) return cached.thresholds;

  let thresholds = DEFAULT_THRESHOLDS;
  try {
    const profile = await PondProfileModel.findOne({ farmId, pondId }).lean();
    if (profile?.criticalThresholds) {
      thresholds = { ...DEFAULT_THRESHOLDS, ...profile.criticalThresholds };
    }
  } catch (err) {
    logger.warn('Pond profile lookup failed, using default thresholds', err);
  }
  profileCache.set(key, { at: Date.now(), thresholds });
  return thresholds;
}

/** Test/dev helper: drop the cached profile + alert state for a pond. */
export function clearPondCaches(): void {
  profileCache.clear();
  lastCriticalByPond.clear();
}

export async function getPondState(farmId: string, pondId: string): Promise<PondState | null> {
  const doc = await PondReadingModel
    .findOne({ farmId, pondId })
    .sort({ timestamp: -1 })
    .lean();
  if (!doc) return null;
  return mapToPondState(doc);
}

export async function getAllPondStates(farmId: string): Promise<PondState[]> {
  const docs = await PondReadingModel.aggregate([
    { $match: { farmId } },
    { $sort: { timestamp: -1 } },
    { $group: { _id: '$pondId', doc: { $first: '$$ROOT' } } },
    { $replaceRoot: { newRoot: '$doc' } },
  ]);
  return docs.map((d) => mapToPondState(d));
}

export async function updatePondState(state: PondState): Promise<void> {
  await PondReadingModel.create({
    pondId: state.pondId,
    farmId: state.farmId,
    timestamp: state.timestamp,
    temperature: state.temperature,
    ph: state.ph,
    dissolvedOxygen: state.dissolvedOxygen,
    ammonia: state.ammonia,
    nitrite: state.nitrite,
    turbidity: state.turbidity,
    salinity: state.salinity,
    feedRate: state.feedRate,
    source: state.source ?? 'real_sensor',
    dataQuality: state.dataQuality,
  });
  logger.debug(`Pond state updated: ${state.pondId}`);

  // Emit real-time update to all subscribed WebSocket clients
  emitPondUpdate(state.farmId, state.pondId, state);

  // Throttled farm-readiness recalculation so the dashboard badge tracks
  // live data without hammering MongoDB on every reading.
  maybeRecalculateReadiness(state.farmId);

  // Critical check against the pond's configured thresholds (generic
  // defaults when no profile exists). Missing params never trigger.
  const t = await getThresholds(state.farmId, state.pondId);
  const isCritical =
    state.ph < t.phMin || state.ph > t.phMax ||
    state.dissolvedOxygen < t.doMinMgL ||
    (state.ammonia !== undefined && state.ammonia > t.ammoniaMaxMgL) ||
    state.temperature > t.tempMaxC;

  // Edge-trigger: only alert on transition into critical, not every reading.
  const key = `${state.farmId}:${state.pondId}`;
  const wasCritical = lastCriticalByPond.get(key) ?? false;
  lastCriticalByPond.set(key, isCritical);
  if (!isCritical || wasCritical) return;

  const alertParams: Record<string, number> = {
    ph: state.ph,
    dissolvedOxygen: state.dissolvedOxygen,
    temperature: state.temperature,
  };
  if (state.ammonia !== undefined) alertParams.ammonia = state.ammonia;

  // Emit real-time alert to all farm clients
  emitFarmAlert(state.farmId, {
    pondId: state.pondId,
    riskLevel: 'critical',
    params: alertParams,
  });

  try {
    const users = await UserModel.find({ farmId: state.farmId }).lean();
    for (const user of users) {
      if (user.notificationPrefs?.email || user.notificationPrefs?.sms) {
        await enqueueNotification({
          type: 'alert',
          userId: user._id.toString(),
          email: user.email,
          phone: user.phone,
          data: {
            pondId: state.pondId,
            riskLevel: 'critical',
            params: alertParams,
          },
        });
      }
    }
    logger.info(`Critical alert enqueued for pond ${state.pondId}`);
  } catch (err) {
    logger.warn('Failed to enqueue alert', err);
  }
}

export async function getPondHistory(
  farmId: string,
  pondId: string,
  limitCount = 100,
  days?: number
): Promise<PondState[]> {
  const query: Record<string, unknown> = { farmId, pondId };
  if (days && days > 0) {
    query.timestamp = { $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) };
  }

  const docs = await PondReadingModel
    .find(query)
    .sort({ timestamp: -1 })
    .lean();

  // Downsample evenly when the range holds more points than requested —
  // keeps multi-month history renderable on the client.
  if (docs.length > limitCount) {
    const stride = docs.length / limitCount;
    const sampled = Array.from({ length: limitCount }, (_, i) => docs[Math.floor(i * stride)]);
    return sampled.map((d) => mapToPondState(d));
  }
  return docs.map((d) => mapToPondState(d));
}

function mapToPondState(data: Record<string, unknown>): PondState {
  const opt = (v: unknown) => (v !== undefined && v !== null ? Number(v) : undefined);
  return {
    pondId: String(data.pondId),
    farmId: String(data.farmId),
    timestamp: new Date(data.timestamp as string),
    ph: Number(data.ph),
    temperature: Number(data.temperature),
    dissolvedOxygen: Number(data.dissolvedOxygen),
    ammonia: opt(data.ammonia),
    nitrite: opt(data.nitrite),
    turbidity: opt(data.turbidity),
    salinity: opt(data.salinity),
    fishCount: opt(data.population),
    feedRate: opt(data.feedRate),
    imageUrls: (data.imageUrls as string[]) || [],
    source: data.source !== undefined ? String(data.source) : undefined,
    dataQuality: (data.dataQuality as PondState['dataQuality']) || undefined,
  };
}
