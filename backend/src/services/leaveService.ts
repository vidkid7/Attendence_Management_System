import { getDb } from '../config/database';
import { createAppError } from '../middleware/errorHandler';
import { AuditService } from './auditService';
import { NotificationService } from './notificationService';

export class LeaveService {
  private auditService = new AuditService();
  private notificationService = new NotificationService();

  async createLeaveRequest(data: {
    userId: string;
    startDate: string;
    endDate: string;
    reason: string;
    leaveType: string;
  }) {
    const db = getDb();

    // Validate dates
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (start > end) {
      throw createAppError('End date must be after start date', 400, 'INVALID_DATES');
    }

    // Check for overlapping leave
    const overlap = await db('leave_requests')
      .where({ user_id: data.userId })
      .whereIn('status', ['Pending', 'Approved'])
      .where('start_date', '<=', data.endDate)
      .where('end_date', '>=', data.startDate)
      .first();

    if (overlap) {
      throw createAppError('Overlapping leave request exists', 409, 'LEAVE_OVERLAP');
    }

    const [request] = await db('leave_requests')
      .insert({
        user_id: data.userId,
        start_date: data.startDate,
        end_date: data.endDate,
        reason: data.reason,
        leave_type: data.leaveType,
        status: 'Pending',
      })
      .returning('*');

    return request;
  }

  async approveLeave(requestId: string, approvedBy: string) {
    const db = getDb();
    const request = await db('leave_requests').where({ id: requestId }).first();
    if (!request) throw createAppError('Leave request not found', 404);
    if (request.status !== 'Pending') {
      throw createAppError('Leave request is not pending', 400, 'NOT_PENDING');
    }

    const [updated] = await db('leave_requests')
      .where({ id: requestId })
      .update({
        status: 'Approved',
        approved_by: approvedBy,
        approved_at: new Date(),
      })
      .returning('*');

    await this.auditService.log({
      userId: approvedBy,
      action: 'LEAVE_APPROVED',
      entityType: 'LeaveRequest',
      entityId: requestId,
    });

    await this.notificationService.notifyLeaveDecision(request.user_id, '', 'Approved');

    return updated;
  }

  async rejectLeave(requestId: string, rejectedBy: string, rejectionReason: string) {
    const db = getDb();
    const request = await db('leave_requests').where({ id: requestId }).first();
    if (!request) throw createAppError('Leave request not found', 404);
    if (request.status !== 'Pending') {
      throw createAppError('Leave request is not pending', 400, 'NOT_PENDING');
    }

    const [updated] = await db('leave_requests')
      .where({ id: requestId })
      .update({
        status: 'Rejected',
        approved_by: rejectedBy,
        approved_at: new Date(),
      })
      .returning('*');

    await this.auditService.log({
      userId: rejectedBy,
      action: 'LEAVE_REJECTED',
      entityType: 'LeaveRequest',
      entityId: requestId,
      newValues: { rejectionReason },
    });

    await this.notificationService.notifyLeaveDecision(request.user_id, '', 'Rejected');

    return updated;
  }

  async getLeaveRequests(filters: {
    userId?: string;
    schoolId?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const db = getDb();
    let query = db('leave_requests as lr')
      .join('users as u', 'lr.user_id', 'u.id')
      .select('lr.*', 'u.full_name', 'u.email');

    if (filters.userId) query = query.where('lr.user_id', filters.userId);
    if (filters.schoolId) query = query.where('u.school_id', filters.schoolId);
    if (filters.status) query = query.where('lr.status', filters.status);

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const countResult = await db('leave_requests as lr')
      .join('users as u', 'lr.user_id', 'u.id')
      .modify((qb) => {
        if (filters.userId) qb.where('lr.user_id', filters.userId);
        if (filters.schoolId) qb.where('u.school_id', filters.schoolId);
        if (filters.status) qb.where('lr.status', filters.status);
      })
      .count('* as count');

    const count = countResult[0]?.count || 0;

    const data = await query
      .orderBy('lr.created_at', 'desc')
      .offset((page - 1) * limit)
      .limit(limit);

    return { data, total: parseInt(count as string) };
  }

  async isOnLeave(userId: string, date: string): Promise<boolean> {
    const db = getDb();
    const leave = await db('leave_requests')
      .where({ user_id: userId, status: 'Approved' })
      .where('start_date', '<=', date)
      .where('end_date', '>=', date)
      .first();
    return !!leave;
  }
}
