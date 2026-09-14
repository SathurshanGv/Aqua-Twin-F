import { Router } from 'express';
import { getReadiness, calculateReadiness, getReadinessHistoryCtrl } from '../controllers/readinessController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

router.get('/farms/:farmId/readiness', authMiddleware, getReadiness);
router.post('/farms/:farmId/readiness/calculate', authMiddleware, calculateReadiness);
router.get('/farms/:farmId/readiness/history', authMiddleware, getReadinessHistoryCtrl);

// Public dev variants — no auth. Used by the Aquavolt frontend during integration.
router.get('/farms/:farmId/readiness/public', getReadiness);
router.post('/farms/:farmId/readiness/calculate/public', calculateReadiness);
router.get('/farms/:farmId/readiness/history/public', getReadinessHistoryCtrl);

export default router;
