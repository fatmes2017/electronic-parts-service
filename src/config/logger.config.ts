// src/config/logger.config.ts
import winston from 'winston';
import path from 'path';

// سطح‌های لاگ
export const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// رنگ‌های لاگ
export const logColors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

// اضافه کردن رنگ به وینستون
winston.addColors(logColors);

// فرمت لاگ
export const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) => `${info.timestamp} ${info.level}: ${info.message}`,
  ),
);

// فرمت JSON برای فایل‌ها
export const jsonFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.json(),
);

// تنظیمات ترنسپورت‌های مختلف
export const consoleTransport = new winston.transports.Console({
  format: logFormat,
  level: process.env.NODE_ENV === 'development' ? 'debug' : 'info',
});

// تنظیمات چرخش فایل لاگ
export const createFileTransport = (filename: string, level: string = 'info') => {
  return new winston.transports.File({
    filename: path.join('logs', filename),
    level,
    format: jsonFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
    tailable: true,
  });
};

// تنظیمات پیش‌فرض
export const loggerConfig = {
  level: process.env.LOG_LEVEL || 'info',
  silent: process.env.NODE_ENV === 'test',
  exitOnError: false,
  
  // ترنسپورت‌های پیش‌فرض
  transports: [
    consoleTransport,
    createFileTransport('error.log', 'error'),
    createFileTransport('combined.log'),
  ],
  
  // استثناها
  exceptionHandlers: [
    consoleTransport,
    createFileTransport('exceptions.log'),
  ],
  
  rejectionHandlers: [
    consoleTransport,
    createFileTransport('rejections.log'),
  ],
};

// تنظیمات برای محیط‌های مختلف
export const environmentConfigs = {
  development: {
    level: 'debug',
    transports: [consoleTransport, createFileTransport('dev.log')],
  },
  
  test: {
    level: 'error',
    silent: true,
    transports: [createFileTransport('test.log')],
  },
  
  production: {
    level: 'info',
    transports: [
      createFileTransport('errors.log', 'error'),
      createFileTransport('app.log'),
    ],
  },
};

// تنظیمات فرمت‌های مختلف
export const formats = {
  simple: winston.format.simple(),
  json: winston.format.json(),
  pretty: winston.format.prettyPrint(),
  
  custom: (options: any) => {
    return winston.format.printf((info) => {
      const { timestamp, level, message, ...meta } = info;
      const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
      return `${timestamp} [${level}]: ${message} ${metaStr}`;
    });
  },
};

// تنظیمات ماسک کردن اطلاعات حساس
export const sensitiveFields = [
  'password',
  'token',
  'authorization',
  'cookie',
  'secret',
];

export const maskSensitiveData = (data: any): any => {
  if (!data) return data;
  
  if (typeof data === 'object') {
    const masked = { ...data };
    for (const field of sensitiveFields) {
      if (masked[field]) {
        masked[field] = '***MASKED***';
      }
    }
    return masked;
  }
  
  return data;
};

// تنظیمات لاگ درخواست‌های HTTP
export const httpLoggerConfig = {
  skip: (req: any, res: any) => {
    return res.statusCode < 400; // فقط خطاها را لاگ کن
  },
  
  format: (tokens: any, req: any, res: any) => {
    return JSON.stringify({
      method: tokens.method(req, res),
      url: tokens.url(req, res),
      status: tokens.status(req, res),
      responseTime: tokens['response-time'](req, res),
      contentLength: tokens.res(req, res, 'content-length'),
      userAgent: tokens['user-agent'](req, res),
      ip: req.ip || req.connection.remoteAddress,
      timestamp: new Date().toISOString(),
    });
  },
};