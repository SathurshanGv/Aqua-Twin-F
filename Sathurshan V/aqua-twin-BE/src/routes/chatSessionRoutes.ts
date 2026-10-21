import { Router } from 'express';
import * as ctrl from '../controllers/chatSessionController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

// Public variant for dev/testing (no auth) — must be before :sessionId routes
router.get('/chat-sessions/public', ctrl.listSessions);
router.post('/chat-sessions/public', ctrl.createSession);
router.get('/chat-sessions/public/:sessionId', ctrl.getSession);
router.post('/chat-sessions/public/:sessionId/messages', ctrl.addMessage);
router.delete('/chat-sessions/public/:sessionId', ctrl.deleteSession);

// Authenticated routes
router.get('/chat-sessions', authMiddleware, ctrl.listSessions);
router.post('/chat-sessions', authMiddleware, ctrl.createSession);
router.get('/chat-sessions/:sessionId', authMiddleware, ctrl.getSession);
router.post('/chat-sessions/:sessionId/messages', authMiddleware, ctrl.addMessage);
router.patch('/chat-sessions/:sessionId', authMiddleware, ctrl.updateSession);
router.delete('/chat-sessions/:sessionId', authMiddleware, ctrl.deleteSession);

export default router;
