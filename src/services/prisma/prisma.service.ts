// src/services/prisma/prisma.service.ts
import { PrismaClient } from '@prisma/client';
import { createPrismaClient } from '@config/database.config';
import { logger } from '@utils/logger';

export class PrismaService {
  private static instance: PrismaService;
  public client: PrismaClient;

  private constructor() {
    this.client = createPrismaClient();
    
    this.client.$use(async (params, next) => {
      const before = Date.now();
      const result = await next(params);
      const after = Date.now();
      
      logger.debug(`Prisma Query ${params.model}.${params.action} took ${after - before}ms`);
      
      return result;
    });
  }

  static getInstance(): PrismaService {
    if (!PrismaService.instance) {
      PrismaService.instance = new PrismaService();
    }
    return PrismaService.instance;
  }

  async connect(): Promise<void> {
    await this.client.$connect();
    logger.info('✅ Prisma connected to database');
  }

  async disconnect(): Promise<void> {
    await this.client.$disconnect();
    logger.info('Prisma disconnected from database');
  }
}