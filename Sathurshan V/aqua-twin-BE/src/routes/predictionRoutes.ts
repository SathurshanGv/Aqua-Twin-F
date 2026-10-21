import { Router } from 'express';
import { Request, Response } from 'express';
import { asyncHandler } from '../utils/helpers';
import { success } from '../utils/ApiResponse';
import { isMockMode } from '../utils/mockMode';
import { predictWaterQuality, predictFishBehavior } from '../services/pythonBridgeService';
import { logger } from '../utils/logger';

const router = Router();

// Mock water quality prediction
function mockWaterQuality(pondState: Record<string, unknown>) {
  const ph = (pondState.ph as number) ?? 7.5;
  const do_val = (pondState.dissolvedOxygen as number) ?? 7.0;
  const ammonia = (pondState.ammonia as number) ?? 0.1;
  const temp = (pondState.temperature as number) ?? 28.0;
  const turbidity = (pondState.turbidity as number) ?? 20.0;

  return {
    predictions: {
      ph: Math.round((ph + (7.8 - ph) * 0.02) * 1000) / 1000,
      dissolvedOxygen: Math.round(Math.max(0, do_val - 0.05) * 1000) / 1000,
      ammonia: Math.round(Math.min(5.0, ammonia + 0.002) * 10000) / 10000,
      temperature: Math.round(temp * 100) / 100,
      turbidity: Math.round(Math.max(5.0, turbidity - 0.1) * 100) / 100,
      nitrite: 0.0,
    },
    riskLevel: 'low',
    anomalies: [],
    confidence: 0.75,
  };
}

// Mock fish behavior prediction
function mockFishBehavior(pondState: Record<string, unknown>) {
  const do_val = (pondState.dissolvedOxygen as number) ?? 7.0;
  const ammonia = (pondState.ammonia as number) ?? 0.1;
  const temp = (pondState.temperature as number) ?? 28.0;

  let stress = 0;
  if (do_val < 6) stress += (6 - do_val) / 2 * 0.35;
  if (ammonia > 0.1) stress += Math.min(0.4, (ammonia - 0.1) / 0.4 * 0.3);
  if (temp > 30 || temp < 26) stress += 0.2;

  const response = stress <= 0.15 ? 'excellent' : stress <= 0.35 ? 'good' : stress <= 0.60 ? 'reduced' : 'suppressed';

  return {
    feedingResponse: response,
    feedConversionRatio: Math.round((1.4 * (1 + stress * 0.8)) * 100) / 100,
    stressIndex: Math.round(stress * 1000) / 1000,
    behaviorAlerts: [],
    recommendations: ['Conditions are optimal. Maintain current feeding schedule.'],
    optimalFeedingWindow: { start: '07:00', end: '09:00', note: 'Standard morning feeding window.' },
    confidence: 0.75,
  };
}

// POST /api/v1/predict/water-quality
router.post('/predict/water-quality', asyncHandler(async (req: Request, res: Response) => {
  const { pondState, features } = req.body as {
    pondState: Record<string, unknown>;
    features?: string[];
  };

  if (!pondState) {
    res.status(400).json({ success: false, error: 'pondState is required' });
    return;
  }

  if (isMockMode()) {
    success(res, mockWaterQuality(pondState), 'Water quality prediction (mock)');
    return;
  }

  try {
    const result = await predictWaterQuality({ pondState, features: features ?? [] });
    if (result.success && result.result) {
      success(res, result.result, 'Water quality prediction complete');
    } else {
      logger.error('Water quality prediction failed:', result.error);
      success(res, mockWaterQuality(pondState), 'Water quality prediction (fallback)');
    }
  } catch (err) {
    logger.error('Water quality prediction failed, returning mock', err);
    success(res, mockWaterQuality(pondState), 'Water quality prediction (fallback)');
  }
}));

// POST /api/v1/predict/fish-behavior
router.post('/predict/fish-behavior', asyncHandler(async (req: Request, res: Response) => {
  const { pondState, feedSchedule } = req.body as {
    pondState: Record<string, unknown>;
    feedSchedule?: unknown;
  };

  if (!pondState) {
    res.status(400).json({ success: false, error: 'pondState is required' });
    return;
  }

  if (isMockMode()) {
    success(res, mockFishBehavior(pondState), 'Fish behavior prediction (mock)');
    return;
  }

  try {
    const result = await predictFishBehavior({ pondState, feedSchedule: feedSchedule ?? {} });
    if (result.success && result.result) {
      success(res, result.result, 'Fish behavior prediction complete');
    } else {
      logger.error('Fish behavior prediction failed:', result.error);
      success(res, mockFishBehavior(pondState), 'Fish behavior prediction (fallback)');
    }
  } catch (err) {
    logger.error('Fish behavior prediction failed, returning mock', err);
    success(res, mockFishBehavior(pondState), 'Fish behavior prediction (fallback)');
  }
}));

export default router;
