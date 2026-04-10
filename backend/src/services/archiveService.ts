import { getDb } from '../config/database';
import { config } from '../config';
import { logger } from '../utils/logger';

export class ArchiveService {
  async archiveOldRecords(olderThanYears: number = 2) {
    const db = getDb();
    const cutoffDate = new Date();
    cutoffDate.setFullYear(cutoffDate.getFullYear() - olderThanYears);

    return db.transaction(async (trx) => {
      // Archive attendance records
      const attendanceRecords = await trx('attendance_records')
        .where('timestamp', '<', cutoffDate)
        .select('*');

      if (attendanceRecords.length > 0) {
        for (const record of attendanceRecords) {
          await trx('archives').insert({
            entity_type: 'AttendanceRecord',
            entity_id: record.id,
            data: JSON.stringify(record),
            archived_date: new Date(),
          });
        }

        const deleted = await trx('attendance_records')
          .where('timestamp', '<', cutoffDate)
          .delete();

        logger.info('Archived attendance records', { count: deleted });
      }

      // Archive old audit logs
      const auditLogs = await trx('audit_logs')
        .where('created_at', '<', cutoffDate)
        .select('*');

      if (auditLogs.length > 0) {
        for (const log of auditLogs) {
          await trx('archives').insert({
            entity_type: 'AuditLog',
            entity_id: log.id,
            data: JSON.stringify(log),
            archived_date: new Date(),
          });
        }

        await trx('audit_logs').where('created_at', '<', cutoffDate).delete();
        logger.info('Archived audit logs', { count: auditLogs.length });
      }

      return {
        attendanceRecords: attendanceRecords.length,
        auditLogs: auditLogs.length,
      };
    });
  }

  async getArchivedData(filters: {
    entityType?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) {
    const db = getDb();
    let query = db('archives');

    if (filters.entityType) query = query.where({ entity_type: filters.entityType });
    if (filters.startDate) query = query.where('archived_date', '>=', filters.startDate);
    if (filters.endDate) query = query.where('archived_date', '<=', filters.endDate);

    const page = filters.page || 1;
    const limit = filters.limit || 50;
    const [{ count }] = await query.clone().count('* as count');
    const data = await query
      .orderBy('archived_date', 'desc')
      .offset((page - 1) * limit)
      .limit(limit);

    return { data, total: parseInt(count as string) };
  }
}
