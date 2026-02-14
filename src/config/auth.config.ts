// src/config/auth.config.ts
export interface IAuthConfig {
  jwtSecret: string;
  jwtExpiresIn: string;
  refreshTokenSecret: string;
  refreshTokenExpiresIn: string;
  bcryptRounds: number;
  sessionTimeout: number;
  maxLoginAttempts: number;
  lockTime: number;
}

export const authConfig: IAuthConfig = {
  jwtSecret: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  refreshTokenSecret: process.env.REFRESH_TOKEN_SECRET || 'refresh-secret-key-change-in-production',
  refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
  bcryptRounds: 10,
  sessionTimeout: 30 * 60 * 1000, // 30 دقیقه
  maxLoginAttempts: 5,
  lockTime: 15 * 60 * 1000 // 15 دقیقه
};