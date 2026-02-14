// src/config/elasticsearch.config.ts
import { ClientOptions } from '@elastic/elasticsearch';

export const elasticsearchConfig: ClientOptions = {
  node: process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
  
  auth: process.env.ELASTICSEARCH_USERNAME 
    ? {
        username: process.env.ELASTICSEARCH_USERNAME,
        password: process.env.ELASTICSEARCH_PASSWORD,
      }
    : undefined,
  maxRetries: 3,
  requestTimeout: 60000,
  sniffOnStart: true,
};