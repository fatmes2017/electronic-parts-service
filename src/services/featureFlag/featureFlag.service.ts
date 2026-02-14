// src/services/featureFlag/featureFlag.service.ts
import { RedisService } from '@services/redis/redis.service';
import { logger } from '@utils/logger';

export interface IFeatureFlag {
  name: string;
  enabled: boolean;
  rules?: {
    percentage?: number;
    users?: string[];
    roles?: string[];
  };
}

export class FeatureFlagService {
  private static instance: FeatureFlagService;
  private redis: RedisService;
  private flags: Map<string, IFeatureFlag> = new Map();

  private constructor() {
    this.redis = RedisService.getInstance();
    this.loadFlags();
  }

  static getInstance(): FeatureFlagService {
    if (!FeatureFlagService.instance) {
      FeatureFlagService.instance = new FeatureFlagService();
    }
    return FeatureFlagService.instance;
  }

  private async loadFlags() {
    const flags = await this.redis.get('feature:flags');
    if (flags) {
      this.flags = new Map(Object.entries(flags));
    }
  }

  async isEnabled(flagName: string, context?: { userId?: string; role?: string }): Promise<boolean> {
    const flag = this.flags.get(flagName);
    
    if (!flag) {
      return false;
    }

    if (!flag.enabled) {
      return false;
    }

    if (flag.rules) {
      // بررسی بر اساس درصد
      if (flag.rules.percentage) {
        const hash = this.hashCode(context?.userId || 'anonymous');
        if (hash % 100 >= flag.rules.percentage) {
          return false;
        }
      }

      // بررسی بر اساس کاربران خاص
      if (flag.rules.users && context?.userId) {
        if (flag.rules.users.includes(context.userId)) {
          return true;
        }
      }

      // بررسی بر اساس نقش
      if (flag.rules.roles && context?.role) {
        if (flag.rules.roles.includes(context.role)) {
          return true;
        }
      }
    }

    return true;
  }

  async setFlag(flag: IFeatureFlag): Promise<void> {
    this.flags.set(flag.name, flag);
    await this.redis.set('feature:flags', Object.fromEntries(this.flags));
    logger.info(`Feature flag ${flag.name} set to ${flag.enabled}`);
  }

  private hashCode(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }
}