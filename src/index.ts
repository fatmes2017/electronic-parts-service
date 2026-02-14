// src/index.ts
import { Server } from './server';
import { logger } from '@utils/logger';
import dotenv from 'dotenv';

dotenv.config();

async function bootstrap() {
  const server = new Server();

  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error);
    process.exit(1);
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  });

  process.on('SIGTERM', async () => {
    logger.info('SIGTERM received');
    await server.shutdown();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    logger.info('SIGINT received');
    await server.shutdown();
    process.exit(0);
  });

  try {
    await server.initialize();
    await server.start(parseInt(process.env.PORT || '4000'));
    logger.info('✅ Application started successfully');
  } catch (error) {
    logger.error('Failed to start application:', error);
    process.exit(1);
  }
}

bootstrap();