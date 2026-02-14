// src/graphql/typeDefs/auth.typeDef.ts
import { gql } from 'apollo-server-express';

export const authTypeDef = gql`
  type User {
    id: ID!
    email: String!
    username: String!
    role: UserRole!
    permissions: [String!]!
    isActive: Boolean!
    lastLogin: String
    createdAt: String!
    updatedAt: String!
  }

  enum UserRole {
    ADMIN
    MANAGER
    ENGINEER
    VIEWER
  }

  input RegisterInput {
    email: String!
    username: String!
    password: String!
    role: UserRole
  }

  input LoginInput {
    username: String!
    password: String!
  }

  type AuthPayload {
    token: String!
    refreshToken: String!
    user: User!
    expiresIn: Int!
  }

  type LogoutResponse {
    success: Boolean!
    message: String!
  }

  extend type Query {
    me: User
    users: [User!]! @auth(requires: ADMIN)
    user(id: ID!): User @auth(requires: ADMIN)
  }

  extend type Mutation {
    register(input: RegisterInput!): AuthPayload!
    login(input: LoginInput!): AuthPayload!
    refreshToken(refreshToken: String!): AuthPayload!
    logout: LogoutResponse!
    changePassword(oldPassword: String!, newPassword: String!): LogoutResponse!
  }
`;

export default authTypeDef;