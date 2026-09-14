import { Request, Response } from 'express';
import { getAdvisorResponse, getAdvisorResponseWithState } from '../services/geminiService';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';
import { PondState } from '../types';
import { isMockMode, mockAdvisorResponse } from '../utils/mockMode';

export const getAdvice = asyncHandler(async (req: Request, res: Response) => {
  const { farmId, pondId, query } = req.body;

  if (!farmId || !pondId || !query) {
    error(res, 'farmId, pondId, and query are required', 400);
    return;
  }

  const response = await getAdvisorResponse(farmId, pondId, query);
  success(res, response);
});

export const getAdviceWithState = asyncHandler(async (req: Request, res: Response) => {
  const { pondState, query } = req.body;

  if (!pondState || !query) {
    error(res, 'pondState and query are required', 400);
    return;
  }

  if (isMockMode()) {
    success(res, mockAdvisorResponse());
    return;
  }

  const state: PondState = {
    ...pondState,
    timestamp: new Date(pondState.timestamp || Date.now()),
  };

  const response = await getAdvisorResponseWithState(state, query);
  success(res, response);
});
