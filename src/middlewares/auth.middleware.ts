// src/middlewares/auth.middleware.ts
import { Request, Response, NextFunction } from 'express';
import { AuthService } from '@services/auth/auth.service';
import { logger } from '@utils/logger';
import { GraphQLError } from 'graphql';

export interface AuthRequest extends Request {
  user?: any;
}

export const authMiddleware = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      req.user = null;
      return next();
    }

    const authService = AuthService.getInstance();
    const user = await authService.authenticate(token);

    req.user = user;
    next();
  } catch (error) {
    logger.error('Auth middleware error:', error);
    req.user = null;
    next();
  }
};

export const requireAuth = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'احراز هویت الزامی است'
    });
  }
  next();
};

export const requirePermission = (permission: string) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'احراز هویت الزامی است'
      });
    }

    const authService = AuthService.getInstance();
    const hasPermission = await authService.checkPermission(req.user.userId, permission);

    if (!hasPermission) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'دسترسی غیرمجاز'
      });
    }

    next();
  };
};