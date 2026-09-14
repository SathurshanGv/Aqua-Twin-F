import { Request, Response, NextFunction } from 'express';
import { getRedisClient } from '../config/redis';
import { logger } from '../utils/logger';

export function cacheMiddleware(ttlSeconds = 60) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const key = `cache:${req.method}:${req.originalUrl}`;

    try {
      const redis = getRedisClient();
      const cached = await redis.get(key);
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        res.json(JSON.parse(cached));
        return;
      }

      const originalJson = res.json.bind(res);
      res.json = (body: unknown) => {
        redis.setex(key, ttlSeconds, JSON.stringify(body)).catch((err: Error) =>
          logger.error('Redis cache set error', err)
        );
        return originalJson(body);
      };

      next();
    } catch {
      // Redis unavailable — skip cache
      next();
    }
  };
}
