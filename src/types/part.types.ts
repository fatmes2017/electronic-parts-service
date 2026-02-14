// src/types/part.types.ts
export interface IPart {
  id: string;
  partNumber: string;
  manufacturer: string;
  description: string;
  categoryId: string;
  specifications:  JsonValue; 
  datasheet?: string;
  imageUrl?: string;
  minimumOrderQuantity: number;
  price: number;
  currency: 'IRR' | 'USD' | 'EUR';
  inStock: boolean;
  stockQuantity: number;
  location?: string;
  supplierId: string;
  createdAt: Date;
  updatedAt: Date;
  // changes: Record<string, any>;
  // oldValues: Record<string, any>;
}

export interface IPartCreateInput {
  partNumber: string;
  manufacturer: string;
  description: string;
  categoryId: string;
  specifications?: Record<string, any>;
  datasheet?: string;
  imageUrl?: string;
  minimumOrderQuantity?: number;
  price: number;
  currency?: 'IRR' | 'USD' | 'EUR';
  stockQuantity?: number;
  location?: string;
  supplierId: string;
}

export interface IPartUpdateInput extends Partial<IPartCreateInput> {
  id: string;
}

export interface IPartFilter {
  categoryId?: string;
  manufacturer?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  supplierId?: string;
  searchQuery?: string;
}

export interface IPartSearchResult {
  parts: IPart[];
  total: number;
  page: number;
  pageSize: number;
}

// src/types/category.types.ts
export interface ICategory {
  id: string;
  name: string;
  description?: string;
  parentId?: string;
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
  children?: ICategory[];
}

// src/types/supplier.types.ts
export interface ISupplier {
  id: string;
  name: string;
  contactPerson?: string;
  email: string;
  phone?: string;
  address?: string;
  website?: string;
  rating?: number;
  createdAt: Date;
  updatedAt: Date;
}

// src/types/context.types.ts
import { PrismaService } from '@services/prisma/prisma.service';
import { ElasticsearchService } from '@services/elasticsearch/elasticsearch.service';
import { KafkaProducerService } from '@services/kafka/producer.service';
import { JsonValue } from '@prisma/client/runtime/library';

export interface IGraphQLContext {
  prisma: PrismaService;
  elasticsearch: ElasticsearchService;
  kafkaProducer: KafkaProducerService;
  userId?: string;
  userRole?: string;
}

// src/types/event.types.ts
export interface IEvent<T = any> {
  id: string;
  type: string;
  timestamp: string;
  source: string;
  data: T;
  metadata?: Record<string, any>;
}

export interface IPartCreatedEventData {
  part: IPart;
}

export interface IPartUpdatedEventData {
  partId: string;
  changes: Partial<IPart>;
  oldValues: Partial<IPart>;
}

export interface IInventoryChangedEventData {
  partId: string;
  oldQuantity: number;
  newQuantity: number;
  reason: string;
}