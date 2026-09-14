import { Router } from 'express';
import { login, verifyAuth, registerUser, updateProfile } from '../controllers/authController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

router.post('/login', login);
router.post('/register', registerUser);
router.post('/verify', authMiddleware, verifyAuth);
router.patch('/profile', authMiddleware, updateProfile);

export default router;
