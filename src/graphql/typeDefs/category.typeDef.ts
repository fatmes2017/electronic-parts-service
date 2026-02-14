// src/graphql/typeDefs/category.typeDef.ts
import { gql } from 'apollo-server-express';

export const categoryTypeDef = gql`
  type Category {
    id: ID!
    name: String!
    description: String
    parentId: ID
    parent: Category
    children: [Category!]
    imageUrl: String
    parts: [Part!]
    createdAt: String!
    updatedAt: String!
  }

  input CategoryCreateInput {
    name: String!
    description: String
    parentId: ID
    imageUrl: String
  }

  input CategoryUpdateInput {
    name: String
    description: String
    parentId: ID
    imageUrl: String
  }

  type CategoryMutationResponse {
    success: Boolean!
    message: String!
    category: Category
  }

  extend type Query {
    categories: [Category!]!
    category(id: ID!): Category
    categoryTree: [Category!]!
  }

  extend type Mutation {
    createCategory(input: CategoryCreateInput!): CategoryMutationResponse!
    updateCategory(id: ID!, input: CategoryUpdateInput!): CategoryMutationResponse!
    deleteCategory(id: ID!): CategoryMutationResponse!
  }
`;

export default categoryTypeDef;