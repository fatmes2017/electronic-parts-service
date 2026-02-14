// src/config/constants.ts
export const CURRENCIES = ['IRR', 'USD', 'EUR'] as const;
export type Currency = typeof CURRENCIES[number];

export const EVENT_TOPICS = {
  PART_CREATED: 'part.created',
  PART_UPDATED: 'part.updated',
  PART_DELETED: 'part.deleted',
  INVENTORY_CHANGED: 'inventory.changed',
  CATEGORY_CREATED: 'category.created',
  CATEGORY_UPDATED: 'category.updated',
  SUPPLIER_CREATED: 'supplier.created',
  SUPPLIER_UPDATED: 'supplier.updated',
} as const;

export const CONSUMER_GROUPS = {
  SEARCH_INDEXER: 'search-indexer',
  NOTIFICATION_SERVICE: 'notification-service',
  ANALYTICS_SERVICE: 'analytics-service',
    PART_SERVICE: 'part-service',
  INVENTORY_SERVICE: 'inventory-service',
  EMAIL_SERVICE: 'email-service',
} as const;

export const ELASTICSEARCH_INDICES = {
  PARTS: 'electronic_parts',
  CATEGORIES: 'categories',
  SUPPLIERS: 'suppliers',
} as const;

