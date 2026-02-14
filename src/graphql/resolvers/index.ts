// src/graphql/resolvers/index.ts
import { partResolvers } from './part.resolver';
// import { categoryResolvers } from './category.resolver';
// import { supplierResolvers } from './supplier.resolver';
// import { inventoryResolvers } from './inventory.resolver';
// import { authResolvers } from './auth.resolver';

export const resolvers = {
  Query: {
    ...partResolvers.Query,
    // ...categoryResolvers.Query,
    // ...supplierResolvers.Query,
    // ...inventoryResolvers.Query,
    // ...authResolvers.Query,
  },
  Mutation: {
    ...partResolvers.Mutation,
    // ...categoryResolvers.Mutation,
    // ...supplierResolvers.Mutation,
    // ...inventoryResolvers.Mutation,
    // ...authResolvers.Mutation,
  },
  Subscription: {
    ...partResolvers.Subscription,
    // ...inventoryResolvers.Subscription,
  },
  Part: partResolvers.Part,
  // Category: categoryResolvers.Category,
  // Supplier: supplierResolvers.Supplier,
  // InventoryMovement: inventoryResolvers.InventoryMovement,
};

export default resolvers;