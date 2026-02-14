// src/utils/metrics.ts
import promClient from 'prom-client';

// جمع‌آوری متریک‌های پیش‌فرض
const collectDefaultMetrics = promClient.collectDefaultMetrics;
collectDefaultMetrics({ prefix: 'electronic_parts_' });

// متریک‌های سفارشی
export const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.5, 1, 2, 5],
});

export const partOperationsTotal = new promClient.Counter({
  name: 'part_operations_total',
  help: 'Total number of part operations',
  labelNames: ['operation', 'status'],
});

export const searchQueriesTotal = new promClient.Counter({
  name: 'search_queries_total',
  help: 'Total number of search queries',
  labelNames: ['has_results'],
});

export const activeUsers = new promClient.Gauge({
  name: 'active_users',
  help: 'Number of active users',
});

export const kafkaMessagesProcessed = new promClient.Counter({
  name: 'kafka_messages_processed_total',
  help: 'Total number of Kafka messages processed',
  labelNames: ['topic', 'status'],
});

export const cacheHitRatio = new promClient.Counter({
  name: 'cache_hit_ratio',
  help: 'Cache hit ratio',
  labelNames: ['operation', 'hit'],
});

export const dbQueryDuration = new promClient.Histogram({
  name: 'db_query_duration_seconds',
  help: 'Duration of database queries in seconds',
  labelNames: ['model', 'operation'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1],
});

export const register = promClient.register;