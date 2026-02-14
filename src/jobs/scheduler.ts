// src/jobs/scheduler.ts
import cron from 'node-cron';
import { BackupService } from '@services/backup/backup.service';
import { logger } from '@utils/logger';

export class JobScheduler {
  private backupService: BackupService;

  constructor() {
    this.backupService = BackupService.getInstance();
  }

  start() {
    // پشتیبان‌گیری روزانه ساعت 2 صبح
    cron.schedule('0 2 * * *', async () => {
      logger.info('Starting scheduled backup...');
      try {
        await this.backupService.createFullBackup();
        logger.info('Scheduled backup completed');
      } catch (error) {
        logger.error('Scheduled backup failed:', error);
      }
    });

    // پاکسازی کش هر 6 ساعت
    cron.schedule('0 */6 * * *', async () => {
      logger.info('Cleaning expired cache...');
      // پیاده‌سازی پاکسازی کش
    });

    // ارسال گزارش روزانه
    cron.schedule('0 8 * * *', async () => {
      logger.info('Sending daily report...');
      // پیاده‌سازی ارسال گزارش
    });

    logger.info('✅ Job scheduler started');
  }
}