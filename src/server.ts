// src/server.ts
import express from 'express';
import { ApolloServer } from 'apollo-server-express';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { useServer } from 'graphql-ws/lib/use/ws';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { PubSub } from 'graphql-subscriptions';

import { typeDefs } from './graphql/typeDefs';
import { resolvers } from './graphql/resolvers';
import { PrismaService } from '@services/prisma/prisma.service';
import { ElasticsearchService } from '@services/elasticsearch/elasticsearch.service';
import { KafkaService } from '@services/kafka/kafka.service';
import { KafkaProducerService } from '@services/kafka/producer.service';

import { logger } from '@utils/logger';
import { SearchConsumer } from './consumers/search.consumer';

export class Server {
  private app: express.Application;
  private httpServer: any;
  private apolloServer: ApolloServer | undefined;
  private pubsub: PubSub;

  private prismaService: PrismaService;
  private elasticsearchService: ElasticsearchService;
  private kafkaService: KafkaService;
  private kafkaProducer: KafkaProducerService;

  constructor() {
    this.app = express();
    this.pubsub = new PubSub();
    
    this.prismaService = PrismaService.getInstance();
    this.elasticsearchService = ElasticsearchService.getInstance();
    this.kafkaService = KafkaService.getInstance();
    this.kafkaProducer = new KafkaProducerService(this.kafkaService);
  }

  async initialize(): Promise<void> {
    // Connect to services
    await this.prismaService.connect();
    await this.elasticsearchService.initializeIndices();
    await this.kafkaService.connect();

    // Start consumers
    const searchConsumer = new SearchConsumer(
      this.kafkaService,
      this.elasticsearchService,
      this.prismaService
    );
    await searchConsumer.start();

    // Create GraphQL schema
    const schema = makeExecutableSchema({
      typeDefs,
      resolvers,
    });

    // Create Apollo Server
    this.apolloServer = new ApolloServer({
      schema,
      context: async ({ req }) => ({
        prisma: this.prismaService,
        elasticsearch: this.elasticsearchService,
        kafkaProducer: this.kafkaProducer,
        pubsub: this.pubsub,
        userId: req.headers['user-id'],
        userRole: req.headers['user-role'],
      }),
      formatError: (error) => {
        logger.error('GraphQL Error:', error);
        return {
          message: error.message,
          path: error.path,
          extensions: {
            code: error.extensions?.code || 'INTERNAL_SERVER_ERROR',
          },
        };
      },
    });

    await this.apolloServer.start();
    
    this.apolloServer.applyMiddleware({ 
      app: this.app, 
      path: '/graphql' 
    });

    this.httpServer = createServer(this.app);

    // Setup WebSocket for subscriptions
    const wsServer = new WebSocketServer({
      server: this.httpServer,
      path: '/graphql',
    });

    useServer({ schema }, wsServer);

    logger.info('✅ Server initialized');
  }

  async start(port: number = 4000): Promise<void> {
    return new Promise((resolve) => {
      this.httpServer.listen(port, () => {
        logger.info(`🚀 Server ready at http://localhost:${port}/graphql`);
        logger.info(`📡 Subscriptions ready at ws://localhost:${port}/graphql`);
        resolve();
      });
    });
  }

  async shutdown(): Promise<void> {
    logger.info('Shutting down server...');
    
    await this.apolloServer?.stop();
    await this.prismaService?.disconnect();
    await this.kafkaService?.disconnect();
    
    this.httpServer?.close();
    
    logger.info('Server shutdown complete');
  }
}