import { getDb } from '../config/database';
import { logger } from '../utils/logger';

interface AuditEntry {
  userId: string;
  tenantId?: string | null;
  action: string;
  entityType: string;
  entityId?: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

export class AuditService {
  async log(entry: AuditEntry): Promise<void> {
    try {
      const db = getDb();
      await db('audit_logs').insert({
        user_id: entry.userId,
        tenant_id: entry.tenantId || null,
        action: entry.action,
        entity_type: entry.entityType,
        entity_id: entry.entityId || null,
        old_values: entry.oldValues ? JSON.stringify(entry.oldValues) : null,
        new_values: entry.newValues ? JSON.stringify(entry.newValues) : null,
        ip_address: entry.ipAddress || null,
        user_agent: entry.userAgent || null,
        timestamp: new Date(),
      });
    } catch (error) {
      logger.error('Failed to create audit log entry', { entry, error });
    }
  }

  async logGlobal(entry: AuditEntry): Promise<void> {
    try {
      const db = getDb();
      await db('global_audit_logs').insert({
        user_id: entry.userId,
        tenant_id: entry.tenantId || null,
        action: entry.action,
        entity_type: entry.entityType,
        entity_id: entry.entityId || null,
        old_values: entry.oldValues ? JSON.stringify(entry.oldValues) : null,
        new_values: entry.newValues ? JSON.stringify(entry.newValues) : null,
        ip_address: entry.ipAddress || null,
        user_agent: entry.userAgent || null,
        timestamp: new Date(),
      });
    } catch (error) {
      logger.error('Failed to create global audit log entry', { entry, error });
    }
  }

  async getAuditLogs(filters: {
    tenantId?: string;
    userId?: string;
    entityType?: string;
    entityId?: string;
    startDate?: Date;
    endDate?: Date;
    page?: number;
    limit?: number;
  }): Promise<{ data: any[]; total: number }> {
    const db = getDb();
    let query = db('audit_logs');

    if (filters.tenantId) query = query.where('tenant_id', filters.tenantId);
    if (filters.userId) query = query.where('user_id', filters.userId);
    if (filters.entityType) query = query.where('entity_type', filters.entityType);
    if (filters.entityId) query = query.where('entity_id', filters.entityId);
    if (filters.startDate) query = query.where('timestamp', '>=', filters.startDate);
    if (filters.endDate) query = query.where('timestamp', '<=', filters.endDate);

    const page = filters.page || 1;
    const limit = filters.limit || 50;

    const [{ count }] = await query.clone().count('* as count');
    const data = await query
      .orderBy('timestamp', 'desc')
      .offset((page - 1) * limit)
      .limit(limit);

    return { data, total: parseInt(count as string) };
  }

  async getGlobalAuditLogs(filters: {
    startDate?: Date;
    endDate?: Date;
    page?: number;
    limit?: number;
  }): Promise<{ data: any[]; total: number }> {
    const db = getDb();
    let query = db('global_audit_logs');

    if (filters.startDate) query = query.where('timestamp', '>=', filters.startDate);
    if (filters.endDate) query = query.where('timestamp', '<=', filters.endDate);

    const page = filters.page || 1;
    const limit = filters.limit || 50;

    const [{ count }] = await query.clone().count('* as count');
    const data = await query
      .orderBy('timestamp', 'desc')
      .offset((page - 1) * limit)
      .limit(limit);

    return { data, total: parseInt(count as string) };
  }
}
