// src/consumers/search.consumer.ts
import { KafkaService } from '@services/kafka/kafka.service';
import { ElasticsearchService } from '@services/elasticsearch/elasticsearch.service';
import { PrismaService } from '@services/prisma/prisma.service';
import { EVENT_TOPICS, CONSUMER_GROUPS } from '@config/constants';


import { logger } from '@utils/logger';
import { IEvent } from '@/types/event.types';

export class SearchConsumer {
  constructor(
    private kafkaService: KafkaService,
    private elasticsearch: ElasticsearchService,
    private prisma: PrismaService
  ) {}

  async start(): Promise<void> {
    await this.kafkaService.createConsumer(
      CONSUMER_GROUPS.SEARCH_INDEXER,
      [
        EVENT_TOPICS.PART_CREATED,
        EVENT_TOPICS.PART_UPDATED,
        EVENT_TOPICS.PART_DELETED,
        EVENT_TOPICS.INVENTORY_CHANGED,
      ],
      this.handleEvent.bind(this)
    );

    logger.info('🔍 Search consumer started');
  }

  private async handleEvent(event: IEvent, _metadata: any): Promise<void> {
    logger.debug(`Processing event for search: ${event.type}`);

    switch (event.type) {
      case 'PART_CREATED': {
        const part = event.data.part;
        await this.elasticsearch.indexPart(part);
        break;
      }

      case 'PART_UPDATED': {
        const { partId, changes } = event.data;
        
        // Get full part from database
        const part = await this.prisma.client.part.findUnique({
          where: { id: partId },
          include: {
            category: true,
            supplier: true,
          },
        });

        if (part) {
          await this.elasticsearch.updatePart(partId, changes);
        }
        break;
      }

      case 'PART_DELETED': {
        const { partId } = event.data;
        await this.elasticsearch.deletePart(partId);
        break;
      }

      case 'INVENTORY_CHANGED': {
        const { partId, newQuantity } = event.data;
        await this.elasticsearch.updatePart(partId, {
          stockQuantity: newQuantity,
          inStock: newQuantity > 0,
        });
        break;
      }
    }
  }
}