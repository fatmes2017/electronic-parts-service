// src/types/context.types.ts
import { PrismaService } from '@services/prisma/prisma.service';
import { ElasticsearchService } from '@services/elasticsearch/elasticsearch.service';
import { KafkaProducerService } from '@services/kafka/producer.service';
import { RedisService } from '@services/redis/redis.service';
import { PubSub } from 'graphql-subscriptions';

export interface IGraphQLContext {
  // سرویس‌ها
  prisma: PrismaService;
  elasticsearch: ElasticsearchService;
  kafkaProducer: KafkaProducerService;
  redis: RedisService;
  pubsub: PubSub;
  
  // اطلاعات کاربر
  userId?: string;
  userRole?: string;
  userPermissions?: string[];
  
  // متادیتای درخواست
  requestId?: string;
  ip?: string;
  userAgent?: string;
  
  // توابع کمکی
  isAuthenticated: boolean;
  hasPermission: (permission: string) => boolean;
}

export interface IGraphQLContextOptions {
  req?: any;
  connection?: any;
}