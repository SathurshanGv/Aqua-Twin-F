import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware';
import { presignUpload } from '../controllers/storageController';

const router = Router();

router.post('/upload/presign', authMiddleware, presignUpload);

export default router;
