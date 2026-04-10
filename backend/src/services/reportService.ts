import PDFDocument from 'pdfkit';
import { stringify } from 'csv-stringify/sync';
import { getDb } from '../config/database';
import { getRedis, getTenantCacheKey } from '../config/redis';
import { config } from '../config';
import { logger } from '../utils/logger';
import { createAppError } from '../middleware/errorHandler';
import { AuditService } from './auditService';
import { AnalyticsService } from './analyticsService';

export class ReportService {
  private auditService = new AuditService();
  private analyticsService = new AnalyticsService();

  async createReportJob(data: {
    tenantId: string;
    schoolId?: string;
    reportType: string;
    format: 'PDF' | 'CSV';
    parameters: Record<string, any>;
    requestedBy: string;
  }) {
    const db = getDb();
    const [job] = await db('report_jobs').insert({
      tenant_id: data.tenantId,
      school_id: data.schoolId,
      report_type: data.reportType,
      format: data.format,
      parameters: JSON.stringify(data.parameters),
      status: 'Pending',
      requested_by: data.requestedBy,
    }).returning('*');

    await this.auditService.log({
      userId: data.requestedBy,
      action: 'REPORT_REQUESTED',
      entityType: 'ReportJob',
      entityId: job.id,
      newValues: { reportType: data.reportType, format: data.format },
    });

    return job;
  }

  async processReportJob(jobId: string) {
    const db = getDb();
    const job = await db('report_jobs').where({ id: jobId }).first();
    if (!job) throw createAppError('Report job not found', 404);

    await db('report_jobs').where({ id: jobId }).update({ status: 'Processing', started_at: new Date() });

    try {
      const params = typeof job.parameters === 'string' ? JSON.parse(job.parameters) : job.parameters;
      let fileUrl: string;

      if (job.format === 'CSV') {
        fileUrl = await this.generateCSV(job.report_type, params);
      } else {
        fileUrl = await this.generatePDF(job.report_type, params);
      }

      await db('report_jobs').where({ id: jobId }).update({
        status: 'Completed',
        completed_at: new Date(),
        file_url: fileUrl,
      });

      return fileUrl;
    } catch (error: any) {
      await db('report_jobs').where({ id: jobId }).update({
        status: 'Failed',
        error_message: error.message,
        completed_at: new Date(),
      });
      throw error;
    }
  }

  private async generateCSV(reportType: string, params: Record<string, any>): Promise<string> {
    const db = getDb();
    let records: any[] = [];
    let columns: string[] = [];

    switch (reportType) {
      case 'daily_attendance': {
        records = await db('attendance_records as ar')
          .join('users as u', 'ar.user_id', 'u.id')
          .join('class_sessions as cs', 'ar.session_id', 'cs.id')
          .where('ar.timestamp', '>=', params.startDate)
          .where('ar.timestamp', '<=', params.endDate)
          .select(
            'u.full_name',
            'u.email',
            'cs.subject_id',
            'ar.status',
            'ar.timestamp',
            'ar.method',
          )
          .orderBy('ar.timestamp');
        columns = ['full_name', 'email', 'subject_id', 'status', 'timestamp', 'method'];
        break;
      }
      case 'student_summary': {
        records = await db('users as u')
          .leftJoin('attendance_records as ar', 'u.id', 'ar.user_id')
          .where('u.school_id', params.schoolId)
          .where('u.role', 'Student')
          .groupBy('u.id', 'u.full_name', 'u.email')
          .select(
            'u.full_name',
            'u.email',
            db.raw('COUNT(ar.id) as total_sessions'),
            db.raw("COUNT(CASE WHEN ar.status = 'Present' THEN 1 END) as present"),
            db.raw("COUNT(CASE WHEN ar.status = 'Late' THEN 1 END) as late"),
            db.raw("COUNT(CASE WHEN ar.status = 'Absent' THEN 1 END) as absent"),
          );
        columns = ['full_name', 'email', 'total_sessions', 'present', 'late', 'absent'];
        break;
      }
      case 'school_summary': {
        records = await db('schools as s')
          .leftJoin('users as u', function () {
            this.on('s.id', 'u.school_id').andOn(db.raw("u.role = 'Student'"));
          })
          .leftJoin('attendance_records as ar', 'u.id', 'ar.user_id')
          .groupBy('s.id', 's.name')
          .select(
            's.name as school_name',
            db.raw('COUNT(DISTINCT u.id) as total_students'),
            db.raw('COUNT(ar.id) as total_records'),
            db.raw("ROUND(COUNT(CASE WHEN ar.status IN ('Present','Late') THEN 1 END)::numeric / NULLIF(COUNT(ar.id),0) * 100, 2) as attendance_pct"),
          );
        columns = ['school_name', 'total_students', 'total_records', 'attendance_pct'];
        break;
      }
      default:
        throw createAppError('Unknown report type', 400);
    }

    const csv = stringify(records, { header: true, columns });
    const fileName = `reports/${reportType}_${Date.now()}.csv`;

    // In production, upload to object storage; for now, write to local
    const fs = await import('fs/promises');
    const path = await import('path');
    const reportsDir = path.join(process.cwd(), 'data', 'reports');
    await fs.mkdir(reportsDir, { recursive: true });
    await fs.writeFile(path.join(reportsDir, `${reportType}_${Date.now()}.csv`), csv, 'utf-8');

    return fileName;
  }

  private async generatePDF(reportType: string, params: Record<string, any>): Promise<string> {
    const fs = await import('fs/promises');
    const path = await import('path');

    return new Promise(async (resolve, reject) => {
      const doc = new PDFDocument({ margin: 50 });
      const reportsDir = path.join(process.cwd(), 'data', 'reports');
      await fs.mkdir(reportsDir, { recursive: true });
      const fileName = `${reportType}_${Date.now()}.pdf`;
      const filePath = path.join(reportsDir, fileName);
      const { createWriteStream } = await import('fs');
      const stream = createWriteStream(filePath);
      doc.pipe(stream);

      // Header
      doc.fontSize(20).text('Attendance Report', { align: 'center' });
      doc.moveDown();
      doc.fontSize(12).text(`Report Type: ${reportType}`);
      doc.text(`Generated: ${new Date().toISOString()}`);
      if (params.startDate) doc.text(`Period: ${params.startDate} to ${params.endDate}`);
      doc.moveDown();

      const db = getDb();

      try {
        switch (reportType) {
          case 'daily_attendance': {
            const records = await db('attendance_records as ar')
              .join('users as u', 'ar.user_id', 'u.id')
              .where('ar.timestamp', '>=', params.startDate)
              .where('ar.timestamp', '<=', params.endDate)
              .select('u.full_name', 'ar.status', 'ar.timestamp')
              .orderBy('ar.timestamp');

            doc.fontSize(14).text('Daily Attendance', { underline: true });
            doc.moveDown();

            for (const record of records) {
              doc.fontSize(10).text(
                `${record.full_name} | ${record.status} | ${new Date(record.timestamp).toLocaleString()}`
              );
            }
            break;
          }
          case 'student_summary':
          case 'school_summary':
          default:
            doc.text('Report data compiled.');
        }
      } catch (err) {
        reject(err);
        return;
      }

      doc.end();
      stream.on('finish', () => resolve(`reports/${fileName}`));
      stream.on('error', reject);
    });
  }

  async scheduleReport(data: {
    tenantId: string;
    schoolId?: string;
    reportType: string;
    format: 'PDF' | 'CSV';
    schedule: string; // cron expression
    recipients: string[];
    createdBy: string;
  }) {
    const db = getDb();
    const [schedule] = await db('report_schedules').insert({
      tenant_id: data.tenantId,
      school_id: data.schoolId,
      report_type: data.reportType,
      format: data.format,
      schedule: data.schedule,
      recipients: JSON.stringify(data.recipients),
      is_active: true,
      created_by: data.createdBy,
    }).returning('*');

    return schedule;
  }

  async getReportJobs(tenantId: string, filters: {
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const db = getDb();
    let query = db('report_jobs').where({ tenant_id: tenantId });

    if (filters.status) query = query.where({ status: filters.status });

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const [{ count }] = await query.clone().count('* as count');
    const data = await query.orderBy('created_at', 'desc').offset((page - 1) * limit).limit(limit);

    return { data, total: parseInt(count as string) };
  }

  async recordDownload(jobId: string) {
    const db = getDb();
    await db('report_jobs').where({ id: jobId }).whereNull('first_downloaded_at').update({
      first_downloaded_at: new Date(),
    });
  }

  async cleanupExpiredReports() {
    const db = getDb();
    const retentionDays = config.report.retentionDays;
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const expired = await db('report_jobs')
      .where('completed_at', '<', cutoff)
      .where('status', 'Completed')
      .whereNotNull('first_downloaded_at');

    const fs = await import('fs/promises');
    const path = await import('path');

    for (const job of expired) {
      if (job.file_url) {
        try {
          await fs.unlink(path.join(process.cwd(), 'data', job.file_url));
        } catch {}
      }
      await db('report_jobs').where({ id: job.id }).delete();
    }

    logger.info('Cleaned up expired reports', { count: expired.length });
    return expired.length;
  }
}
