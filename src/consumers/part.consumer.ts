// src/consumers/part.consumer.ts
import { KafkaService } from '@services/kafka/kafka.service';
import { PrismaService } from '@services/prisma/prisma.service';
import { ElasticsearchService } from '@services/elasticsearch/elasticsearch.service';
import { RedisService } from '@services/redis/redis.service';
import { EVENT_TOPICS, CONSUMER_GROUPS } from '@config/constants';

import { logger } from '@utils/logger';
import { WebhookService } from '@services/webhook/webhook.service';
import { IEvent, IPartCreatedEventData, IPartDeletedEventData, IPartUpdatedEventData } from '@/types/event.types';

export class PartConsumer {
  constructor(
    private kafkaService: KafkaService,
    private prisma: PrismaService,
    private elasticsearch: ElasticsearchService,
    private redis: RedisService,
    private webhookService: WebhookService
  ) {}

  async start(): Promise<void> {
    try {
      await this.kafkaService.createConsumer(
        CONSUMER_GROUPS.PART_SERVICE,
        [
          EVENT_TOPICS.PART_CREATED,
          EVENT_TOPICS.PART_UPDATED,
          EVENT_TOPICS.PART_DELETED,
        ],
        this.handleEvent.bind(this)
      );

      logger.info('🔧 Part consumer started successfully');
    } catch (error) {
      logger.error('Failed to start part consumer:', error);
      throw error;
    }
  }

  private async handleEvent(event: IEvent, metadata: any): Promise<void> {
    logger.debug(`Processing part event: ${event.type}`, { 
      eventId: event.id,
      metadata 
    });

    try {
      switch (event.type) {
        case 'PART_CREATED': {
          await this.handlePartCreated(event.data as IPartCreatedEventData);
          break;
        }

        case 'PART_UPDATED': {
          await this.handlePartUpdated(event.data as IPartUpdatedEventData);
          break;
        }

        case 'PART_DELETED': {
          await this.handlePartDeleted(event.data as IPartDeletedEventData);
          break;
        }

        default:
          logger.debug(`Unhandled part event type: ${event.type}`);
      }
    } catch (error) {
      logger.error(`Error processing part event ${event.type}:`, error);
      
      // ارسال به صف خطا
      await this.kafkaService.emitEvent(
        'part.consumer.errors',
        'CONSUMER_ERROR',
        {
          event,
          error: (error as Error).message,
          metadata,
        },
        event.id
      );
    }
  }

  private async handlePartCreated(data: IPartCreatedEventData): Promise<void> {
    const { part } = data;
    
    // 1. به‌روزرسانی کش Redis
    await this.redis.cachePart(part.id, part);
    
    // 2. به‌روزرسانی آمار در Redis
    await this.redis.incrementCounter('stats:total_parts');
    await this.redis.incrementCounter(`stats:manufacturer:${part.manufacturer}`);
    
    // 3. ارسال وب‌هوک
    await this.webhookService.dispatchPartEvents('part.created', part);
    
    // 4. به‌روزرسانی کش دسته‌بندی
    await this.redis.delPattern(`category:${part.categoryId}:parts:*`);
    
    logger.info(`Part created event processed: ${part.partNumber}`, {
      partId: part.id,
      manufacturer: part.manufacturer
    });
  }

  private async handlePartUpdated(data: IPartUpdatedEventData): Promise<void> {
    const { partId, changes, oldValues } = data;
    
    // 1. دریافت اطلاعات کامل قطعه
    const part = await this.prisma.client.part.findUnique({
      where: { id: partId },
      include: {
        category: true,
        supplier: true,
      },
    });

    if (!part) {
      logger.warn(`Part not found for update event: ${partId}`);
      return;
    }

    // 2. به‌روزرسانی کش Redis
    await this.redis.cachePart(partId, part);
    
    // 3. اگر قیمت تغییر کرده، به‌روزرسانی آمار
    if (changes.price) {
      await this.redis.incrementCounter('stats:price_updates');
    }
    
    // 4. اگر سازنده تغییر کرده، آمار را به‌روزرسانی کن
    if (changes.manufacturer) {
      await this.redis.decrementCounter(`stats:manufacturer:${oldValues.manufacturer}`);
      await this.redis.incrementCounter(`stats:manufacturer:${part.manufacturer}`);
    }
    
    // 5. ارسال وب‌هوک
    await this.webhookService.dispatchPartEvents('part.updated', {
      ...part,
      changes,
      oldValues
    });
    
    // 6. پاکسازی کش‌های مرتبط
    await this.redis.delPattern(`category:${part.categoryId}:parts:*`);
    await this.redis.delPattern(`supplier:${part.supplierId}:parts:*`);
    
    logger.info(`Part updated event processed: ${partId}`, { changes });
  }

  private async handlePartDeleted(data: IPartDeletedEventData): Promise<void> {
    const { partId, partData } = data;
    
    // 1. حذف از کش Redis
    await this.redis.del(`part:${partId}`);
    
    // 2. به‌روزرسانی آمار
    await this.redis.decrementCounter('stats:total_parts');
    await this.redis.decrementCounter(`stats:manufacturer:${partData.manufacturer}`);
    
    // 3. ارسال وب‌هوک
    await this.webhookService.dispatchPartEvents('part.deleted', {
  
      partId,
      partNumber: partData.partNumber,
      manufacturer: partData.manufacturer
    });
    
    // 4. پاکسازی کش‌های مرتبط
    await this.redis.delPattern(`category:${partData.categoryId}:parts:*`);
    await this.redis.delPattern(`supplier:${partData.supplierId}:parts:*`);
    await this.redis.delPattern('parts:search:*');
    
    logger.info(`Part deleted event processed: ${partId} (${partData.partNumber})`);
  }

  async stop(): Promise<void> {
    logger.info('Part consumer stopped');
  }
}