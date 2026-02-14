// src/services/redis/redis.service.ts
import Redis from 'ioredis';
import { redisConfig } from '@config/redis.config';
import { logger } from '@utils/logger';

export class RedisService {
  private static instance: RedisService;
  private client: Redis;
  private isConnected = false;

  private constructor() {
    this.client = new Redis(redisConfig);

    this.client.on('connect', () => {
      this.isConnected = true;
      logger.info('✅ Redis connected');
    });

    this.client.on('error', (error) => {
      logger.error('Redis error:', error);
    });

    this.client.on('close', () => {
      this.isConnected = false;
      logger.warn('Redis connection closed');
    });
  }

  static getInstance(): RedisService {
    if (!RedisService.instance) {
      RedisService.instance = new RedisService();
    }
    return RedisService.instance;
  }

  async connect(): Promise<void> {
    if (!this.isConnected) {
      await this.client.connect();
    }
  }

  async disconnect(): Promise<void> {
    if (this.isConnected) {
      await this.client.quit();
    }
  }

  // عملیات اصلی کش
  async get<T>(key: string): Promise<T | null> {
    try {
      const data = await this.client.get(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      logger.error(`Redis get error for key ${key}:`, error);
      return null;
    }
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      if (ttl) {
        await this.client.setex(key, ttl, serialized);
      } else {
        await this.client.set(key, serialized);
      }
    } catch (error) {
      logger.error(`Redis set error for key ${key}:`, error);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (error) {
      logger.error(`Redis del error for key ${key}:`, error);
    }
  }

  async delPattern(pattern: string): Promise<void> {
    try {
      const keys = await this.client.keys(pattern);
      if (keys.length > 0) {
        await this.client.del(...keys);
      }
    } catch (error) {
      logger.error(`Redis delPattern error for pattern ${pattern}:`, error);
    }
  }

  // کش مخصوص قطعات
  async cachePart(partId: string, part: any): Promise<void> {
    await this.set(`part:${partId}`, part, 3600); // 1 ساعت
  }

  async getCachedPart(partId: string): Promise<any | null> {
    return await this.get(`part:${partId}`);
  }

  async invalidatePartCache(partId: string): Promise<void> {
    await this.del(`part:${partId}`);
    await this.delPattern('parts:search:*');
  }

  // کش برای جستجوها
  async cacheSearchResults(query: string, filters: any, results: any): Promise<void> {
    const key = `parts:search:${this.generateSearchKey(query, filters)}`;
    await this.set(key, results, 300); // 5 دقیقه
  }

  async getCachedSearchResults(query: string, filters: any): Promise<any | null> {
    const key = `parts:search:${this.generateSearchKey(query, filters)}`;
    return await this.get(key);
  }

  private generateSearchKey(query: string, filters: any): string {
    return `${query}:${JSON.stringify(filters)}`;
  }

  // قفل توزیع‌شده (برای عملیات همگام‌سازی)
  async acquireLock(lockKey: string, ttl: number = 30): Promise<boolean> {
    const result = await this.client.setnx(`lock:${lockKey}`, Date.now().toString());
    if (result === 1) {
      await this.client.expire(`lock:${lockKey}`, ttl);
      return true;
    }
    return false;
  }

  async releaseLock(lockKey: string): Promise<void> {
    await this.del(`lock:${lockKey}`);
  }

  // شمارنده و آمار
  async incrementCounter(key: string): Promise<number> {
    return await this.client.incr(key);
  }

  async getCounter(key: string): Promise<number> {
    const val = await this.client.get(key);
    return val ? parseInt(val) : 0;
  }
    // عملیات شمارنده - کاهش (اضافه کردن این متد)
  async decrementCounter(key: string): Promise<number> {
    try {
      return await this.client.decr(key);
    } catch (error) {
      logger.error(`Redis decrementCounter error for key ${key}:`, error);
      return 0;
    }
  }
}