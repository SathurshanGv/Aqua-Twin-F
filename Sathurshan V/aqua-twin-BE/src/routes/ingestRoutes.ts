import { Router, Request, Response } from 'express';
import { updatePondState } from '../services/pondService';
import { emitPondUpdate } from '../services/websocketService';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';
import { isMockMode, mockPondState } from '../utils/mockMode';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { ingestReadingSchema, sensorHealthSchema } from '../utils/validation';
import { setSensorHealth } from '../services/sensorHealthService';
import { PondState } from '../types';

const router = Router();

/**
 * Public ingest endpoint used by the Aquavolt backend to push live MQTT readings
 * (already converted from DO % to mg/L) into the AquaTwin persistence + alerting pipeline.
 *
 * Gated by AQUAVOLT_INGEST_PUBLIC (default true in dev). Disable in production.
 * If AQUAVOLT_INGEST_KEY is set, callers must send it as the x-ingest-key header.
 *
 * Body:
 *   { farmId, pondId, temperature, ph, dissolvedOxygen,
 *     ammonia?, turbidity?, nitrite?, salinity?, timestamp?, source? }
 */
router.post(
  '/ingest',
  asyncHandler(async (req: Request, res: Response) => {
    if (!env.AQUAVOLT_INGEST_PUBLIC) {
      error(res, 'Public ingest disabled', 403);
      return;
    }

    // When a shared key is configured, callers must present it. Unset = open
    // dev behavior (Aquavolt backend sends the header only when configured).
    if (env.AQUAVOLT_INGEST_KEY && req.headers['x-ingest-key'] !== env.AQUAVOLT_INGEST_KEY) {
      error(res, 'Invalid or missing ingest key', 401);
      return;
    }

    const parsed = ingestReadingSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const msg = issue ? `${issue.path.join('.')}: ${issue.message}` : 'Invalid payload';
      logger.warn(`Rejected ingest payload: ${msg}`);
      error(res, `Invalid reading — ${msg}`, 400);
      return;
    }

    const {
      farmId,
      pondId,
      temperature,
      ph,
      dissolvedOxygen,
      ammonia,
      turbidity,
      nitrite,
      salinity,
      timestamp,
      source,
      dataQuality,
    } = parsed.data;

    const state: PondState = {
      pondId,
      farmId,
      timestamp: timestamp ? new Date(timestamp) : new Date(),
      ph,
      temperature,
      dissolvedOxygen,
      ammonia,
      nitrite,
      turbidity,
      salinity,
      source,
      dataQuality,
    };

    if (isMockMode()) {
      // Skip MongoDB; emit a mock pond:update so WebSocket clients still get live ticks.
      const mock = mockPondState(state.pondId, state.farmId);
      emitPondUpdate(mock.farmId, mock.pondId, mock);
      logger.info(`[mock] Ingested reading for ${state.pondId} (no DB write)`);
      success(res, { persisted: false, mock: true }, 'Ingested (mock mode)');
      return;
    }

    await updatePondState(state);
    logger.info(
      `[ingest] ${state.pondId} ← { ph:${ph} temp:${temperature}°C DO:${dissolvedOxygen}mg/L ` +
      `src:${source ?? 'n/a'}${dataQuality ? ` q:${dataQuality}` : ''} } → MongoDB + socket emit`
    );
    success(res, { persisted: true }, 'Ingested');
  })
);

/**
 * Sensor-health reports from the Aquavolt backend's validator.
 * Stored in memory + re-emitted as 'sensor:health' on the farm room —
 * the mobile Dashboard badge reads this.
 */
router.post(
  '/ingest/health',
  asyncHandler(async (req: Request, res: Response) => {
    if (!env.AQUAVOLT_INGEST_PUBLIC) {
      error(res, 'Public ingest disabled', 403);
      return;
    }
    if (env.AQUAVOLT_INGEST_KEY && req.headers['x-ingest-key'] !== env.AQUAVOLT_INGEST_KEY) {
      error(res, 'Invalid or missing ingest key', 401);
      return;
    }

    const parsed = sensorHealthSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const msg = issue ? `${issue.path.join('.')}: ${issue.message}` : 'Invalid payload';
      error(res, `Invalid health report — ${msg}`, 400);
      return;
    }

    const record = setSensorHealth(parsed.data);
    logger.info(
      `[ingest/health] ${parsed.data.pondId} ← { status:${record.status} } → sensor:health emit`
    );
    success(res, { status: record.status }, 'Health updated');
  })
);

export default router;
