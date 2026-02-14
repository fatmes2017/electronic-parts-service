// src/config/kafka.config.ts
import { KafkaConfig, ProducerConfig, ConsumerConfig } from 'kafkajs';

export const kafkaConfig: KafkaConfig = {
  clientId: 'electronic-parts-service',
  brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
  retry: {
    initialRetryTime: 100,
    retries: 8,
    maxRetryTime: 30000,
  },
};

export const producerConfig: ProducerConfig = {
  allowAutoTopicCreation: true,
  transactionTimeout: 30000,
};

export const createConsumerConfig = (groupId: string): ConsumerConfig => ({
  groupId,
  sessionTimeout: 30000,
  rebalanceTimeout: 60000,
  heartbeatInterval: 3000,
  maxBytesPerPartition: 1048576, // 1MB
});