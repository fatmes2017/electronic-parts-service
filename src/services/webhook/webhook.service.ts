// src/services/webhook/webhook.service.ts
import axios from 'axios';
import crypto from 'crypto';
import { PrismaService } from '@services/prisma/prisma.service';
import { logger } from '@utils/logger';
import { IPart } from '@types/part.types';

export interface IWebhook {
  id: string;
  url: string;
  secret?: string;
  events: string[];
  isActive: boolean;
  retryCount: number;
  timeout: number;
}

export class WebhookService {
  private static instance: WebhookService;
  private prisma: PrismaService;

  private constructor() {
    this.prisma = PrismaService.getInstance();
  }

  static getInstance(): WebhookService {
    if (!WebhookService.instance) {
      WebhookService.instance = new WebhookService();
    }
    return WebhookService.instance;
  }

  // ثبت Webhook جدید
  async registerWebhook(
    url: string,
    events: string[],
    secret?: string
  ): Promise<IWebhook> {
    const webhook = await this.prisma.client.webhook.create({
      data: {
        url,
        secret,
        events,
        isActive: true,
        retryCount: 3,
        timeout: 5000,
      },
    }) as unknown as IWebhook;

    logger.info(`Webhook registered: ${url} for events: ${events.join(', ')}`);
    return webhook;
  }

  // ارسال رویداد به Webhookها
  async dispatchEvent(eventType: string, data: any): Promise<void> {
    const webhooks = await this.prisma.client.webhook.findMany({
      where: {
        events: {
          has: eventType,
        },
        isActive: true,
      },
    }) as unknown as IWebhook[];

    if (webhooks.length === 0) {
      return;
    }

    const payload = {
      event: eventType,
      timestamp: new Date().toISOString(),
      data,
    };

    // ارسال به همه Webhookها به صورت موازی
    const promises = webhooks.map((webhook) =>
      this.sendWebhook(webhook, payload).catch((error) => {
        logger.error(`Webhook failed for ${webhook.url}:`, error);
      })
    );

    await Promise.all(promises);
  }

  // ارسال به یک Webhook خاص
  private async sendWebhook(webhook: IWebhook, payload: any): Promise<void> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'ElectronicPartsService/1.0',
    };

    // امضای دیجیتال اگر secret وجود دارد
    if (webhook.secret) {
      const signature = this.generateSignature(payload, webhook.secret);
      headers['X-Webhook-Signature'] = signature;
    }

    let lastError: Error | null = null;

    // تلاش مجدد
    for (let attempt = 1; attempt <= webhook.retryCount; attempt++) {
      try {
        await axios.post(webhook.url, payload, {
          headers,
          timeout: webhook.timeout,
        });

        logger.info(`Webhook sent successfully to ${webhook.url}`);
        return;
      } catch (error) {
        lastError = error as Error;
        logger.warn(
          `Webhook attempt ${attempt}/${webhook.retryCount} failed for ${webhook.url}`
        );

        if (attempt < webhook.retryCount) {
          // افزایش تأخیر با هر تلاش
          await this.delay(1000 * Math.pow(2, attempt - 1));
        }
      }
    }

    // غیرفعال کردن Webhook بعد از تمام شدن تلاش‌ها
    await this.prisma.client.webhook.update({
      where: { id: webhook.id },
      data: { isActive: false },
    });

    throw new Error(
      `Webhook failed after ${webhook.retryCount} attempts: ${lastError?.message}`
    );
  }

  // تولید امضای دیجیتال
  private generateSignature(payload: any, secret: string): string {
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(JSON.stringify(payload));
    return hmac.digest('hex');
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // رویدادهای مخصوص قطعات
  async dispatchPartEvents(eventType: string, part: IPart): Promise<void> {
    await this.dispatchEvent(eventType, {
      id: part.id,
      partNumber: part.partNumber,
      manufacturer: part.manufacturer,
      price: part.price,
      inStock: part.inStock,
      stockQuantity: part.stockQuantity,
    });
  }

  // رویدادهای مخصوص موجودی
  async dispatchInventoryEvents(
    partId: string,
    oldQuantity: number,
    newQuantity: number,
    reason: string
  ): Promise<void> {
    await this.dispatchEvent('inventory.changed', {
      partId,
      oldQuantity,
      newQuantity,
      reason,
      timestamp: new Date().toISOString(),
    });
  }
}