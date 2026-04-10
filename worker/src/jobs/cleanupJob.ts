import knex from 'knex';
import * as fs from 'fs';
import * as path from 'path';

const db = knex({
  client: 'pg',
  connection: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'attendance_system',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  },
});

const REPORTS_DIR = process.env.REPORTS_DIR || '/tmp/reports';

interface CleanupJobData {
  type?: string;
}

export async function processCleanupJob(data: CleanupJobData): Promise<void> {
  const { type } = data;

  if (!type || type === 'expired-sessions') {
    // Clean expired sessions
    const deleted = await db('sessions')
      .where('expires_at', '<', new Date())
      .del();
    console.log(`Cleaned ${deleted} expired sessions`);

    // Clean expired password reset tokens
    const tokensDeleted = await db('password_reset_tokens')
      .where('expires_at', '<', new Date())
      .del();
    console.log(`Cleaned ${tokensDeleted} expired password reset tokens`);
  }

  if (type === 'reports') {
    // Delete report files older than retention period (30 days)
    const retentionDays = parseInt(process.env.REPORT_RETENTION_DAYS || '30');
    const cutoffDate = new Date(Date.now() - retentionDays * 86400000);

    const expiredJobs = await db('report_jobs')
      .where('completed_at', '<', cutoffDate)
      .whereNotNull('file_path')
      .select('id', 'file_path');

    for (const job of expiredJobs) {
      if (job.file_path && fs.existsSync(job.file_path)) {
        fs.unlinkSync(job.file_path);
      }
      await db('report_jobs').where('id', job.id).update({ file_path: null });
    }
    console.log(`Cleaned ${expiredJobs.length} expired report files`);
  }
}
