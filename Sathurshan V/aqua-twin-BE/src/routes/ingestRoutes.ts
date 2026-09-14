import { Router, Request, Response } from 'express';
import { updatePondState } from '../services/pondService';
import { emitPondUpdate } from '../services/websocketService';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';
import { isMockMode, mockPondState } from '../utils/mockMode';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { PondState } from '../types';

const router = Router();

/**
 * Public ingest endpoint used by the Aquavolt backend to push live MQTT readings
 * (already converted from DO % to mg/L) into the AquaTwin persistence + alerting pipeline.
 *
 * Gated by AQUAVOLT_INGEST_PUBLIC (default true in dev). Disable in production.
 *
 * Body:
 *   { farmId, pondId, temperature, ph, dissolvedOxygen, ammonia?, turbidity?, nitrite?, salinity?, timestamp? }
 */
router.post(
  '/ingest',
  asyncHandler(async (req: Request, res: Response) => {
    if (!env.AQUAVOLT_INGEST_PUBLIC) {
      error(res, 'Public ingest disabled', 403);
      return;
    }

    const {
      farmId,
      pondId,
      temperature,
      ph,
      dissolvedOxygen,
      ammonia = 0.1,
      turbidity = 20,
      nitrite = 0,
      salinity,
      timestamp,
    } = req.body ?? {};

    if (!farmId || !pondId || temperature === undefined || ph === undefined || dissolvedOxygen === undefined) {
      error(res, 'farmId, pondId, temperature, ph, and dissolvedOxygen are required', 400);
      return;
    }

    const state: PondState = {
      pondId: String(pondId),
      farmId: String(farmId),
      timestamp: timestamp ? new Date(timestamp) : new Date(),
      ph: Number(ph),
      temperature: Number(temperature),
      dissolvedOxygen: Number(dissolvedOxygen),
      ammonia: Number(ammonia),
      nitrite: Number(nitrite),
      turbidity: Number(turbidity),
      salinity: salinity !== undefined ? Number(salinity) : undefined,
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
    logger.info(`Ingested reading for ${state.pondId} (farm ${state.farmId})`);
    success(res, { persisted: true }, 'Ingested');
  })
);

export default router;
