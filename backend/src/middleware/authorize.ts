import { Request, Response, NextFunction } from 'express';
import { createAppError } from './errorHandler';
import { logger } from '../utils/logger';

export type UserRole = 'Platform_Admin' | 'Municipality_Admin' | 'School_Admin' | 'Teacher_Admin' | 'Teacher' | 'Student' | 'Parent';

export interface AuthenticatedUser {
  id: string;
  tenantId: string | null;
  role: UserRole;
  schoolId: string | null;
  username: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      tenantSchema?: string;
    }
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(createAppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      logger.warn('Authorization failed', {
        userId: req.user.id,
        role: req.user.role,
        requiredRoles: allowedRoles,
        resource: req.originalUrl,
      });
      return next(createAppError('You do not have permission to access this resource', 403, 'INSUFFICIENT_PERMISSIONS'));
    }

    next();
  };
}

export function requireTenant(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) {
    return next(createAppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED'));
  }

  if (req.user.role === 'Platform_Admin') {
    return next(); // Platform admins are tenant-independent
  }

  if (!req.user.tenantId) {
    logger.error('Cross-tenant access attempt', {
      userId: req.user.id,
      resource: req.originalUrl,
    });
    return next(createAppError('Tenant context required', 403, 'TENANT_REQUIRED'));
  }

  req.tenantSchema = `tenant_${req.user.tenantId}`;
  next();
}

export function requireSchool(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) {
    return next(createAppError('Authentication required', 401, 'AUTHENTICATION_REQUIRED'));
  }

  if (['Platform_Admin', 'Municipality_Admin'].includes(req.user.role)) {
    return next();
  }

  if (!req.user.schoolId) {
    return next(createAppError('School context required', 403, 'SCHOOL_REQUIRED'));
  }

  next();
}
