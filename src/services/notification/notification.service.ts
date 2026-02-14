// src/services/notification/notification.service.ts
import nodemailer from 'nodemailer';
import twilio from 'twilio';
import { logger } from '@utils/logger';

export interface INotification {
  type: 'email' | 'sms' | 'push';
  to: string;
  subject?: string;
  body: string;
  data?: any;
}

export class NotificationService {
  private static instance: NotificationService;
  private emailTransporter: nodemailer.Transporter;
  private twilioClient: any;

  private constructor() {
    // تنظیم ایمیل
    this.emailTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });

    // تنظیم SMS (اختیاری)
    if (process.env.TWILIO_ACCOUNT_SID) {
      this.twilioClient = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );
    }
  }

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  async send(notification: INotification): Promise<void> {
    switch (notification.type) {
      case 'email':
        await this.sendEmail(notification);
        break;
      case 'sms':
        await this.sendSMS(notification);
        break;
      case 'push':
        await this.sendPush(notification);
        break;
    }
  }

  private async sendEmail(notification: INotification) {
    try {
      await this.emailTransporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: notification.to,
        subject: notification.subject,
        html: notification.body,
      });
      logger.info(`Email sent to ${notification.to}`);
    } catch (error) {
      logger.error('Failed to send email:', error);
      throw error;
    }
  }

  private async sendSMS(notification: INotification) {
    if (!this.twilioClient) return;

    try {
      await this.twilioClient.messages.create({
        body: notification.body,
        to: notification.to,
        from: process.env.TWILIO_PHONE_NUMBER,
      });
      logger.info(`SMS sent to ${notification.to}`);
    } catch (error) {
      logger.error('Failed to send SMS:', error);
      throw error;
    }
  }

  private async sendPush(notification: INotification) {
    // پیاده‌سازی Push Notification با Firebase یا OneSignal
  }

  // نوتیفیکیشن‌های خاص
  async notifyLowStock(part: any) {
    const message = `
      <h2>⚠️ هشدار موجودی کم</h2>
      <p>قطعه ${part.partNumber} (${part.manufacturer}) به موجودی کم رسیده است.</p>
      <p>موجودی فعلی: ${part.stockQuantity}</p>
      <p>حداقل موجودی مجاز: ${part.minimumOrderQuantity}</p>
    `;

    await this.send({
      type: 'email',
      to: 'inventory@company.com',
      subject: '⚠️ هشدار موجودی کم',
      body: message,
    });
  }
}