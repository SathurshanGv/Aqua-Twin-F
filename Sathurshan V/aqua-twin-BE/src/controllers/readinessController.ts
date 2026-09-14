import { Request, Response } from 'express';
import {
  calculateAndStoreReadiness,
  getLatestReadiness,
  getReadinessHistory,
} from '../services/readinessService';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';
import { isMockMode, mockReadiness } from '../utils/mockMode';

export const getReadiness = asyncHandler(async (req: Request, res: Response) => {
  const { farmId } = req.params;
  if (isMockMode()) {
    success(res, mockReadiness(farmId));
    return;
  }
  const readiness = await getLatestReadiness(farmId);
  if (!readiness) {
    error(res, 'No readiness data found', 404);
    return;
  }
  success(res, readiness);
});

export const calculateReadiness = asyncHandler(async (req: Request, res: Response) => {
  const { farmId } = req.params;
  if (isMockMode()) {
    success(res, mockReadiness(farmId), 'Readiness score (mock)');
    return;
  }
  const readiness = await calculateAndStoreReadiness(farmId);
  success(res, readiness, 'Readiness score calculated');
});

export const getReadinessHistoryCtrl = asyncHandler(async (req: Request, res: Response) => {
  const { farmId } = req.params;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 30;
  if (isMockMode()) {
    success(res, [mockReadiness(farmId)]);
    return;
  }
  const history = await getReadinessHistory(farmId, limit);
  success(res, history);
});
