import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { getPresignedUploadUrl, getPublicUrl, buildS3Key } from '../services/storageService';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';

export const presignUpload = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    error(res, 'Unauthorized', 401);
    return;
  }

  const { type, fileName, contentType } = req.body as { type: 'profile' | 'pond' | 'document'; fileName: string; contentType: string };

  if (!type || !fileName || !contentType) {
    error(res, 'type, fileName and contentType are required', 400);
    return;
  }

  const key = buildS3Key(type, userId, fileName);
  const uploadUrl = await getPresignedUploadUrl(key, contentType, 300);
  const publicUrl = getPublicUrl(key);

  success(res, { uploadUrl, key, publicUrl }, 'Presigned URL generated');
});
