import { Response } from 'express';
import { createUser, loginUser, getUserById } from '../services/authService';
import { UserModel } from '../models/User';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { success, error } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/helpers';

export const login = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    error(res, 'Email and password are required', 400);
    return;
  }
  const { user, token } = await loginUser(email, password);
  success(res, { user, token }, 'Login successful');
});

export const registerUser = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { email, password, displayName, phone } = req.body;
  if (!email || !password) {
    error(res, 'Email and password are required', 400);
    return;
  }
  const { user, token } = await createUser(email, password, displayName, phone);
  success(res, { user, token }, 'User registered', 201);
});

export const verifyAuth = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const decoded = req.user;
  if (!decoded) {
    error(res, 'Unauthorized', 401);
    return;
  }
  const user = await getUserById(decoded.userId);
  if (!user) {
    error(res, 'User not found', 404);
    return;
  }
  success(res, { user }, 'User authenticated');
});

export const updateProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    error(res, 'Unauthorized', 401);
    return;
  }
  const { displayName, phone, profileImageUrl, notificationPrefs } = req.body;
  const updated = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { displayName, phone, profileImageUrl, notificationPrefs } },
    { new: true, lean: true }
  );
  if (!updated) {
    error(res, 'User not found', 404);
    return;
  }
  success(res, { user: updated }, 'Profile updated');
});
