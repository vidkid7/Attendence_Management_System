import knex from 'knex';
import Bull from 'bull';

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

const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || undefined,
};

const reportQueue = new Bull('report-generation', { redis: redisConfig });

export async function processScheduledReportsJob(_data: any): Promise<void> {
  // Find scheduled reports that are due
  const now = new Date();
  const schedules = await db('report_schedules')
    .where('is_active', true)
    .where(function () {
      this.whereNull('last_run_at')
        .orWhere('last_run_at', '<', getNextRunTime(now));
    })
    .select('*');

  for (const schedule of schedules) {
    const shouldRun = checkSchedule(schedule, now);
    if (!shouldRun) continue;

    // Create a report job
    const jobId = require('uuid').v4();
    await db('report_jobs').insert({
      id: jobId,
      report_type: schedule.report_type,
      format: schedule.format || 'PDF',
      parameters: schedule.parameters,
      requested_by: schedule.created_by,
      tenant_id: schedule.tenant_id,
      school_id: schedule.school_id,
      status: 'Pending',
    });

    // Add to report queue
    await reportQueue.add({
      jobId,
      reportType: schedule.report_type,
      format: schedule.format || 'PDF',
      parameters: schedule.parameters,
      tenantId: schedule.tenant_id,
      schoolId: schedule.school_id,
    });

    // Update last_run_at
    await db('report_schedules').where('id', schedule.id).update({ last_run_at: now });

    console.log(`Scheduled report ${schedule.id} queued as job ${jobId}`);
  }
}

function checkSchedule(schedule: any, now: Date): boolean {
  const { frequency } = schedule;
  const lastRun = schedule.last_run_at ? new Date(schedule.last_run_at) : null;

  switch (frequency) {
    case 'daily':
      return !lastRun || (now.getTime() - lastRun.getTime()) >= 86400000;
    case 'weekly':
      return !lastRun || (now.getTime() - lastRun.getTime()) >= 7 * 86400000;
    case 'monthly':
      return !lastRun || (now.getMonth() !== lastRun.getMonth() || now.getFullYear() !== lastRun.getFullYear());
    default:
      return false;
  }
}

function getNextRunTime(now: Date): Date {
  return new Date(now.getTime() - 86400000); // 24 hours ago as a safe threshold
}
