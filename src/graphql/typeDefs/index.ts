// src/graphql/typeDefs/index.ts
import { partTypeDef } from './part.typeDef';
import { categoryTypeDef } from './category.typeDef';
import { supplierTypeDef } from './supplier.typeDef';
import { inventoryTypeDef } from './inventory.typeDef';
import { authTypeDef } from './auth.typeDef';

export const typeDefs = [
  partTypeDef,
  categoryTypeDef,
  supplierTypeDef,
  inventoryTypeDef,
  authTypeDef,
];

export default typeDefs;