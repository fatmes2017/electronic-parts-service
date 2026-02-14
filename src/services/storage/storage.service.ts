// src/services/storage/storage.service.ts
import multer from 'multer';
import multerS3 from 'multer-s3';
import { S3Client } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '@utils/logger';

export class StorageService {
  private static instance: StorageService;
  private s3Client: S3Client;
  public upload: any;

  private constructor() {
    this.s3Client = new S3Client({
      region: process.env.AWS_REGION || 'me-south-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
      },
    });

    this.upload = multer({
      storage: multerS3({
        s3: this.s3Client,
        bucket: process.env.S3_BUCKET!,
        key: (req: any, file: any, cb: any) => {
          const ext = file.originalname.split('.').pop();
          const filename = `uploads/${uuidv4()}.${ext}`;
          cb(null, filename);
        },
        metadata: (req: any, file: any, cb: any) => {
          cb(null, { fieldName: file.fieldname });
        },
        contentType: multerS3.AUTO_CONTENT_TYPE,
      }),
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
      },
      fileFilter: (req: any, file: any, cb: any) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
        if (allowedTypes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error('فرمت فایل مجاز نیست'), false);
        }
      },
    });
  }

  static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  async deleteFile(key: string): Promise<void> {
    try {
      await this.s3Client.send(new DeleteObjectCommand({
        Bucket: process.env.S3_BUCKET!,
        Key: key,
      }));
      logger.info(`File deleted: ${key}`);
    } catch (error) {
      logger.error('Failed to delete file:', error);
      throw error;
    }
  }

  getFileUrl(key: string): string {
    return `https://${process.env.S3_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
  }
}