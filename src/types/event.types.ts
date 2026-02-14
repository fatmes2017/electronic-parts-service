import { IPart } from "./part.types";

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
  partId: string;
  partNumber: string;
  manufacturer: string;
  price: number;
}

export interface IPartUpdatedEventData {
  partId: string;
  changes: Record<string, any>;
  oldValues: Record<string, any>;
}
// رویداد حذف قطعه - اضافه کردن این تایپ
export interface IPartDeletedEventData {
  partId: string;
  partData: IPart;  // یا می‌توانید از Partial<IPart> استفاده کنید
  deletedAt: string;
  deletedBy?: string;
}
export interface IInventoryChangedEventData {
  partId: string;
  oldQuantity: number;
  newQuantity: number;
  reason: string;
}

export type EventTypes = 
  | 'PART_CREATED'
  | 'PART_UPDATED'
  | 'PART_DELETED'
  | 'INVENTORY_CHANGED'
  | 'CATEGORY_CREATED'
  | 'SUPPLIER_CREATED';