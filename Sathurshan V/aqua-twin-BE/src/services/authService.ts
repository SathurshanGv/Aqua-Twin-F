import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { UserModel } from '../models/User';
import { User } from '../types';
import { logger } from '../utils/logger';
import { getRedisClient } from '../config/redis';
import { enqueueNotification } from './queueService';

const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(user: { _id: string; email: string }): string {
  return jwt.sign(
    { userId: user._id, email: user.email },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as `${number}${'s'|'m'|'h'|'d'|'w'|'y'}` }
  );
}

export function verifyToken(token: string): { userId: string; email: string } {
  return jwt.verify(token, env.JWT_SECRET) as { userId: string; email: string };
}

export async function createUser(
  email: string,
  password: string,
  displayName?: string,
  phone?: string
): Promise<{ user: User; token: string }> {
  const existing = await UserModel.findOne({ email });
  if (existing) {
    throw new Error('User already exists');
  }

  const passwordHash = await hashPassword(password);
  const userDoc = await UserModel.create({
    email,
    passwordHash,
    displayName,
    phone,
    role: 'farmer',
  });

  logger.info(`New user registered: ${email}`);

  const user: User = {
    uid: userDoc._id.toString(),
    email: userDoc.email,
    displayName: userDoc.displayName,
    role: userDoc.role,
    farmId: userDoc.farmId,
    phone: userDoc.phone,
    profileImageUrl: userDoc.profileImageUrl,
    notificationPrefs: userDoc.notificationPrefs,
    createdAt: userDoc.createdAt,
  };

  // Enqueue welcome email
  try {
    await enqueueNotification({
      type: 'welcome',
      userId: userDoc._id.toString(),
      email: userDoc.email,
      phone: userDoc.phone,
      data: { displayName: userDoc.displayName },
    });
  } catch (err) {
    logger.warn('Failed to enqueue welcome email', err);
  }

  const token = generateToken({ _id: userDoc._id.toString(), email: userDoc.email });
  return { user, token };
}

export async function loginUser(
  email: string,
  password: string
): Promise<{ user: User; token: string }> {
  const userDoc = await UserModel.findOne({ email });
  if (!userDoc) {
    throw new Error('Invalid email or password');
  }

  const valid = await comparePassword(password, userDoc.passwordHash!);
  if (!valid) {
    throw new Error('Invalid email or password');
  }

  const user: User = {
    uid: userDoc._id.toString(),
    email: userDoc.email,
    displayName: userDoc.displayName,
    role: userDoc.role,
    farmId: userDoc.farmId,
    phone: userDoc.phone,
    profileImageUrl: userDoc.profileImageUrl,
    notificationPrefs: userDoc.notificationPrefs,
    createdAt: userDoc.createdAt,
  };

  const token = generateToken({ _id: userDoc._id.toString(), email: userDoc.email });
  return { user, token };
}

export async function getUserById(userId: string): Promise<User | null> {
  const cacheKey = `user:${userId}`;
  try {
    const redis = getRedisClient();
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as User;
    }
  } catch {
    // Redis unavailable — fallback to DB
  }

  const userDoc = await UserModel.findById(userId).lean();
  if (!userDoc) return null;

  const user: User = {
    uid: userDoc._id.toString(),
    email: userDoc.email,
    displayName: userDoc.displayName,
    role: userDoc.role,
    farmId: userDoc.farmId,
    phone: userDoc.phone,
    profileImageUrl: userDoc.profileImageUrl,
    notificationPrefs: userDoc.notificationPrefs,
    createdAt: userDoc.createdAt,
  };

  try {
    const redis = getRedisClient();
    const ttl = 60 * 60 * 24; // 24h
    await redis.setex(cacheKey, ttl, JSON.stringify(user));
  } catch {
    // ignore cache errors
  }

  return user;
}
