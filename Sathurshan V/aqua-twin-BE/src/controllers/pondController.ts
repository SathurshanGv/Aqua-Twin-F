import { Response } from 'express';
import { getPondState, getAllPondStates, updatePondState, getPondHistory } from '../services/pondService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';
import { isMockMode, mockPondState } from '../utils/mockMode';

export const getPond = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { farmId, pondId } = req.params;
  if (isMockMode()) {
    success(res, mockPondState(pondId, farmId));
    return;
  }
  const state = await getPondState(farmId, pondId);
  if (!state) {
    error(res, 'Pond not found', 404);
    return;
  }
  success(res, state);
});

export const getAllPonds = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (isMockMode()) {
    success(res, [mockPondState('aquavolt-pond-1', req.params.farmId)]);
    return;
  }
  const { farmId } = req.params;
  const states = await getAllPondStates(farmId);
  success(res, states);
});

export const updatePond = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { farmId, pondId } = req.params;
  const state = {
    pondId,
    farmId,
    timestamp: new Date(),
    ...req.body,
  };
  await updatePondState(state);
  success(res, state, 'Pond state updated');
});

export const getPondHistoryCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { farmId, pondId } = req.params;
  if (isMockMode()) {
    // Return a few mock readings so the mobile app's trend charts render
    const now = Date.now();
    const history = Array.from({ length: 5 }, (_, i) => ({
      ...mockPondState(pondId, farmId),
      timestamp: new Date(now - i * 60000),
    }));
    success(res, history);
    return;
  }
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;
  const history = await getPondHistory(farmId, pondId, limit);
  success(res, history);
});
