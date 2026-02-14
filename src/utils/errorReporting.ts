// src/utils/errorReporting.ts
import * as Sentry from '@sentry/node';
import { logger } from './logger';

export const initializeErrorReporting = () => {
  if (process.env.SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV,
      tracesSampleRate: 0.2,
    });
    
    logger.info('✅ Sentry initialized');
  }
};

export const reportError = (error: Error, context?: any) => {
  logger.error('Error reported:', { error, context });

  if (process.env.SENTRY_DSN) {
    Sentry.withScope((scope) => {
      if (context) {
        scope.setExtras(context);
      }
      Sentry.captureException(error);
    });
  }

  // ارسال به سرویس‌های دیگر مثل Rollbar, Bugsnag و ...
};