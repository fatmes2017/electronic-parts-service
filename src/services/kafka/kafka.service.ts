// src/services/kafka/kafka.service.ts
import { Kafka, Producer, Consumer, KafkaMessage } from 'kafkajs';
import { kafkaConfig, producerConfig, createConsumerConfig } from '@config/kafka.config';

import { logger } from '@utils/logger';
import { v4 as uuidv4 } from 'uuid';
import { IEvent } from '@/types/part.types';

export class KafkaService {
  private static instance: KafkaService;
  private kafka: Kafka;
  private producer: Producer;
  private consumers: Map<string, Consumer> = new Map();
  private isConnected = false;

  private constructor() {
    this.kafka = new Kafka(kafkaConfig);
    this.producer = this.kafka.producer(producerConfig);
  }

  static getInstance(): KafkaService {
    if (!KafkaService.instance) {
      KafkaService.instance = new KafkaService();
    }
    return KafkaService.instance;
  }

  async connect(): Promise<void> {
    if (!this.isConnected) {
      await this.producer.connect();
      this.isConnected = true;
      logger.info('✅ Kafka connected');
    }
  }

  async disconnect(): Promise<void> {
    if (this.isConnected) {
      await this.producer.disconnect();
      
      for (const consumer of this.consumers.values()) {
        await consumer.disconnect();
      }
      
      this.isConnected = false;
      logger.info('Kafka disconnected');
    }
  }

  async emitEvent<T>(topic: string, eventType: string, data: T, key?: string): Promise<IEvent<T>> {
    await this.connect();

    const event: IEvent<T> = {
      id: uuidv4(),
      type: eventType,
      timestamp: new Date().toISOString(),
      source: 'electronic-parts-service',
      data,
      metadata: {
        version: '1.0',
      },
    };

    try {
      await this.producer.send({
        topic,
        messages: [
          {
            key: key || event.id,
            value: JSON.stringify(event),
            headers: {
              'event-type': eventType,
              'content-type': 'application/json',
              'timestamp': event.timestamp,
            },
          },
        ],
        acks: -1, // Wait for all replicas to acknowledge
      });

      logger.debug(`📤 Event emitted: ${eventType} to ${topic}`);
      return event;
    } catch (error) {
      logger.error(`Failed to emit event ${eventType}:`, error);
      throw error;
    }
  }

  async createConsumer(
    groupId: string,
    topics: string[],
    handler: (event: IEvent, metadata: any) => Promise<void>
  ): Promise<Consumer> {
    const consumer = this.kafka.consumer(createConsumerConfig(groupId));
    
    await consumer.connect();
    await consumer.subscribe({ topics, fromBeginning: false });

    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        try {
          const event = JSON.parse(message.value!.toString()) as IEvent;
          
          logger.debug(`📥 Received event: ${event.type} from ${topic}[${partition}]`);
          
          await handler(event, {
            topic,
            partition,
            offset: message.offset,
            key: message.key?.toString(),
          });
        } catch (error) {
          logger.error(`Error processing message from ${topic}:`, error);
          // Send to dead letter queue
          await this.emitEvent(
            `${topic}.dlq`,
            'DEAD_LETTER',
            {
              originalMessage: message.value?.toString(),
              error: (error as Error).message,
              topic,
              partition,
            },
            message.key?.toString()
          );
        }
      },
    });

    this.consumers.set(groupId, consumer);
    logger.info(`👂 Consumer created: ${groupId} for topics: ${topics.join(', ')}`);
    
    return consumer;
  }
}