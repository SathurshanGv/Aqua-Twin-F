import { Router } from 'express';
import { getPond, getAllPonds, updatePond, getPondHistoryCtrl } from '../controllers/pondController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

// Public dev variants — registered BEFORE authed :pondId routes to avoid shadowing.
// Used by the aqua-twin-FE mobile app during integration (auth bypassed).
router.get('/farms/:farmId/ponds/public', getAllPonds);
router.get('/farms/:farmId/ponds/:pondId/public', getPond);
router.get('/farms/:farmId/ponds/:pondId/history/public', getPondHistoryCtrl);

router.get('/farms/:farmId/ponds', authMiddleware, getAllPonds);
router.get('/farms/:farmId/ponds/:pondId', authMiddleware, getPond);
router.post('/farms/:farmId/ponds/:pondId', authMiddleware, updatePond);
router.get('/farms/:farmId/ponds/:pondId/history', authMiddleware, getPondHistoryCtrl);

export default router;
