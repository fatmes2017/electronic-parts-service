// src/services/kafka/producer.service.ts
import { IPart } from '@/types/part.types';
import { KafkaService } from './kafka.service';
import { EVENT_TOPICS } from '@config/constants';


import { logger } from '@utils/logger';
import { IInventoryChangedEventData, IPartCreatedEventData, IPartUpdatedEventData } from '@/types/event.types';

export class KafkaProducerService {
  constructor(private kafkaService: KafkaService) {}

  async partCreated(part: IPart): Promise<void> {
    const data: IPartCreatedEventData = {
        part,
        partId: '',
        partNumber: '',
        manufacturer: '',
        price: 0
    };
    await this.kafkaService.emitEvent(
      EVENT_TOPICS.PART_CREATED,
      'PART_CREATED',
      data,
      part.id
    );
    logger.info(`📢 Part created event sent: ${part.partNumber}`);
  }

  async partUpdated(partId: string, changes: Partial<IPart>, oldValues: Partial<IPart>): Promise<void> {
    const data: IPartUpdatedEventData = { partId, changes, oldValues };
    await this.kafkaService.emitEvent(
      EVENT_TOPICS.PART_UPDATED,
      'PART_UPDATED',
      data,
      partId
    );
  }

  async partDeleted(partId: string, partData: IPart): Promise<void> {
    await this.kafkaService.emitEvent(
      EVENT_TOPICS.PART_DELETED,
      'PART_DELETED',
      { partId, partData },
      partId
    );
  }

  async inventoryChanged(
    partId: string,
    oldQuantity: number,
    newQuantity: number,
    reason: string
  ): Promise<void> {
    const data: IInventoryChangedEventData = {
      partId,
      oldQuantity,
      newQuantity,
      reason,
    };
    await this.kafkaService.emitEvent(
      EVENT_TOPICS.INVENTORY_CHANGED,
      'INVENTORY_CHANGED',
      data,
      partId
    );
  }
}