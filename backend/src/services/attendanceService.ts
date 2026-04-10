import crypto from 'crypto';
import { getDb } from '../config/database';
import { getRedis } from '../config/redis';
import { config } from '../config';
import { logger } from '../utils/logger';
import { createAppError } from '../middleware/errorHandler';
import { AuditService } from './auditService';

interface BiometricScan {
  deviceId: string;
  biometricData: string;
  timestamp: Date;
  sessionId?: string;
}

interface AttendanceRecord {
  id: string;
  userId: string;
  userType: 'Student' | 'Staff';
  sessionId: string;
  status: 'Present' | 'Late' | 'Absent';
  timestamp: Date;
  source: 'Biometric' | 'Manual' | 'OfflineSync';
  deviceId?: string;
  createdBy?: string;
  isFlagged: boolean;
}

interface SyncResult {
  total: number;
  success: number;
  failed: number;
  conflicts: number;
  details: Array<{ index: number; status: string; reason?: string }>;
}

export class AttendanceService {
  private auditService = new AuditService();

  async processScan(scan: BiometricScan): Promise<AttendanceRecord> {
    const db = getDb();

    // Validate timestamp not in future
    if (scan.timestamp > new Date()) {
      throw createAppError('Scan timestamp cannot be in the future', 400, 'INVALID_TIMESTAMP');
    }

    // Match biometric template
    const template = await this.matchBiometric(scan.biometricData);
    if (!template) {
      logger.warn('Unrecognized biometric scan', { deviceId: scan.deviceId });
      throw createAppError('Biometric data could not be matched', 404, 'BIOMETRIC_NOT_FOUND');
    }

    // Get user info
    const user = await db('users').where({ id: template.user_id }).first();
    const userType = user ? (user.role === 'Teacher_Admin' ? 'Staff' : 'Student') : 'Student';

    // Determine session
    const session = scan.sessionId
      ? await db('class_sessions').where({ id: scan.sessionId }).first()
      : await this.findActiveSession(scan.timestamp);

    if (!session) {
      throw createAppError('No active class session found for this timestamp', 400, 'NO_ACTIVE_SESSION');
    }

    // Check duplicate scan (5-minute window)
    const duplicateWindow = new Date(scan.timestamp.getTime() - config.attendance.duplicateScanWindow * 60 * 1000);
    const existingRecord = await db('attendance_records')
      .where({ user_id: template.user_id, session_id: session.id })
      .first();

    if (existingRecord) {
      const timeDiff = Math.abs(scan.timestamp.getTime() - new Date(existingRecord.timestamp).getTime());
      if (timeDiff < config.attendance.duplicateScanWindow * 60 * 1000) {
        logger.info('Duplicate scan ignored', { userId: template.user_id, sessionId: session.id });
        return existingRecord;
      }
      // Already has a record for this session
      return existingRecord;
    }

    // Determine attendance status
    const status = this.determineStatus(scan.timestamp, session);

    const [record] = await db('attendance_records').insert({
      user_id: template.user_id,
      user_type: userType,
      session_id: session.id,
      status,
      timestamp: scan.timestamp,
      source: 'Biometric',
      device_id: scan.deviceId,
      is_offline_sync: false,
    }).returning('*');

    // Invalidate cache
    const redis = getRedis();
    await redis.del(`dashboard:*`);

    await this.auditService.log({
      userId: template.user_id,
      action: 'ATTENDANCE_CREATED',
      entityType: 'AttendanceRecord',
      entityId: record.id,
      newValues: { status, source: 'Biometric' },
    });

    return record;
  }

  async createManualRecord(data: {
    userId: string;
    userType: 'Student' | 'Staff';
    sessionId: string;
    status: 'Present' | 'Late' | 'Absent';
    reason?: string;
  }, createdBy: string): Promise<AttendanceRecord> {
    const db = getDb();

    // Check existing record
    const existing = await db('attendance_records')
      .where({ user_id: data.userId, session_id: data.sessionId })
      .first();

    if (existing) {
      throw createAppError('Attendance record already exists for this session', 409, 'ATTENDANCE_CONFLICT');
    }

    // Validate session exists
    const session = await db('class_sessions').where({ id: data.sessionId }).first();
    if (!session) {
      throw createAppError('Class session not found', 404, 'SESSION_NOT_FOUND');
    }

    const [record] = await db('attendance_records').insert({
      user_id: data.userId,
      user_type: data.userType,
      session_id: data.sessionId,
      status: data.status,
      timestamp: new Date(),
      source: 'Manual',
      created_by: createdBy,
    }).returning('*');

    await this.auditService.log({
      userId: createdBy,
      action: 'ATTENDANCE_MANUAL_CREATE',
      entityType: 'AttendanceRecord',
      entityId: record.id,
      newValues: { status: data.status, reason: data.reason },
    });

    return record;
  }

  async updateRecord(
    recordId: string,
    update: { status: 'Present' | 'Late' | 'Absent'; reason: string },
    updatedBy: string,
    correctionWindowHours?: number,
  ): Promise<AttendanceRecord> {
    const db = getDb();
    const record = await db('attendance_records').where({ id: recordId }).first();

    if (!record) {
      throw createAppError('Attendance record not found', 404, 'RECORD_NOT_FOUND');
    }

    // Enforce correction window
    const windowHours = correctionWindowHours || config.attendance.defaultCorrectionWindow;
    const windowEnd = new Date(record.created_at);
    windowEnd.setHours(windowEnd.getHours() + windowHours);

    if (new Date() > windowEnd) {
      throw createAppError('Correction window has expired', 403, 'CORRECTION_WINDOW_EXPIRED');
    }

    // Prevent deletion (only update)
    const oldValues = { status: record.status };

    const [updated] = await db('attendance_records')
      .where({ id: recordId })
      .update({
        status: update.status,
        modified_at: new Date(),
        modified_by: updatedBy,
        modification_reason: update.reason,
      })
      .returning('*');

    await this.auditService.log({
      userId: updatedBy,
      action: 'ATTENDANCE_UPDATED',
      entityType: 'AttendanceRecord',
      entityId: recordId,
      oldValues,
      newValues: { status: update.status, reason: update.reason },
    });

    return updated;
  }

  async syncOfflineScans(deviceId: string, scans: BiometricScan[]): Promise<SyncResult> {
    const db = getDb();
    const result: SyncResult = { total: scans.length, success: 0, failed: 0, conflicts: 0, details: [] };

    // Sort by timestamp chronologically
    const sortedScans = [...scans].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    await db.transaction(async (trx) => {
      for (let i = 0; i < sortedScans.length; i++) {
        const scan = sortedScans[i];
        try {
          // Validate timestamp not in future
          if (new Date(scan.timestamp) > new Date()) {
            result.failed++;
            result.details.push({ index: i, status: 'failed', reason: 'Future timestamp' });
            continue;
          }

          const template = await this.matchBiometric(scan.biometricData);
          if (!template) {
            result.failed++;
            result.details.push({ index: i, status: 'failed', reason: 'Unrecognized biometric' });
            continue;
          }

          const session = scan.sessionId
            ? await trx('class_sessions').where({ id: scan.sessionId }).first()
            : await this.findActiveSession(new Date(scan.timestamp));

          if (!session) {
            result.failed++;
            result.details.push({ index: i, status: 'failed', reason: 'No matching session' });
            continue;
          }

          // Check for conflict
          const existing = await trx('attendance_records')
            .where({ user_id: template.user_id, session_id: session.id })
            .first();

          if (existing) {
            // Conflict resolution: keep earliest
            if (new Date(scan.timestamp) < new Date(existing.timestamp)) {
              await trx('attendance_records').where({ id: existing.id }).update({
                timestamp: scan.timestamp,
                source: 'OfflineSync',
                device_id: deviceId,
                is_offline_sync: true,
                status: this.determineStatus(new Date(scan.timestamp), session),
              });
              result.conflicts++;
              result.details.push({ index: i, status: 'conflict_resolved', reason: 'Kept earlier timestamp' });
            } else {
              result.conflicts++;
              result.details.push({ index: i, status: 'conflict_skipped', reason: 'Existing record is earlier' });
            }
            continue;
          }

          const status = this.determineStatus(new Date(scan.timestamp), session);

          // Check if beyond correction window and flag
          const windowEnd = new Date(session.start_time);
          windowEnd.setHours(windowEnd.getHours() + config.attendance.defaultCorrectionWindow);
          const isFlagged = new Date() > windowEnd;

          await trx('attendance_records').insert({
            user_id: template.user_id,
            user_type: 'Student',
            session_id: session.id,
            status,
            timestamp: scan.timestamp,
            source: 'OfflineSync',
            device_id: deviceId,
            is_offline_sync: true,
            is_flagged: isFlagged,
          });

          result.success++;
          result.details.push({ index: i, status: 'success' });
        } catch (error: any) {
          result.failed++;
          result.details.push({ index: i, status: 'failed', reason: error.message });
        }
      }
    });

    await this.auditService.log({
      userId: 'system',
      action: 'OFFLINE_SYNC',
      entityType: 'Device',
      entityId: deviceId,
      newValues: { total: result.total, success: result.success, failed: result.failed, conflicts: result.conflicts },
    });

    return result;
  }

  async getAttendanceHistory(filters: {
    userId?: string;
    sessionId?: string;
    schoolId?: string;
    classId?: string;
    sectionId?: string;
    startDate?: Date;
    endDate?: Date;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: any[]; total: number }> {
    const db = getDb();
    let query = db('attendance_records as ar')
      .leftJoin('class_sessions as cs', 'ar.session_id', 'cs.id')
      .leftJoin('sections as s', 'cs.section_id', 's.id')
      .leftJoin('classes as c', 's.class_id', 'c.id');

    if (filters.userId) query = query.where('ar.user_id', filters.userId);
    if (filters.sessionId) query = query.where('ar.session_id', filters.sessionId);
    if (filters.classId) query = query.where('c.id', filters.classId);
    if (filters.sectionId) query = query.where('s.id', filters.sectionId);
    if (filters.startDate) query = query.where('ar.timestamp', '>=', filters.startDate);
    if (filters.endDate) query = query.where('ar.timestamp', '<=', filters.endDate);
    if (filters.status) query = query.where('ar.status', filters.status);

    const page = filters.page || 1;
    const limit = filters.limit || 50;

    const [{ count }] = await query.clone().count('* as count');
    const data = await query
      .select('ar.*', 'cs.start_time as session_start', 'cs.end_time as session_end')
      .orderBy('ar.timestamp', 'desc')
      .offset((page - 1) * limit)
      .limit(limit);

    return { data, total: parseInt(count as string) };
  }

  determineStatus(
    scanTimestamp: Date,
    session: { start_time: Date; late_threshold_minutes: number; absent_threshold_minutes: number; grace_period_minutes?: number },
  ): 'Present' | 'Late' | 'Absent' {
    const startTime = new Date(session.start_time);
    const minutesAfterStart = (scanTimestamp.getTime() - startTime.getTime()) / (60 * 1000);

    if (minutesAfterStart < session.late_threshold_minutes) {
      return 'Present';
    } else if (minutesAfterStart < session.absent_threshold_minutes) {
      return 'Late';
    }
    return 'Absent';
  }

  private async matchBiometric(encryptedData: string): Promise<any> {
    const db = getDb();
    // In production, this would decrypt and compare templates
    // For now, we look up by encrypted template match
    const template = await db('biometric_templates')
      .where({ encrypted_template: encryptedData })
      .first();
    return template;
  }

  private async findActiveSession(timestamp: Date): Promise<any> {
    const db = getDb();
    return db('class_sessions')
      .where('start_time', '<=', timestamp)
      .where('end_time', '>=', timestamp)
      .where({ is_active: true })
      .first();
  }
}
