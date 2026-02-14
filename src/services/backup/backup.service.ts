// src/services/backup/backup.service.ts
import { exec } from 'child_process';
import { promisify } from 'util';
import { createWriteStream, createReadStream } from 'fs';
import { pipeline } from 'stream';
import { createGzip } from 'zlib';
import { PrismaService } from '@services/prisma/prisma.service';
import { ElasticsearchService } from '@services/elasticsearch/elasticsearch.service';
import { RedisService } from '@services/redis/redis.service';
import { logger } from '@utils/logger';
import { S3 } from 'aws-sdk';
import path from 'path';
import fs from 'fs/promises';

const execAsync = promisify(exec);
const streamPipeline = promisify(pipeline);

export class BackupService {
  private static instance: BackupService;
  private prisma: PrismaService;
  private elasticsearch: ElasticsearchService;
  private redis: RedisService;
  private s3: S3;

  private constructor() {
    this.prisma = PrismaService.getInstance();
    this.elasticsearch = ElasticsearchService.getInstance();
    this.redis = RedisService.getInstance();
    
    this.s3 = new S3({
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      region: process.env.AWS_REGION || 'me-south-1',
    });
  }

  static getInstance(): BackupService {
    if (!BackupService.instance) {
      BackupService.instance = new BackupService();
    }
    return BackupService.instance;
  }

  // پشتیبان‌گیری کامل
  async createFullBackup(): Promise<string> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupId = `backup-${timestamp}`;
    const backupDir = path.join(process.cwd(), 'backups', backupId);

    try {
      await fs.mkdir(backupDir, { recursive: true });

      logger.info(`Starting full backup: ${backupId}`);

      // پشتیبان PostgreSQL
      await this.backupPostgreSQL(backupDir);

      // پشتیبان Elasticsearch
      await this.backupElasticsearch(backupDir);

      // پشتیبان Redis
      await this.backupRedis(backupDir);

      // فشرده‌سازی
      const backupFile = await this.compressBackup(backupDir, backupId);

      // آپلود به S3
      await this.uploadToS3(backupFile, backupId);

      // پاکسازی فایل‌های موقت
      await fs.rm(backupDir, { recursive: true, force: true });
      await fs.unlink(backupFile);

      // ثبت در دیتابیس
      await this.prisma.client.backup.create({
        data: {
          id: backupId,
          type: 'FULL',
          status: 'COMPLETED',
          size: await this.getFileSize(backupFile),
          location: `s3://${process.env.S3_BUCKET}/backups/${backupId}.tar.gz`,
          createdAt: new Date(),
        },
      });

      logger.info(`Full backup completed: ${backupId}`);
      return backupId;
    } catch (error) {
      logger.error('Backup failed:', error);
      
      await this.prisma.client.backup.create({
        data: {
          id: backupId,
          type: 'FULL',
          status: 'FAILED',
          error: (error as Error).message,
          createdAt: new Date(),
        },
      });

      throw error;
    }
  }

  // پشتیبان PostgreSQL
  private async backupPostgreSQL(backupDir: string): Promise<void> {
    const backupFile = path.join(backupDir, 'postgres.sql');
    
    await execAsync(
      `PGPASSWORD=${process.env.DB_PASSWORD} pg_dump ` +
      `-h ${process.env.DB_HOST} -U ${process.env.DB_USER} ` +
      `-d ${process.env.DB_NAME} -f ${backupFile}`
    );

    logger.info('PostgreSQL backup completed');
  }

  // پشتیبان Elasticsearch
  private async backupElasticsearch(backupDir: string): Promise<void> {
    const backupFile = path.join(backupDir, 'elasticsearch.json');
    const indices = ['electronic_parts', 'categories', 'suppliers'];
    
    const backup: any = {};
    
    for (const index of indices) {
      const result = await this.elasticsearch.client.search({
        index,
        size: 10000,
        query: { match_all: {} },
      });
      
      backup[index] = result.hits.hits.map((hit: any) => ({
        _id: hit._id,
        _source: hit._source,
      }));
    }

    await fs.writeFile(backupFile, JSON.stringify(backup, null, 2));
    logger.info('Elasticsearch backup completed');
  }

  // پشتیبان Redis
  private async backupRedis(backupDir: string): Promise<void> {
    const backupFile = path.join(backupDir, 'redis.rdb');
    
    // گرفتن snapshot از Redis
    await (this.redis as any).client.save();
    
    // کپی فایل RDB
    await execAsync(`cp /var/lib/redis/dump.rdb ${backupFile}`);
    
    logger.info('Redis backup completed');
  }

  // فشرده‌سازی پشتیبان
  private async compressBackup(backupDir: string, backupId: string): Promise<string> {
    const outputFile = path.join(process.cwd(), 'backups', `${backupId}.tar.gz`);
    
    await execAsync(
      `tar -czf ${outputFile} -C ${path.dirname(backupDir)} ${path.basename(backupDir)}`
    );

    logger.info(`Backup compressed: ${outputFile}`);
    return outputFile;
  }

  // آپلود به S3
  private async uploadToS3(filePath: string, backupId: string): Promise<void> {
    const fileContent = await fs.readFile(filePath);
    
    const params = {
      Bucket: process.env.S3_BUCKET!,
      Key: `backups/${backupId}.tar.gz`,
      Body: fileContent,
    };

    await this.s3.upload(params).promise();
    logger.info(`Backup uploaded to S3: ${backupId}.tar.gz`);
  }

  // بازیابی از پشتیبان
  async restore(backupId: string): Promise<void> {
    try {
      logger.info(`Starting restore from backup: ${backupId}`);

      // دانلود از S3
      const backupFile = await this.downloadFromS3(backupId);

      // استخراج فایل‌ها
      const restoreDir = await this.extractBackup(backupFile);

      // بازیابی PostgreSQL
      await this.restorePostgreSQL(restoreDir);

      // بازیابی Elasticsearch
      await this.restoreElasticsearch(restoreDir);

      // بازیابی Redis
      await this.restoreRedis(restoreDir);

      // پاکسازی
      await fs.rm(restoreDir, { recursive: true, force: true });
      await fs.unlink(backupFile);

      logger.info(`Restore completed from backup: ${backupId}`);
    } catch (error) {
      logger.error('Restore failed:', error);
      throw error;
    }
  }

  private async downloadFromS3(backupId: string): Promise<string> {
    const params = {
      Bucket: process.env.S3_BUCKET!,
      Key: `backups/${backupId}.tar.gz`,
    };

    const data = await this.s3.getObject(params).promise();
    const localFile = path.join(process.cwd(), 'backups', `${backupId}.tar.gz`);
    
    await fs.writeFile(localFile, data.Body as Buffer);
    return localFile;
  }

  private async extractBackup(backupFile: string): Promise<string> {
    const extractDir = path.join(process.cwd(), 'backups', 'restore');
    await fs.mkdir(extractDir, { recursive: true });
    
    await execAsync(`tar -xzf ${backupFile} -C ${extractDir}`);
    
    return extractDir;
  }

  private async restorePostgreSQL(restoreDir: string): Promise<void> {
    const backupFile = path.join(restoreDir, 'postgres.sql');
    
    await execAsync(
      `PGPASSWORD=${process.env.DB_PASSWORD} psql ` +
      `-h ${process.env.DB_HOST} -U ${process.env.DB_USER} ` +
      `-d ${process.env.DB_NAME} -f ${backupFile}`
    );

    logger.info('PostgreSQL restore completed');
  }

  private async restoreElasticsearch(restoreDir: string): Promise<void> {
    const backupFile = path.join(restoreDir, 'elasticsearch.json');
    const backup = JSON.parse(await fs.readFile(backupFile, 'utf-8'));

    for (const [index, docs] of Object.entries(backup)) {
      const operations = (docs as any[]).flatMap((doc) => [
        { index: { _index: index, _id: doc._id } },
        doc._source,
      ]);

      if (operations.length > 0) {
        await this.elasticsearch.client.bulk({ operations });
      }
    }

    logger.info('Elasticsearch restore completed');
  }

  private async restoreRedis(restoreDir: string): Promise<void> {
    const backupFile = path.join(restoreDir, 'redis.rdb');
    
    // توقف Redis
    await execAsync('systemctl stop redis');
    
    // کپی فایل پشتیبان
    await execAsync(`cp ${backupFile} /var/lib/redis/dump.rdb`);
    
    // شروع مجدد Redis
    await execAsync('systemctl start redis');

    logger.info('Redis restore completed');
  }

  private async getFileSize(filePath: string): Promise<number> {
    const stats = await fs.stat(filePath);
    return stats.size;
  }

  // برنامه‌ریزی پشتیبان‌گیری خودکار
  async scheduleBackups(): Promise<void> {
    const schedule = process.env.BACKUP_SCHEDULE || '0 2 * * *'; // هر روز ساعت 2 صبح
    
    // اینجا می‌توانید از کتابخانه‌ای مثل node-cron استفاده کنید
    // cron.schedule(schedule, () => {
    //   this.createFullBackup();
    // });

    logger.info(`Backups scheduled with cron: ${schedule}`);
  }
}