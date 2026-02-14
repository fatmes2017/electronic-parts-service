// src/config/app.config.ts
export interface IAppConfig {
  nodeEnv: string;
  port: number;
  apiPrefix: string;
  apiVersion: string;
  corsOrigins: string[];
  rateLimit: {
    windowMs: number;
    max: number;
    message: string;
  };
  cache: {
    ttl: number;
    checkPeriod: number;
  };
}

export const appConfig: IAppConfig = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000'),
  apiPrefix: '/api/v1',
  apiVersion: '1.0.0',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000').split(','),
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 دقیقه
    max: 100, // حداکثر 100 درخواست
    message: 'تعداد درخواست‌های زیاد، لطفاً بعداً تلاش کنید'
  },
  cache: {
    ttl: 60 * 60 * 1000, // 1 ساعت
    checkPeriod: 10 * 60 * 1000 // 10 دقیقه
  }
};