import { Router } from 'express';
import { getAdvice, getAdviceWithState } from '../controllers/advisorController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

router.post('/advisor', authMiddleware, getAdvice);
router.post('/advisor/state', authMiddleware, getAdviceWithState);

// Public dev variant — no auth. Used by the Aquavolt frontend during integration.
// Safe because getAdviceWithState does not persist and only reads the supplied pondState.
router.post('/advisor/state/public', getAdviceWithState);

export default router;
