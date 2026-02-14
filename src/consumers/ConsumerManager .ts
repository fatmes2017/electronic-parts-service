import { KafkaService } from '@services/kafka/kafka.service';
import { PrismaService } from '@services/prisma/prisma.service';
import { ElasticsearchService } from '@services/elasticsearch/elasticsearch.service';
import { RedisService } from '@services/redis/redis.service';
import { NotificationService } from '@services/notification/notification.service';
import { WebhookService } from '@services/webhook/webhook.service';
import { SearchConsumer } from './search.consumer';
import { PartConsumer } from './part.consumer';
import { NotificationConsumer } from './notification.consumer';
import { logger } from '@utils/logger';

export class ConsumerManager {
  private consumers: {
    search?: SearchConsumer;
    part?: PartConsumer;
    notification?: NotificationConsumer;
  } = {};

  constructor(
    private kafkaService: KafkaService,
    private prisma: PrismaService,
    private elasticsearch: ElasticsearchService,
    private redis: RedisService,
    private notificationService: NotificationService,
    private webhookService: WebhookService
  ) {}

  async startAll(): Promise<void> {
    logger.info('Starting all consumers...');

    // راه‌اندازی مصرف‌کننده جستجو
    this.consumers.search = new SearchConsumer(
      this.kafkaService,
      this.elasticsearch,
      this.prisma
    );
    await this.consumers.search.start();

    // راه‌اندازی مصرف‌کننده قطعات
    this.consumers.part = new PartConsumer(
      this.kafkaService,
      this.prisma,
      this.elasticsearch,
      this.redis,
      this.webhookService
    );
    await this.consumers.part.start();

    // راه‌اندازی مصرف‌کننده اعلان‌ها
    this.consumers.notification = new NotificationConsumer(
      this.kafkaService,
      this.notificationService,
      this.prisma
    );
    await this.consumers.notification.start();

    logger.info('✅ All consumers started successfully');
  }

  async stopAll(): Promise<void> {
    logger.info('Stopping all consumers...');

    for (const [name, consumer] of Object.entries(this.consumers)) {
      if (consumer && 'stop' in consumer) {
        await (consumer as any).stop();
        logger.info(`Consumer ${name} stopped`);
      }
    }

    logger.info('All consumers stopped');
  }
}