import { getDb } from '../config/database';
import { getRedis } from '../config/redis';
import { logger } from '../utils/logger';
import { AuditService } from './auditService';
import { createAppError } from '../middleware/errorHandler';

export class NotificationService {
  private auditService = new AuditService();

  async createNotification(data: {
    userId: string;
    type: string;
    title: string;
    message: string;
    severity?: 'Info' | 'Warning' | 'Error';
    actionUrl?: string;
  }) {
    const db = getDb();
    const [notification] = await db('notifications')
      .insert({
        user_id: data.userId,
        type: data.type,
        title: data.title,
        message: data.message,
        severity: data.severity || 'Info',
        action_url: data.actionUrl,
      })
      .returning('*');

    // Push via Redis pub/sub for WebSocket
    const redis = getRedis();
    await redis.publish(`notification:${data.userId}`, JSON.stringify(notification));

    return notification;
  }

  async getUserNotifications(
    userId: string,
    filters: {
      isRead?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    const db = getDb();
    let baseQuery = db('notifications').where('user_id', userId);

    if (typeof filters.isRead === 'boolean') {
      baseQuery = baseQuery.where('is_read', filters.isRead);
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const countResult = await baseQuery.clone().count('* as count');
    const count = countResult[0]?.count || 0;

    const data = await baseQuery
      .orderBy('created_at', 'desc')
      .offset((page - 1) * limit)
      .limit(limit);

    return { data, total: parseInt(count as string) };
  }

  async markAsRead(notificationId: string, userId: string) {
    const db = getDb();
    await db('notifications')
      .where({ id: notificationId, user_id: userId })
      .update({ is_read: true });
  }

  async updatePreferences(userId: string, preferences: Record<string, boolean>) {
    const db = getDb();
    await db('users')
      .where({ id: userId })
      .update({
        notification_preferences: JSON.stringify(preferences),
      });
  }

  // Alert triggers
  async alertLowAttendance(schoolId: string, studentId: string, percentage: number) {
    const db = getDb();
    const admins = await db('users').where({
      school_id: schoolId,
      role: 'School_Admin',
      is_active: true,
    });

    for (const admin of admins) {
      await this.createNotification({
        userId: admin.id,
        type: 'LowAttendance',
        title: 'Low Attendance Alert',
        message: `Student attendance has dropped below threshold: ${percentage}%`,
        severity: 'Warning',
      });
    }
  }

  async alertDeviceOffline(schoolId: string, deviceId: string, deviceLocation: string) {
    const db = getDb();
    const admins = await db('users')
      .whereIn('role', ['School_Admin', 'Municipality_Admin'])
      .where({ is_active: true });

    for (const admin of admins) {
      await this.createNotification({
        userId: admin.id,
        type: 'DeviceOffline',
        title: 'Device Offline Alert',
        message: `Fingerprint device at ${deviceLocation} has been offline for more than 10 minutes`,
        severity: 'Error',
      });
    }
  }

  async alertAttendanceCorrection(schoolAdminId: string, teacherId: string, recordId: string) {
    await this.createNotification({
      userId: schoolAdminId,
      type: 'AttendanceCorrection',
      title: 'Attendance Correction Made',
      message: `A teacher has manually corrected an attendance record`,
      severity: 'Info',
    });
  }

  async notifyLeaveDecision(requesterId: string, teacherAdminId: string, status: string) {
    await this.createNotification({
      userId: requesterId,
      type: 'LeaveDecision',
      title: `Leave Request ${status}`,
      message: `Your leave request has been ${status.toLowerCase()}.`,
      severity: status === 'Approved' ? 'Info' : 'Warning',
    });

    if (teacherAdminId) {
      await this.createNotification({
        userId: teacherAdminId,
        type: 'LeaveDecision',
        title: `Leave Request ${status}`,
        message: `A leave request in your class has been ${status.toLowerCase()}.`,
        severity: 'Info',
      });
    }
  }
}
