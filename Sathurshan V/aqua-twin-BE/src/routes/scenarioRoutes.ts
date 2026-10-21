import { Router } from 'express';
import { Request, Response } from 'express';
import { createScenarioCtrl, getScenarioCtrl, runScenarioCtrl, getScenarioHistoryCtrl } from '../controllers/scenarioController';
import { authMiddleware } from '../middleware/authMiddleware';
import { runScenarioPrediction } from '../services/scenarioService';
import { runPythonModel } from '../integrations/pythonBridge';
import { asyncHandler } from '../utils/helpers';
import { success } from '../utils/ApiResponse';
import { PondState, ScenarioAdjustment, ScenarioResult } from '../types';
import { isMockMode, mockScenarioResult } from '../utils/mockMode';
import { logger } from '../utils/logger';

const router = Router();

router.post('/scenarios', authMiddleware, createScenarioCtrl);
router.get('/scenarios/:scenarioId', authMiddleware, getScenarioCtrl);
router.post('/scenarios/run', authMiddleware, runScenarioCtrl);
router.get('/farms/:farmId/scenarios', authMiddleware, getScenarioHistoryCtrl);

// Public ML predict endpoint — called directly by mobile app with current state
router.post('/scenario/predict', asyncHandler(async (req: Request, res: Response) => {
  const { current, adjustments, durationHours, usePondsData } = req.body as {
    current: PondState;
    adjustments: ScenarioAdjustment;
    durationHours: number;
    usePondsData?: boolean;
  };

  if (isMockMode()) {
    // Run the Python rule engine even in mock mode — it doesn't need MongoDB.
    // This makes user adjustments actually affect the result.
    // When usePondsData=true, send stationId so Python tries trained models.
    // When usePondsData=false, omit stationId so Python uses rule engine only.
    try {
      const stationId = usePondsData
        ? (adjustments?.stationId ?? 'station1')
        : '';
      const payloadCurrent = usePondsData
        ? { ...current, stationId }
        : { ...current };  // No stationId → Python defaults to rule engine
      const bridgeResult = await runPythonModel({
        modelScript: 'scenario_predictor.py',
        data: {
          current: payloadCurrent,
          adjustments,
          durationHours: durationHours ?? 24,
          usePondsData: usePondsData ?? true,
        },
      });
      if (bridgeResult.success && bridgeResult.result) {
        const mlResult = bridgeResult.result as {
          predictedState: Partial<PondState>;
          riskLevel: 'low' | 'medium' | 'high' | 'critical';
          confidence: number;
          recommendation: string;
          projectedEffects?: Record<string, unknown>;
          speciesKey?: string;
        };
        const result: ScenarioResult = {
          scenarioId: `mock-${Date.now()}`,
          baseState: current,
          predictedState: mlResult.predictedState,
          riskLevel: mlResult.riskLevel,
          confidence: mlResult.confidence,
          recommendation: mlResult.recommendation,
          projectedEffects: mlResult.projectedEffects as any,
          createdAt: new Date(),
          speciesKey: mlResult.speciesKey ?? adjustments?.speciesKey ?? 'tilapia',
        };
        success(res, result, 'Prediction complete (mock + rule engine)');
        return;
      }
    } catch (err) {
      logger.warn('Python rule engine failed in mock mode, falling back to static mock', err);
    }
    // Final fallback only if Python is unavailable
    const mock = mockScenarioResult('mock-scenario');
    mock.speciesKey = adjustments?.speciesKey ?? mock.speciesKey;
    success(res, mock, 'Prediction complete (static mock fallback)');
    return;
  }

  const result = await runScenarioPrediction(current, adjustments, durationHours ?? 24);
  success(res, result, 'Prediction complete');
}));

export default router;
