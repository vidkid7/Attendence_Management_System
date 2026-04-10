import { getDb } from '../config/database';
import { createAppError } from '../middleware/errorHandler';
import { AuditService } from './auditService';

export class UserService {
  private auditService = new AuditService();

  async getUser(userId: string) {
    const db = getDb();
    const user = await db('users')
      .where({ id: userId })
      .select('id', 'email', 'full_name', 'role', 'tenant_id', 'school_id', 'phone', 'photo_url', 'is_active', 'created_at')
      .first();
    if (!user) throw createAppError('User not found', 404, 'USER_NOT_FOUND');
    return user;
  }

  async listUsers(filters: {
    tenantId?: string;
    schoolId?: string;
    role?: string;
    isActive?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const db = getDb();
    let query = db('users')
      .select('id', 'email', 'full_name', 'role', 'tenant_id', 'school_id', 'phone', 'is_active', 'created_at');

    if (filters.tenantId) query = query.where({ tenant_id: filters.tenantId });
    if (filters.schoolId) query = query.where({ school_id: filters.schoolId });
    if (filters.role) query = query.where({ role: filters.role });
    if (typeof filters.isActive === 'boolean') query = query.where({ is_active: filters.isActive });
    if (filters.search) query = query.where('full_name', 'ilike', `%${filters.search}%`);

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const [{ count }] = await query.clone().count('* as count');
    const data = await query.orderBy('full_name').offset((page - 1) * limit).limit(limit);

    return { data, total: parseInt(count as string), page, limit };
  }

  async updateProfile(userId: string, data: {
    fullName?: string;
    phone?: string;
    photoUrl?: string;
  }) {
    const db = getDb();
    const [user] = await db('users').where({ id: userId }).update({
      full_name: data.fullName,
      phone: data.phone,
      photo_url: data.photoUrl,
      updated_at: new Date(),
    }).returning('*');

    return user;
  }

  async updateUser(userId: string, data: Record<string, any>, updatedBy: string) {
    const db = getDb();
    const user = await db('users').where({ id: userId }).first();
    if (!user) throw createAppError('User not found', 404, 'USER_NOT_FOUND');

    const allowed = ['full_name', 'email', 'phone', 'role', 'school_id', 'is_active'];
    const updateData: Record<string, any> = {};
    for (const key of allowed) {
      if (data[key] !== undefined) updateData[key] = data[key];
    }
    updateData.updated_at = new Date();

    const [updated] = await db('users').where({ id: userId }).update(updateData).returning('*');

    await this.auditService.log({
      userId: updatedBy,
      action: 'USER_UPDATED',
      entityType: 'User',
      entityId: userId,
      oldValues: user,
      newValues: updateData,
    });

    return updated;
  }

  async deactivateUser(userId: string, deactivatedBy: string) {
    const db = getDb();
    await db('users').where({ id: userId }).update({ is_active: false });

    // Invalidate all sessions
    await db('sessions').where({ user_id: userId }).delete();

    await this.auditService.log({
      userId: deactivatedBy,
      action: 'USER_DEACTIVATED',
      entityType: 'User',
      entityId: userId,
    });
  }

  async reactivateUser(userId: string, reactivatedBy: string) {
    const db = getDb();
    await db('users').where({ id: userId }).update({ is_active: true });

    await this.auditService.log({
      userId: reactivatedBy,
      action: 'USER_REACTIVATED',
      entityType: 'User',
      entityId: userId,
    });
  }
}
