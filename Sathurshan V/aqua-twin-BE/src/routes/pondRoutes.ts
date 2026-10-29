import { Router } from 'express';
import { getPond, getAllPonds, updatePond, getPondHistoryCtrl, getSensorHealthCtrl } from '../controllers/pondController';
import { getPondProfile, upsertPondProfile, recordTanTest } from '../controllers/pondProfileController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

// Public dev variants — registered BEFORE authed :pondId routes to avoid shadowing.
// Used by the aqua-twin-FE mobile app during integration (auth bypassed).
router.get('/farms/:farmId/ponds/public', getAllPonds);
router.get('/farms/:farmId/ponds/:pondId/public', getPond);
router.get('/farms/:farmId/ponds/:pondId/history/public', getPondHistoryCtrl);
router.get('/farms/:farmId/ponds/:pondId/sensor-health/public', getSensorHealthCtrl);

// Per-pond profile (thresholds now, speciesKey later) — dev-public like the rest.
router.get('/farms/:farmId/ponds/:pondId/profile/public', getPondProfile);
router.put('/farms/:farmId/ponds/:pondId/profile/public', upsertPondProfile);

// Periodic TAN test input — drives the derived toxic-NH3 estimate.
router.post('/farms/:farmId/ponds/:pondId/ammonia-test/public', recordTanTest);

router.get('/farms/:farmId/ponds', authMiddleware, getAllPonds);
router.get('/farms/:farmId/ponds/:pondId', authMiddleware, getPond);
router.post('/farms/:farmId/ponds/:pondId', authMiddleware, updatePond);
router.get('/farms/:farmId/ponds/:pondId/history', authMiddleware, getPondHistoryCtrl);

export default router;
