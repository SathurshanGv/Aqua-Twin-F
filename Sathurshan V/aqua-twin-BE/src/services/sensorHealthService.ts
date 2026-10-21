import { SensorHealth } from '../types';
import { emitSensorHealth } from './websocketService';
import { logger } from '../utils/logger';

/**
 * In-memory store of the latest sensor-health report per pond.
 * Populated by POST /api/v1/ingest/health from the Aquavolt backend's
 * validator; re-emitted over the farm socket room for the mobile badge.
 * Ephemeral by design — health is a live signal, not history.
 */

interface HealthRecord extends SensorHealth {
  farmId: string;
  pondId: string;
  reportedAt: Date;
}

const latestByPond = new Map<string, HealthRecord>();

export function setSensorHealth(report: {
  farmId: string;
  pondId: string;
  status: SensorHealth['status'];
  since?: string;
  consecutiveRejects?: number;
  lastReason?: string | null;
  lastAcceptedAt?: string | null;
}): HealthRecord {
  const record: HealthRecord = {
    ...report,
    reportedAt: new Date(),
  };
  latestByPond.set(`${report.farmId}:${report.pondId}`, record);
  emitSensorHealth(report.farmId, { ...record });
  logger.debug(`Sensor health for ${record.pondId}: ${record.status}`);
  return record;
}

export function getSensorHealth(farmId: string, pondId: string): SensorHealth {
  return latestByPond.get(`${farmId}:${pondId}`) ?? { status: 'unknown' };
}
