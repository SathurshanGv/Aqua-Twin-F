import Redis from 'ioredis';
import { env } from './env';
import { logger } from '../utils/logger';

let redis: Redis | null = null;

function resolveRedisUrl(): string {
  if (env.REDIS_URL) return env.REDIS_URL;

  // Derive ioredis-compatible rediss:// URL from Upstash REST credentials
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    const host = env.UPSTASH_REDIS_REST_URL
      .replace('https://', '')
      .replace('http://', '');
    return `rediss://default:${env.UPSTASH_REDIS_REST_TOKEN}@${host}:6379`;
  }

  throw new Error('No Redis config found: set REDIS_URL or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN');
}

export function getRedisClient(): Redis {
  if (!redis) {
    const redisUrl = resolveRedisUrl();
    redis = new Redis(redisUrl, {
      retryStrategy: () => null, // don't retry — log once and move on
      lazyConnect: false,
      tls: redisUrl.startsWith('rediss://') ? {} : undefined,
    });

    redis.on('connect', () => logger.info('Redis connected'));
    redis.on('error', (err: Error) => logger.warn(`Redis error: ${err.message}`));
  }
  return redis;
}

export async function closeRedis(): Promise<void> {
  if (redis) {
    await redis.quit();
    redis = null;
  }
}
