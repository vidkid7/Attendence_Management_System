import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export interface AppError extends Error {
  statusCode: number;
  code: string;
  details?: any[];
}

export function createAppError(
  message: string,
  statusCode: number,
  code: string,
  details?: any[],
): AppError {
  const error = new Error(message) as AppError;
  error.statusCode = statusCode;
  error.code = code;
  error.details = details;
  return error;
}

export function errorHandler(err: AppError | Error, req: Request, res: Response, _next: NextFunction) {
  const appError = err as AppError;
  const statusCode = appError.statusCode || 500;
  const code = appError.code || 'INTERNAL_ERROR';

  logger.error('Request error', {
    code,
    message: err.message,
    stack: err.stack,
    requestId: req.headers['x-request-id'],
    endpoint: req.originalUrl,
    method: req.method,
    userId: (req as any).user?.id,
  });

  if (statusCode >= 500) {
    return res.status(statusCode).json({
      error: {
        code,
        message: 'An error occurred while processing your request. Please try again.',
        requestId: req.headers['x-request-id'],
        timestamp: new Date().toISOString(),
      },
    });
  }

  return res.status(statusCode).json({
    error: {
      code,
      message: err.message,
      details: appError.details,
      requestId: req.headers['x-request-id'],
      timestamp: new Date().toISOString(),
    },
  });
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
      timestamp: new Date().toISOString(),
    },
  });
}
