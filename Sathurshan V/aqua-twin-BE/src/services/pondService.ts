import { PondReadingModel } from '../models/PondReading';
import { PondState } from '../types';
import { logger } from '../utils/logger';
import { enqueueNotification } from './queueService';
import { emitPondUpdate, emitFarmAlert } from './websocketService';
import { UserModel } from '../models/User';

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
    source: 'real_sensor',
  });
  logger.debug(`Pond state updated: ${state.pondId}`);

  // Emit real-time update to all subscribed WebSocket clients
  emitPondUpdate(state.farmId, state.pondId, state);

  // Simple risk check: critical if any parameter is out of bounds
  const isCritical =
    state.ph < 6 || state.ph > 9 ||
    state.dissolvedOxygen < 3 ||
    state.ammonia > 1 ||
    state.temperature > 35;

  if (isCritical) {
    const alertParams = {
      ph: state.ph,
      dissolvedOxygen: state.dissolvedOxygen,
      ammonia: state.ammonia,
      temperature: state.temperature,
    };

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
}

export async function getPondHistory(
  farmId: string,
  pondId: string,
  limitCount = 100
): Promise<PondState[]> {
  const docs = await PondReadingModel
    .find({ farmId, pondId })
    .sort({ timestamp: -1 })
    .limit(limitCount)
    .lean();
  return docs.map((d) => mapToPondState(d));
}

function mapToPondState(data: Record<string, unknown>): PondState {
  return {
    pondId: String(data.pondId),
    farmId: String(data.farmId),
    timestamp: new Date(data.timestamp as string),
    ph: Number(data.ph),
    temperature: Number(data.temperature),
    dissolvedOxygen: Number(data.dissolvedOxygen),
    ammonia: Number(data.ammonia),
    nitrite: data.nitrite !== undefined ? Number(data.nitrite) : 0,
    turbidity: Number(data.turbidity),
    salinity: data.salinity !== undefined ? Number(data.salinity) : undefined,
    fishCount: data.population !== undefined ? Number(data.population) : undefined,
    feedRate: data.feedRate !== undefined ? Number(data.feedRate) : undefined,
    imageUrls: (data.imageUrls as string[]) || [],
  };
}
