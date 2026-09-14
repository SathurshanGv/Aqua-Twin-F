import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware';
import {
  createTrainingSessionCtrl,
  getTrainingSessionCtrl,
  getUserTrainingSessionsCtrl,
  getTrainingStatsCtrl,
  updateTrainingSessionCtrl,
  deleteTrainingSessionCtrl,
  getTrainingSessionsPublicCtrl,
  getTrainingStatsPublicCtrl,
} from '../controllers/trainingSessionController';

const router = Router();

// Public dev variants — registered BEFORE the parameterized authed routes so
// /training-sessions/public isn't captured by /training-sessions/:sessionId.
router.get('/training-sessions/public', getTrainingSessionsPublicCtrl);
router.get('/training-sessions/public/stats', getTrainingStatsPublicCtrl);

router.post('/training-sessions', authMiddleware, createTrainingSessionCtrl);
router.get('/training-sessions', authMiddleware, getUserTrainingSessionsCtrl);
router.get('/training-sessions/stats', authMiddleware, getTrainingStatsCtrl);
router.get('/training-sessions/:sessionId', authMiddleware, getTrainingSessionCtrl);
router.patch('/training-sessions/:sessionId', authMiddleware, updateTrainingSessionCtrl);
router.delete('/training-sessions/:sessionId', authMiddleware, deleteTrainingSessionCtrl);

export default router;
