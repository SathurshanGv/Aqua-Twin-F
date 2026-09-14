import mongoose from 'mongoose';
import { env } from './env';
import { logger } from '../utils/logger';

export async function connectDatabase(): Promise<void> {
  if (env.MOCK_MODE) {
    logger.info('MOCK_MODE=true — skipping MongoDB connection');
    return;
  }
  try {
    await mongoose.connect(env.MONGODB_URI);
    logger.info('MongoDB connected successfully');
  } catch (error) {
    logger.error('MongoDB connection failed', error);
    throw error;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (env.MOCK_MODE) return;
  await mongoose.disconnect();
  logger.info('MongoDB disconnected');
}
