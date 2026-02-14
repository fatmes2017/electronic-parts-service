// src/graphql/typeDefs/part.typeDef.ts
import { gql } from 'apollo-server-express';

export const partTypeDef = gql`
  type Specification {
    key: String!
    value: String!
    unit: String
  }

  type Part {
    id: ID!
    partNumber: String!
    manufacturer: String!
    description: String!
    category: Category!
    specifications: JSON
    datasheet: String
    imageUrl: String
    minimumOrderQuantity: Int!
    price: Float!
    currency: Currency!
    inStock: Boolean!
    stockQuantity: Int!
    location: String
    supplier: Supplier!
    createdAt: String!
    updatedAt: String!
    searchScore: Float
  }

  enum Currency {
    IRR
    USD
    EUR
  }

  input PartFilterInput {
    categoryId: ID
    manufacturer: String
    minPrice: Float
    maxPrice: Float
    inStock: Boolean
    supplierId: ID
    searchQuery: String
    sortBy: String
  }

  input PartCreateInput {
    partNumber: String!
    manufacturer: String!
    description: String!
    categoryId: ID!
    specifications: JSON
    datasheet: String
    imageUrl: String
    minimumOrderQuantity: Int
    price: Float!
    currency: Currency
    stockQuantity: Int
    location: String
    supplierId: ID!
  }

  input PartUpdateInput {
    partNumber: String
    manufacturer: String
    description: String
    categoryId: ID
    specifications: JSON
    datasheet: String
    imageUrl: String
    minimumOrderQuantity: Int
    price: Float
    currency: Currency
    stockQuantity: Int
    location: String
    supplierId: ID
  }

  type PartSearchResult {
    parts: [Part!]!
    total: Int!
    page: Int!
    pageSize: Int!
  }

  type PartMutationResponse {
    success: Boolean!
    message: String!
    part: Part
  }

  scalar JSON

  extend type Query {
    part(id: ID!): Part
    parts(filter: PartFilterInput, page: Int, pageSize: Int): PartSearchResult!
    searchParts(query: String!, filter: PartFilterInput, page: Int, pageSize: Int): PartSearchResult!
    partsByManufacturer(manufacturer: String!): [Part!]!
    lowStockParts(threshold: Int!): [Part!]!
  }

  extend type Mutation {
    createPart(input: PartCreateInput!): PartMutationResponse!
    updatePart(id: ID!, input: PartUpdateInput!): PartMutationResponse!
    deletePart(id: ID!): PartMutationResponse!
    updateInventory(id: ID!, quantity: Int!, reason: String!): PartMutationResponse!
  }

  extend type Subscription {
    partCreated: Part!
    partUpdated: Part!
    inventoryChanged: InventoryChange!
  }

  type InventoryChange {
    partId: ID!
    part: Part!
    oldQuantity: Int!
    newQuantity: Int!
    reason: String!
    timestamp: String!
  }
`;

// export به صورت پیش‌فرض هم می‌توانید اضافه کنید
export default partTypeDef;