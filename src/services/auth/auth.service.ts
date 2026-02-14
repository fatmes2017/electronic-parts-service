// src/services/auth/auth.service.ts
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { PrismaService } from '@services/prisma/prisma.service';
import { RedisService } from '@services/redis/redis.service';
import { authConfig } from '@config/auth.config';
import { 
  IUser, 
  IUserCreateInput, 
  ILoginInput, 
  IAuthPayload,
  IJwtPayload 
} from '@types/auth.types';
import { ROLE_PERMISSIONS } from '@types/permissions.types';
import { logger } from '@utils/logger';
import { GraphQLError } from 'graphql';
import { v4 as uuidv4 } from 'uuid';

export class AuthService {
  private static instance: AuthService;
  private prisma: PrismaService;
  private redis: RedisService;

  private constructor() {
    this.prisma = PrismaService.getInstance();
    this.redis = RedisService.getInstance();
  }

  static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  // ثبت‌نام کاربر جدید
  async register(input: IUserCreateInput): Promise<IAuthPayload> {
    try {
      // بررسی تکراری نبودن ایمیل و نام کاربری
      const existingUser = await this.prisma.client.user.findFirst({
        where: {
          OR: [
            { email: input.email },
            { username: input.username }
          ]
        }
      });

      if (existingUser) {
        throw new GraphQLError('ایمیل یا نام کاربری قبلاً ثبت شده است', {
          extensions: { code: 'USER_ALREADY_EXISTS' }
        });
      }

      // هش کردن رمز عبور
      const hashedPassword = await bcrypt.hash(input.password, authConfig.bcryptRounds);

      // ایجاد کاربر
      const user = await this.prisma.client.user.create({
        data: {
          email: input.email,
          username: input.username,
          password: hashedPassword,
          role: input.role || 'VIEWER',
          permissions: ROLE_PERMISSIONS[input.role || 'VIEWER'],
        }
      }) as unknown as IUser;

      // تولید توکن‌ها
      return await this.generateAuthTokens(user);
    } catch (error) {
      logger.error('Registration error:', error);
      throw error;
    }
  }

  // ورود کاربر
  async login(input: ILoginInput): Promise<IAuthPayload> {
    try {
      // پیدا کردن کاربر
      const user = await this.prisma.client.user.findFirst({
        where: {
          OR: [
            { email: input.username },
            { username: input.username }
          ]
        }
      }) as unknown as IUser;

      if (!user) {
        throw new GraphQLError('نام کاربری یا رمز عبور اشتباه است', {
          extensions: { code: 'INVALID_CREDENTIALS' }
        });
      }

      // بررسی قفل بودن حساب
      if (user.lockUntil && user.lockUntil > new Date()) {
        throw new GraphQLError(
          `حساب کاربری قفل شده است. ${Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000)} دقیقه دیگر تلاش کنید`,
          { extensions: { code: 'ACCOUNT_LOCKED' } }
        );
      }

      // بررسی رمز عبور
      const isValidPassword = await bcrypt.compare(input.password, user.password);
      
      if (!isValidPassword) {
        // افزایش تعداد تلاش‌های ناموفق
        await this.handleFailedLogin(user.id);
        throw new GraphQLError('نام کاربری یا رمز عبور اشتباه است', {
          extensions: { code: 'INVALID_CREDENTIALS' }
        });
      }

      // بازنشانی تلاش‌های ناموفق
      await this.prisma.client.user.update({
        where: { id: user.id },
        data: {
          loginAttempts: 0,
          lockUntil: null,
          lastLogin: new Date(),
        }
      });

      // تولید توکن‌ها
      return await this.generateAuthTokens(user);
    } catch (error) {
      logger.error('Login error:', error);
      throw error;
    }
  }

  // مدیریت تلاش‌های ناموفق ورود
  private async handleFailedLogin(userId: string): Promise<void> {
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId }
    }) as unknown as IUser;

    const newAttempts = (user.loginAttempts || 0) + 1;
    
    if (newAttempts >= authConfig.maxLoginAttempts) {
      // قفل کردن حساب
      await this.prisma.client.user.update({
        where: { id: userId },
        data: {
          loginAttempts: newAttempts,
          lockUntil: new Date(Date.now() + authConfig.lockTime),
        }
      });
    } else {
      // فقط افزایش تعداد تلاش‌ها
      await this.prisma.client.user.update({
        where: { id: userId },
        data: {
          loginAttempts: newAttempts,
        }
      });
    }
  }

  // تولید توکن‌های JWT
  private async generateAuthTokens(user: IUser): Promise<IAuthPayload> {
    const payload: IJwtPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      permissions: user.permissions,
    };

    // توکن دسترسی
    const token = jwt.sign(payload, authConfig.jwtSecret, {
      expiresIn: authConfig.jwtExpiresIn,
    });

    // توکن بازخوانی
    const refreshToken = jwt.sign(
      { userId: user.id },
      authConfig.refreshTokenSecret,
      { expiresIn: authConfig.refreshTokenExpiresIn }
    );

    // ذخیره توکن بازخوانی در Redis
    await this.redis.set(
      `refresh:${refreshToken}`,
      { userId: user.id, valid: true },
      7 * 24 * 60 * 60 // 7 روز
    );

    return {
      token,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
        permissions: user.permissions,
      },
      expiresIn: this.getTokenExpiration(token),
    };
  }

  // بازخوانی توکن
  async refreshToken(refreshToken: string): Promise<IAuthPayload> {
    try {
      // بررسی وجود توکن در Redis
      const cached = await this.redis.get(`refresh:${refreshToken}`);
      if (!cached || !cached.valid) {
        throw new GraphQLError('توکن نامعتبر است', {
          extensions: { code: 'INVALID_REFRESH_TOKEN' }
        });
      }

      // بررسی صحت توکن
      const decoded = jwt.verify(refreshToken, authConfig.refreshTokenSecret) as { userId: string };

      // پیدا کردن کاربر
      const user = await this.prisma.client.user.findUnique({
        where: { id: decoded.userId }
      }) as unknown as IUser;

      if (!user || !user.isActive) {
        throw new GraphQLError('کاربر یافت نشد یا غیرفعال است', {
          extensions: { code: 'USER_NOT_FOUND' }
        });
      }

      // حذف توکن قدیمی
      await this.redis.del(`refresh:${refreshToken}`);

      // تولید توکن‌های جدید
      return await this.generateAuthTokens(user);
    } catch (error) {
      logger.error('Refresh token error:', error);
      throw new GraphQLError('توکن نامعتبر است', {
        extensions: { code: 'INVALID_REFRESH_TOKEN' }
      });
    }
  }

  // خروج از حساب
  async logout(refreshToken: string): Promise<boolean> {
    await this.redis.del(`refresh:${refreshToken}`);
    return true;
  }

  // احراز هویت توکن
  async authenticate(token: string): Promise<IJwtPayload | null> {
    try {
      // بررسی لیست سیاه (برای توکن‌های باطل شده)
      const isBlacklisted = await this.redis.get(`blacklist:${token}`);
      if (isBlacklisted) {
        return null;
      }

      const decoded = jwt.verify(token, authConfig.jwtSecret) as IJwtPayload;
      
      // بررسی فعال بودن کاربر
      const user = await this.prisma.client.user.findUnique({
        where: { id: decoded.userId }
      });

      if (!user || !(user as any).isActive) {
        return null;
      }

      return decoded;
    } catch (error) {
      return null;
    }
  }

  // باطل کردن توکن (برای خروج از حساب)
  async invalidateToken(token: string): Promise<void> {
    const decoded = jwt.decode(token) as IJwtPayload;
    if (decoded && decoded.exp) {
      const ttl = decoded.exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) {
        await this.redis.set(`blacklist:${token}`, true, ttl);
      }
    }
  }

  // بررسی دسترسی
  async checkPermission(userId: string, requiredPermission: string): Promise<boolean> {
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId }
    }) as unknown as IUser;

    if (!user) return false;
    if (user.role === 'ADMIN') return true;

    return user.permissions.includes(requiredPermission);
  }

  private getTokenExpiration(token: string): number {
    const decoded = jwt.decode(token) as { exp: number };
    return decoded.exp - Math.floor(Date.now() / 1000);
  }
}