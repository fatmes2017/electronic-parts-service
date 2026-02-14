// src/consumers/notification.consumer.ts
import { KafkaService } from '@services/kafka/kafka.service';
import { NotificationService } from '@services/notification/notification.service';
import { PrismaService } from '@services/prisma/prisma.service';
import { EVENT_TOPICS, CONSUMER_GROUPS } from '@config/constants';

import { logger } from '@utils/logger';
import { IEvent, IInventoryChangedEventData, IPartCreatedEventData } from '@/types/event.types';

export class NotificationConsumer {
  constructor(
    private kafkaService: KafkaService,
    private notificationService: NotificationService,
    private prisma: PrismaService
  ) {}

  async start(): Promise<void> {
    try {
      await this.kafkaService.createConsumer(
        CONSUMER_GROUPS.NOTIFICATION_SERVICE,
        [
          EVENT_TOPICS.PART_CREATED,
          EVENT_TOPICS.INVENTORY_CHANGED,
          'order.created',
          'order.shipped',
          'price.changed',
          'low.stock.alert',
        ],
        this.handleEvent.bind(this)
      );

      logger.info('📧 Notification consumer started successfully');
    } catch (error) {
      logger.error('Failed to start notification consumer:', error);
      throw error;
    }
  }

  private async handleEvent(event: IEvent, metadata: any): Promise<void> {
    logger.debug(`Processing notification event: ${event.type}`, { 
      eventId: event.id 
    });

    try {
      switch (event.type) {
        case 'PART_CREATED': {
          await this.handlePartCreated(event.data as IPartCreatedEventData);
          break;
        }

        case 'INVENTORY_CHANGED': {
          await this.handleInventoryChanged(event.data as IInventoryChangedEventData);
          break;
        }

        case 'low.stock.alert': {
          await this.handleLowStockAlert(event.data);
          break;
        }

        case 'price.changed': {
          await this.handlePriceChanged(event.data);
          break;
        }

        case 'order.created': {
          await this.handleOrderCreated(event.data);
          break;
        }

        case 'order.shipped': {
          await this.handleOrderShipped(event.data);
          break;
        }

        default:
          logger.debug(`Unhandled notification event type: ${event.type}`);
      }
    } catch (error) {
      logger.error(`Error processing notification event ${event.type}:`, error);
      
      await this.kafkaService.emitEvent(
        'notification.consumer.errors',
        'CONSUMER_ERROR',
        {
          event,
          error: (error as Error).message,
          metadata,
        },
        event.id
      );
    }
  }

  private async handlePartCreated(data: IPartCreatedEventData): Promise<void> {
    const { part } = data;
    
    // اطلاع‌رسانی به مدیران
    const managers = await this.prisma.client.user.findMany({
      where: { role: { in: ['ADMIN', 'MANAGER'] } }
    });

    for (const manager of managers) {
      await this.notificationService.send({
        type: 'email',
        to: manager.email,
        subject: '🔰 قطعه جدید به سیستم اضافه شد',
        body: `
          <h2>قطعه جدید: ${part.partNumber}</h2>
          <p><strong>سازنده:</strong> ${part.manufacturer}</p>
          <p><strong>قیمت:</strong> ${part.price.toLocaleString()} ${part.currency}</p>
          <p><strong>موجودی:</strong> ${part.stockQuantity}</p>
          <p><strong>توضیحات:</strong> ${part.description}</p>
          <p><a href="${process.env.APP_URL}/parts/${part.id}">مشاهده جزئیات</a></p>
        `,
      });
    }

    logger.info(`Part created notification sent for: ${part.partNumber}`);
  }

  private async handleInventoryChanged(data: IInventoryChangedEventData): Promise<void> {
    const { partId, oldQuantity, newQuantity, reason } = data;
    
    // دریافت اطلاعات قطعه
    const part = await this.prisma.client.part.findUnique({
      where: { id: partId },
      include: { supplier: true }
    });

    if (!part) return;

    // تعیین نوع تغییر
    const changeType = newQuantity > oldQuantity ? 'افزایش' : 'کاهش';
    const changeAmount = Math.abs(newQuantity - oldQuantity);

    // اگر موجودی به زیر حد مجاز رسید
    if (newQuantity < part.minimumOrderQuantity && oldQuantity >= part.minimumOrderQuantity) {
      await this.sendLowStockAlert(part);
    }

    // اگر تغییر قابل توجه بود (بیش از 50%)
    if (changeAmount > part.minimumOrderQuantity * 2) {
      // اطلاع‌رسانی به تأمین‌کننده
      if (part.supplier?.email) {
        await this.notificationService.send({
          type: 'email',
          to: part.supplier.email,
          subject: '📦 تغییر عمده در موجودی',
          body: `
            <h2>تغییر موجودی قطعه ${part.partNumber}</h2>
            <p><strong>نوع تغییر:</strong> ${changeType}</p>
            <p><strong>مقدار تغییر:</strong> ${changeAmount}</p>
            <p><strong>موجودی قبلی:</strong> ${oldQuantity}</p>
            <p><strong>موجودی جدید:</strong> ${newQuantity}</p>
            <p><strong>دلیل:</strong> ${reason}</p>
          `,
        });
      }
    }

    // اطلاع‌رسانی داخلی برای تغییرات مهم
    if (changeAmount > 100) {
      await this.notificationService.send({
        type: 'email',
        to: process.env.INVENTORY_EMAIL || 'inventory@company.com',
        subject: '⚠️ تغییر عمده موجودی',
        body: `
          <h2>تغییر عمده در موجودی</h2>
          <p><strong>قطعه:</strong> ${part.partNumber}</p>
          <p><strong>سازنده:</strong> ${part.manufacturer}</p>
          <p><strong>تغییر:</strong> ${changeAmount} واحد (${changeType})</p>
          <p><strong>موجودی جدید:</strong> ${newQuantity}</p>
          <p><strong>دلیل:</strong> ${reason}</p>
        `,
      });
    }

    logger.info(`Inventory change notification sent for part: ${partId}`, {
      oldQuantity,
      newQuantity,
      changeType,
      reason
    });
  }

  private async handleLowStockAlert(data: any): Promise<void> {
    const { partId, stockQuantity, threshold } = data;
    
    const part = await this.prisma.client.part.findUnique({
      where: { id: partId },
      include: { supplier: true }
    });

    if (!part) return;

    await this.sendLowStockAlert(part, threshold);
  }

  private async sendLowStockAlert(part: any, threshold?: number): Promise<void> {
    const alertThreshold = threshold || part.minimumOrderQuantity;
    
    // ارسال به تیم خرید
    await this.notificationService.send({
      type: 'email',
      to: process.env.PURCHASE_EMAIL || 'purchase@company.com',
      subject: '⚠️ هشدار: موجودی کم',
      body: `
        <h2>هشدار موجودی کم</h2>
        <p><strong>قطعه:</strong> ${part.partNumber}</p>
        <p><strong>سازنده:</strong> ${part.manufacturer}</p>
        <p><strong>موجودی فعلی:</strong> ${part.stockQuantity}</p>
        <p><strong>حد مجاز:</strong> ${alertThreshold}</p>
        <p><strong>تأمین‌کننده:</strong> ${part.supplier?.name || 'نامشخص'}</p>
        <p><a href="${process.env.APP_URL}/parts/${part.id}/order">سفارش جدید</a></p>
      `,
    });

    // ارسال SMS در صورت فعال بودن
    if (process.env.TWILIO_PHONE_NUMBER) {
      await this.notificationService.send({
        type: 'sms',
        to: process.env.PURCHASE_PHONE || '',
        body: `هشدار: موجودی ${part.partNumber} به ${part.stockQuantity} رسید`,
      });
    }
  }

  private async handlePriceChanged(data: any): Promise<void> {
    const { partId, oldPrice, newPrice, changedBy } = data;
    
    const part = await this.prisma.client.part.findUnique({
      where: { id: partId }
    });

    if (!part) return;

    const priceChange = ((newPrice - oldPrice) / oldPrice) * 100;
    
    // اگر تغییر قیمت بیش از 20٪ بود، اطلاع‌رسانی کن
    if (Math.abs(priceChange) > 20) {
      await this.notificationService.send({
        type: 'email',
        to: process.env.SALES_EMAIL || 'sales@company.com',
        subject: '💰 تغییر قیمت قابل توجه',
        body: `
          <h2>تغییر قیمت ${part.partNumber}</h2>
          <p><strong>قیمت قبلی:</strong> ${oldPrice.toLocaleString()} ${part.currency}</p>
          <p><strong>قیمت جدید:</strong> ${newPrice.toLocaleString()} ${part.currency}</p>
          <p><strong>درصد تغییر:</strong> ${priceChange.toFixed(2)}%</p>
          <p><strong>تغییردهنده:</strong> ${changedBy}</p>
        `,
      });
    }
  }

  private async handleOrderCreated(data: any): Promise<void> {
    const { orderId, userId, total, products } = data;
    
    // اطلاع‌رسانی به کاربر
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId }
    });

    if (user) {
      await this.notificationService.send({
        type: 'email',
        to: user.email,
        subject: '✅ سفارش شما ثبت شد',
        body: `
          <h2>سفارش شماره ${orderId}</h2>
          <p>سفارش شما با موفقیت ثبت شد.</p>
          <p><strong>مبلغ کل:</strong> ${total.toLocaleString()} تومان</p>
          <p><strong>تعداد اقلام:</strong> ${products.length}</p>
          <p><a href="${process.env.APP_URL}/orders/${orderId}">پیگیری سفارش</a></p>
        `,
      });
    }
  }

  private async handleOrderShipped(data: any): Promise<void> {
    const { orderId, userId, trackingCode } = data;
    
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId }
    });

    if (user) {
      await this.notificationService.send({
        type: 'email',
        to: user.email,
        subject: '🚚 سفارش شما ارسال شد',
        body: `
          <h2>سفارش شماره ${orderId} ارسال شد</h2>
          <p>سفارش شما از انبار خارج و ارسال شده است.</p>
          <p><strong>کد رهگیری:</strong> ${trackingCode}</p>
          <p><a href="${process.env.TRACKING_URL}/${trackingCode}">پیگیری مرسوله</a></p>
        `,
      });
    }
  }

  async stop(): Promise<void> {
    logger.info('Notification consumer stopped');
  }
}