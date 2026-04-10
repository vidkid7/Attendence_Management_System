import rateLimit from 'express-rate-limit';
import { config } from '../config';
import { createAppError } from './errorHandler';

export const apiRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMinutes * 60 * 1000,
  max: config.rateLimit.maxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return (req as any).user?.id || req.ip || 'anonymous';
  },
  handler: (_req, _res, next) => {
    next(createAppError(
      'Too many requests. Please try again later.',
      429,
      'RATE_LIMIT_EXCEEDED',
    ));
  },
});

export const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: config.passwordReset.rateLimit,
  keyGenerator: (req) => req.body?.email || req.ip || 'anonymous',
  handler: (_req, _res, next) => {
    next(createAppError(
      'Too many password reset requests. Please try again later.',
      429,
      'RATE_LIMIT_EXCEEDED',
    ));
  },
});

export const authRateLimiter = rateLimit({
  windowMs: config.auth.lockoutWindowMinutes * 60 * 1000,
  max: config.auth.lockoutThreshold,
  keyGenerator: (req) => req.body?.username || req.ip || 'anonymous',
  handler: (_req, _res, next) => {
    next(createAppError(
      'Account temporarily locked due to repeated failed login attempts.',
      429,
      'ACCOUNT_LOCKED',
    ));
  },
});
