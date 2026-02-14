// src/graphql/typeDefs/inventory.typeDef.ts
import { gql } from 'apollo-server-express';

export const inventoryTypeDef = gql`
  type InventoryMovement {
    id: ID!
    part: Part!
    partId: ID!
    oldQuantity: Int!
    newQuantity: Int!
    change: Int!
    reason: String!
    createdBy: User
    createdAt: String!
  }

  input InventoryMovementFilter {
    partId: ID
    startDate: String
    endDate: String
    reason: String
  }

  type InventoryStats {
    totalParts: Int!
    totalValue: Float!
    lowStockCount: Int!
    outOfStockCount: Int!
    topCategories: [CategoryStats!]!
    recentMovements: [InventoryMovement!]!
  }

  type CategoryStats {
    category: Category!
    partCount: Int!
    totalValue: Float!
  }

  extend type Query {
    inventoryMovements(partId: ID!, limit: Int): [InventoryMovement!]!
    inventoryStats: InventoryStats!
    lowStockItems(threshold: Int): [Part!]!
    inventoryHistory(partId: ID!, days: Int): [InventoryMovement!]!
  }

  extend type Mutation {
    adjustInventory(partId: ID!, quantity: Int!, reason: String!): PartMutationResponse!
    bulkAdjustInventory(items: [BulkInventoryInput!]!): BulkInventoryResponse!
  }

  input BulkInventoryInput {
    partId: ID!
    quantity: Int!
    reason: String!
  }

  type BulkInventoryResponse {
    success: Boolean!
    message: String!
    updatedCount: Int!
    failedItems: [FailedInventoryItem!]
  }

  type FailedInventoryItem {
    partId: ID!
    reason: String!
  }
`;

export default inventoryTypeDef;