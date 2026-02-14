// src/graphql/resolvers/part.resolver.ts


import { GraphQLError } from 'graphql';
import { logger } from '@utils/logger';
import { EVENT_TOPICS } from '@config/constants';
import { IGraphQLContext } from '@/types/context.types';
import { IPartCreateInput, IPartFilter, IPartUpdateInput } from '@/types/part.types';

export const partResolvers = {
  Query: {
    part: async (_: any, { id }: { id: string }, { prisma }: IGraphQLContext) => {
      try {
        const part = await prisma.client.part.findUnique({
          where: { id },
          include: {
            category: true,
            supplier: true,
          },
        });
        
        if (!part) {
          throw new GraphQLError('Part not found', {
            extensions: { code: 'NOT_FOUND' },
          });
        }
        
        return part;
      } catch (error) {
        logger.error('Error fetching part:', error);
        throw error;
      }
    },

    parts: async (
      _: any,
      { filter, page = 1, pageSize = 20 }: { filter?: IPartFilter; page: number; pageSize: number },
      { prisma }: IGraphQLContext
    ) => {
      try {
        const where: any = {};
        
        if (filter?.categoryId) where.categoryId = filter.categoryId;
        if (filter?.manufacturer) where.manufacturer = filter.manufacturer;
        if (filter?.supplierId) where.supplierId = filter.supplierId;
        if (filter?.inStock !== undefined) where.inStock = filter.inStock;
        
        if (filter?.minPrice || filter?.maxPrice) {
          where.price = {};
          if (filter.minPrice) where.price.gte = filter.minPrice;
          if (filter.maxPrice) where.price.lte = filter.maxPrice;
        }

        const [parts, total] = await Promise.all([
          prisma.client.part.findMany({
            where,
            skip: (page - 1) * pageSize,
            take: pageSize,
            include: {
              category: true,
              supplier: true,
            },
            orderBy: {
              createdAt: 'desc',
            },
          }),
          prisma.client.part.count({ where }),
        ]);

        return {
          parts,
          total,
          page,
          pageSize,
        };
      } catch (error) {
        logger.error('Error fetching parts:', error);
        throw error;
      }
    },

    searchParts: async (
      _: any,
      { query, filter, page = 1, pageSize = 20 }: { query: string; filter?: IPartFilter; page: number; pageSize: number },
      { elasticsearch }: IGraphQLContext
    ) => {
      try {
        return await elasticsearch.searchParts(query, filter, page, pageSize);
      } catch (error) {
        logger.error('Error searching parts:', error);
        throw error;
      }
    },

    partsByManufacturer: async (
      _: any,
      { manufacturer }: { manufacturer: string },
      { prisma }: IGraphQLContext
    ) => {
      try {
        return await prisma.client.part.findMany({
          where: { manufacturer },
          include: {
            category: true,
            supplier: true,
          },
        });
      } catch (error) {
        logger.error('Error fetching parts by manufacturer:', error);
        throw error;
      }
    },

    lowStockParts: async (
      _: any,
      { threshold }: { threshold: number },
      { prisma }: IGraphQLContext
    ) => {
      try {
        return await prisma.client.part.findMany({
          where: {
            inStock: true,
            stockQuantity: { lte: threshold },
          },
          include: {
            category: true,
            supplier: true,
          },
          orderBy: {
            stockQuantity: 'asc',
          },
        });
      } catch (error) {
        logger.error('Error fetching low stock parts:', error);
        throw error;
      }
    },
  },

  Mutation: {
    createPart: async (
      _: any,
      { input }: { input: IPartCreateInput },
      { prisma, kafkaProducer }: IGraphQLContext
    ) => {
      try {
        // Validate category exists
        const category = await prisma.client.category.findUnique({
          where: { id: input.categoryId },
        });
        
        if (!category) {
          throw new GraphQLError('Category not found', {
            extensions: { code: 'BAD_USER_INPUT' },
          });
        }

        // Validate supplier exists
        const supplier = await prisma.client.supplier.findUnique({
          where: { id: input.supplierId },
        });
        
        if (!supplier) {
          throw new GraphQLError('Supplier not found', {
            extensions: { code: 'BAD_USER_INPUT' },
          });
        }

        // Create part in database
        const part = await prisma.client.part.create({
          data: {
            partNumber: input.partNumber,
            manufacturer: input.manufacturer,
            description: input.description,
            categoryId: input.categoryId,
            specifications: input.specifications || {},
            datasheet: input.datasheet,
            imageUrl: input.imageUrl,
            minimumOrderQuantity: input.minimumOrderQuantity || 1,
            price: input.price,
            currency: input.currency || 'IRR',
            stockQuantity: input.stockQuantity || 0,
            inStock: (input.stockQuantity || 0) > 0,
            location: input.location,
            supplierId: input.supplierId,
          },
          include: {
            category: true,
            supplier: true,
          },
        });

        // Emit Kafka event
        await kafkaProducer.partCreated(part);

        return {
          success: true,
          message: 'Part created successfully',
          part,
        };
      } catch (error) {
        logger.error('Error creating part:', error);
        throw error;
      }
    },

    updatePart: async (
      _: any,
      { id, input }: { id: string; input: IPartUpdateInput },
      { prisma, kafkaProducer }: IGraphQLContext
    ) => {
      try {
        // Get old values for event
        const oldPart = await prisma.client.part.findUnique({
          where: { id },
        });

        if (!oldPart) {
          throw new GraphQLError('Part not found', {
            extensions: { code: 'NOT_FOUND' },
          });
        }

        // Update part
        const updatedPart = await prisma.client.part.update({
          where: { id },
          data: {
            ...input,
            inStock: input.stockQuantity !== undefined 
              ? input.stockQuantity > 0 
              : undefined,
          },
          include: {
            category: true,
            supplier: true,
          },
        });

        // Calculate changes
        const changes: any = {};
        const oldValues: any = {};
        
        Object.keys(input).forEach((key) => {
          if (oldPart[key as keyof typeof oldPart] !== updatedPart[key as keyof typeof updatedPart]) {
            changes[key] = updatedPart[key as keyof typeof updatedPart];
            oldValues[key] = oldPart[key as keyof typeof oldPart];
          }
        });

        // Emit Kafka event
        await kafkaProducer.partUpdated(id, changes, oldValues);

        // If inventory changed, emit separate event
        if (input.stockQuantity !== undefined && oldPart.stockQuantity !== input.stockQuantity) {
          await kafkaProducer.inventoryChanged(
            id,
            oldPart.stockQuantity,
            input.stockQuantity,
            'Manual update'
          );
        }

        return {
          success: true,
          message: 'Part updated successfully',
          part: updatedPart,
        };
      } catch (error) {
        logger.error('Error updating part:', error);
        throw error;
      }
    },

    deletePart: async (
      _: any,
      { id }: { id: string },
      { prisma, kafkaProducer }: IGraphQLContext
    ) => {
      try {
        const part = await prisma.client.part.findUnique({
          where: { id },
        });

        if (!part) {
          throw new GraphQLError('Part not found', {
            extensions: { code: 'NOT_FOUND' },
          });
        }

        await prisma.client.part.delete({
          where: { id },
        });

        await kafkaProducer.partDeleted(id, part);

        return {
          success: true,
          message: 'Part deleted successfully',
        };
      } catch (error) {
        logger.error('Error deleting part:', error);
        throw error;
      }
    },

    updateInventory: async (
      _: any,
      { id, quantity, reason }: { id: string; quantity: number; reason: string },
      { prisma, kafkaProducer }: IGraphQLContext
    ) => {
      try {
        const part = await prisma.client.part.findUnique({
          where: { id },
        });

        if (!part) {
          throw new GraphQLError('Part not found', {
            extensions: { code: 'NOT_FOUND' },
          });
        }

        const oldQuantity = part.stockQuantity;
        const newQuantity = quantity;

        const updatedPart = await prisma.client.part.update({
          where: { id },
          data: {
            stockQuantity: newQuantity,
            inStock: newQuantity > 0,
          },
          include: {
            category: true,
            supplier: true,
          },
        });

        await kafkaProducer.inventoryChanged(id, oldQuantity, newQuantity, reason);

        return {
          success: true,
          message: 'Inventory updated successfully',
          part: updatedPart,
        };
      } catch (error) {
        logger.error('Error updating inventory:', error);
        throw error;
      }
    },
  },

  Subscription: {
    partCreated: {
      subscribe: (_: any, __: any, { pubsub }: any) => 
        pubsub.asyncIterator([EVENT_TOPICS.PART_CREATED]),
    },
    partUpdated: {
      subscribe: (_: any, __: any, { pubsub }: any) => 
        pubsub.asyncIterator([EVENT_TOPICS.PART_UPDATED]),
    },
    inventoryChanged: {
      subscribe: (_: any, __: any, { pubsub }: any) => 
        pubsub.asyncIterator([EVENT_TOPICS.INVENTORY_CHANGED]),
    },
  },

  Part: {
    category: async (parent: any, _: any, { prisma }: IGraphQLContext) => {
      return prisma.client.category.findUnique({
        where: { id: parent.categoryId },
      });
    },
    supplier: async (parent: any, _: any, { prisma }: IGraphQLContext) => {
      return prisma.client.supplier.findUnique({
        where: { id: parent.supplierId },
      });
    },
  },
};

export default partResolvers;