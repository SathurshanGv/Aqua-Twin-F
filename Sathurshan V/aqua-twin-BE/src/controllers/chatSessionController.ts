import { Response } from 'express';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';
import * as chatService from '../services/chatSessionService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

// In mock mode / dev, use a fixed user ID so sessions still work without auth
const DEV_USER_ID = 'aquavolt-dev';

function getUserId(req: AuthenticatedRequest): string {
  return req.user?.userId ?? DEV_USER_ID;
}

export const listSessions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = getUserId(req);
  const sessions = await chatService.getSessions(userId);
  success(res, sessions);
});

export const createSession = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = getUserId(req);
  const { title, speciesKey, firstMessage } = req.body;
  if (!title) {
    error(res, 'title is required', 400);
    return;
  }
  const session = await chatService.createSession(userId, title, speciesKey, firstMessage);
  success(res, session, 'Session created', 201);
});

export const getSession = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = getUserId(req);
  const { sessionId } = req.params;
  const session = await chatService.getSession(sessionId, userId);
  if (!session) {
    error(res, 'Session not found', 404);
    return;
  }
  success(res, session);
});

export const addMessage = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { sessionId } = req.params;
  const { message } = req.body;
  if (!message || !message.role || !message.content) {
    error(res, 'message with role and content is required', 400);
    return;
  }
  const session = await chatService.addMessage(sessionId, {
    ...message,
    timestamp: new Date(message.timestamp || Date.now()),
  });
  if (!session) {
    error(res, 'Session not found', 404);
    return;
  }
  success(res, session);
});

export const updateSession = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { sessionId } = req.params;
  const { title, speciesKey } = req.body;
  const session = await chatService.updateSession(sessionId, { title, speciesKey });
  if (!session) {
    error(res, 'Session not found', 404);
    return;
  }
  success(res, session);
});

export const deleteSession = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { sessionId } = req.params;
  const deleted = await chatService.deleteSession(sessionId);
  if (!deleted) {
    error(res, 'Session not found', 404);
    return;
  }
  success(res, { deleted: true });
});
