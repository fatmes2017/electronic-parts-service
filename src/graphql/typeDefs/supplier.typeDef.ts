// src/graphql/typeDefs/supplier.typeDef.ts
import { gql } from 'apollo-server-express';

export const supplierTypeDef = gql`
  type Supplier {
    id: ID!
    name: String!
    contactPerson: String
    email: String!
    phone: String
    address: String
    website: String
    rating: Float
    parts: [Part!]!
    createdAt: String!
    updatedAt: String!
  }

  input SupplierCreateInput {
    name: String!
    contactPerson: String
    email: String!
    phone: String
    address: String
    website: String
  }

  input SupplierUpdateInput {
    name: String
    contactPerson: String
    email: String
    phone: String
    address: String
    website: String
  }

  type SupplierMutationResponse {
    success: Boolean!
    message: String!
    supplier: Supplier
  }

  extend type Query {
    suppliers: [Supplier!]!
    supplier(id: ID!): Supplier
    topSuppliers(limit: Int): [Supplier!]!
  }

  extend type Mutation {
    createSupplier(input: SupplierCreateInput!): SupplierMutationResponse!
    updateSupplier(id: ID!, input: SupplierUpdateInput!): SupplierMutationResponse!
    deleteSupplier(id: ID!): SupplierMutationResponse!
  }
`;

export default supplierTypeDef;