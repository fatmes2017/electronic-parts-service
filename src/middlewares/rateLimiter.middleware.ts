// src/middlewares/rateLimiter.middleware.ts
import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { RedisService } from '@services/redis/redis.service';
import { appConfig } from '@config/app.config';

export const createRateLimiter = () => {
  const redis = RedisService.getInstance();

  return rateLimit({
    store: new RedisStore({
      client: (redis as any).client,
      prefix: 'rl:',
    }),
    windowMs: appConfig.rateLimit.windowMs,
    max: appConfig.rateLimit.max,
    message: {
      error: 'Too many requests',
      message: appConfig.rateLimit.message,
    },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
      return req.user?.userId || req.ip;
    },
  });
};