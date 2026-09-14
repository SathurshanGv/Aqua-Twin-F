import { Router } from 'express';
import { Request, Response } from 'express';
import { createScenarioCtrl, getScenarioCtrl, runScenarioCtrl, getScenarioHistoryCtrl } from '../controllers/scenarioController';
import { authMiddleware } from '../middleware/authMiddleware';
import { runScenarioPrediction } from '../services/scenarioService';
import { asyncHandler } from '../utils/helpers';
import { success } from '../utils/ApiResponse';
import { PondState, ScenarioAdjustment } from '../types';
import { isMockMode, mockScenarioResult } from '../utils/mockMode';

const router = Router();

router.post('/scenarios', authMiddleware, createScenarioCtrl);
router.get('/scenarios/:scenarioId', authMiddleware, getScenarioCtrl);
router.post('/scenarios/run', authMiddleware, runScenarioCtrl);
router.get('/farms/:farmId/scenarios', authMiddleware, getScenarioHistoryCtrl);

// Public ML predict endpoint — called directly by mobile app with current state
router.post('/scenario/predict', asyncHandler(async (req: Request, res: Response) => {
  const { current, adjustments, durationHours } = req.body as {
    current: PondState;
    adjustments: ScenarioAdjustment;
    durationHours: number;
  };

  if (isMockMode()) {
    const mock = mockScenarioResult('mock-scenario');
    // Reflect requested species key if provided
    mock.speciesKey = adjustments?.speciesKey ?? mock.speciesKey;
    success(res, mock, 'Prediction complete (mock)');
    return;
  }

  const result = await runScenarioPrediction(current, adjustments, durationHours ?? 24);
  success(res, result, 'Prediction complete');
}));

export default router;
