// src/controllers/health.controller.ts
import { Request, Response } from 'express';
import { PrismaService } from '@services/prisma/prisma.service';
import { ElasticsearchService } from '@services/elasticsearch/elasticsearch.service';
import { KafkaService } from '@services/kafka/kafka.service';
import { RedisService } from '@services/redis/redis.service';
import { register } from '@utils/metrics';
import { logger } from '@utils/logger';

export class HealthController {
  private prisma: PrismaService;
  private elasticsearch: ElasticsearchService;
  private kafka: KafkaService;
  private redis: RedisService;

  constructor() {
    this.prisma = PrismaService.getInstance();
    this.elasticsearch = ElasticsearchService.getInstance();
    this.kafka = KafkaService.getInstance();
    this.redis = RedisService.getInstance();
  }

  // بررسی سلامت کلی
  async healthCheck(req: Request, res: Response) {
    const checks = await Promise.allSettled([
      this.checkDatabase(),
      this.checkElasticsearch(),
      this.checkKafka(),
      this.checkRedis(),
    ]);

    const status = checks.every((check) => check.status === 'fulfilled' && check.value)
      ? 'healthy'
      : 'degraded';

    const response = {
      status,
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      services: {
        database: checks[0].status === 'fulfilled' ? checks[0].value : false,
        elasticsearch: checks[1].status === 'fulfilled' ? checks[1].value : false,
        kafka: checks[2].status === 'fulfilled' ? checks[2].value : false,
        redis: checks[3].status === 'fulfilled' ? checks[3].value : false,
      },
    };

    const httpStatus = status === 'healthy' ? 200 : 503;
    res.status(httpStatus).json(response);
  }

  // بررسی آماده‌باش (برای Load Balancer)
  async readiness(req: Request, res: Response) {
    const isReady = await this.checkDatabase();
    
    if (isReady) {
      res.status(200).json({ status: 'ready' });
    } else {
      res.status(503).json({ status: 'not ready' });
    }
  }

  // بررسی زنده بودن (برای Kubernetes)
  async liveness(req: Request, res: Response) {
    res.status(200).json({ status: 'alive' });
  }

  // متریک‌های Prometheus
  async metrics(req: Request, res: Response) {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  }

  // اطلاعات سرویس
  async info(req: Request, res: Response) {
    res.json({
      name: 'Electronic Parts Service',
      version: process.env.npm_package_version || '1.0.0',
      description: 'مدیریت قطعات الکترونیکی با GraphQL, Elasticsearch, Kafka',
      environment: process.env.NODE_ENV,
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage(),
    });
  }

  private async checkDatabase(): Promise<boolean> {
    try {
      await this.prisma.client.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      logger.error('Database health check failed:', error);
      return false;
    }
  }

  private async checkElasticsearch(): Promise<boolean> {
    try {
      return await this.elasticsearch.ping();
    } catch (error) {
      logger.error('Elasticsearch health check failed:', error);
      return false;
    }
  }

  private async checkKafka(): Promise<boolean> {
    try {
      await this.kafka['producer'].connect();
      await this.kafka['producer'].disconnect();
      return true;
    } catch (error) {
      logger.error('Kafka health check failed:', error);
      return false;
    }
  }

  private async checkRedis(): Promise<boolean> {
    try {
      await this.redis.set('health-check', 'ok', 10);
      const value = await this.redis.get('health-check');
      return value === 'ok';
    } catch (error) {
      logger.error('Redis health check failed:', error);
      return false;
    }
  }
}