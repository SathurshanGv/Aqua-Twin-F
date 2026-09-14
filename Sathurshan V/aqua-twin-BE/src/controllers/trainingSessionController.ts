import { Response } from 'express';
import {
  createTrainingSession,
  getTrainingSession,
  getUserTrainingSessions,
  updateTrainingSession,
  deleteTrainingSession,
  getTrainingStats,
} from '../services/trainingSessionService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';
import { RiskLevel } from '../types';
import { isMockMode, mockTrainingSessions, mockTrainingStats } from '../utils/mockMode';

const DEV_USER_ID = 'aquavolt-dev';

export const createTrainingSessionCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    error(res, 'Unauthorized', 401);
    return;
  }
  const { scenarioId, title, score, durationMinutes, speciesKey, riskLevel, source } = req.body;
  if (!scenarioId || score === undefined || durationMinutes === undefined) {
    error(res, 'scenarioId, score, and durationMinutes are required', 400);
    return;
  }
  const sessionId = await createTrainingSession({
    userId,
    scenarioId,
    title,
    score,
    durationMinutes,
    speciesKey,
    riskLevel: riskLevel as RiskLevel | undefined,
    source,
  });
  success(res, { sessionId }, 'Training session created', 201);
});

export const getTrainingSessionCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { sessionId } = req.params;
  const session = await getTrainingSession(sessionId);
  if (!session) {
    error(res, 'Training session not found', 404);
    return;
  }
  success(res, session);
});

export const getUserTrainingSessionsCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    error(res, 'Unauthorized', 401);
    return;
  }
  const limit = parseInt(req.query.limit as string, 10) || 50;
  const sessions = await getUserTrainingSessions(userId, limit);
  success(res, sessions);
});

export const getTrainingStatsCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    error(res, 'Unauthorized', 401);
    return;
  }
  const stats = await getTrainingStats(userId);
  success(res, stats);
});

// ── Public dev variants (no auth) — used by the Aquavolt frontend during integration ──

export const getTrainingSessionsPublicCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = (req.query.userId as string) || DEV_USER_ID;
  const limit = parseInt(req.query.limit as string, 10) || 50;
  if (isMockMode()) {
    success(res, mockTrainingSessions());
    return;
  }
  const sessions = await getUserTrainingSessions(userId, limit);
  success(res, sessions);
});

export const getTrainingStatsPublicCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = (req.query.userId as string) || DEV_USER_ID;
  if (isMockMode()) {
    success(res, mockTrainingStats());
    return;
  }
  const stats = await getTrainingStats(userId);
  success(res, stats);
});

export const updateTrainingSessionCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { sessionId } = req.params;
  const updates = req.body;
  const updated = await updateTrainingSession(sessionId, updates);
  if (!updated) {
    error(res, 'Training session not found', 404);
    return;
  }
  success(res, updated, 'Training session updated');
});

export const deleteTrainingSessionCtrl = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { sessionId } = req.params;
  const deleted = await deleteTrainingSession(sessionId);
  if (!deleted) {
    error(res, 'Training session not found', 404);
    return;
  }
  success(res, { deleted: true }, 'Training session deleted');
});
