import { Response } from 'express';
import { createScenario, getScenario, runScenarioPrediction, getScenarioHistory } from '../services/scenarioService';
import { getPondState } from '../services/pondService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';
import { ScenarioAdjustment } from '../types';

export const createScenarioCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { farmId, pondId, adjustments, durationHours, notes } = req.body;
  const createdBy = req.user?.userId || 'anonymous';

  const scenarioId = await createScenario({
    farmId,
    pondId,
    adjustments,
    durationHours,
    notes,
    createdBy,
  });

  success(res, { scenarioId }, 'Scenario created', 201);
});

export const getScenarioCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { scenarioId } = req.params;
  const scenario = await getScenario(scenarioId);
  if (!scenario) {
    error(res, 'Scenario not found', 404);
    return;
  }
  success(res, scenario);
});

export const runScenarioCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { farmId, pondId, adjustments, durationHours } = req.body;

  const currentState = await getPondState(farmId, pondId);
  if (!currentState) {
    error(res, 'Pond not found', 404);
    return;
  }

  const userId = req.user?.userId;
  const result = await runScenarioPrediction(currentState, adjustments as ScenarioAdjustment, durationHours, userId);
  success(res, result, 'Scenario prediction completed');
});

export const getScenarioHistoryCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { farmId } = req.params;
  const history = await getScenarioHistory(farmId);
  success(res, history);
});
