import Bull from 'bull';
import { createLogger, format, transports } from 'winston';
import { processReportJob } from './jobs/reportJob';
import { processNotificationJob } from './jobs/notificationJob';
import { processCleanupJob } from './jobs/cleanupJob';
import { processArchiveJob } from './jobs/archiveJob';
import { processScheduledReportsJob } from './jobs/scheduledReportsJob';

const logger = createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: format.combine(format.timestamp(), format.json()),
  transports: [new transports.Console()],
});

const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || undefined,
};

// Queue definitions
const reportQueue = new Bull('report-generation', { redis: redisConfig });
const notificationQueue = new Bull('notification-delivery', { redis: redisConfig });
const cleanupQueue = new Bull('cleanup', { redis: redisConfig });
const archiveQueue = new Bull('archive', { redis: redisConfig });
const scheduledReportsQueue = new Bull('scheduled-reports', { redis: redisConfig });

// Process jobs
reportQueue.process(5, async (job) => {
  logger.info(`Processing report job ${job.id}`, { data: job.data });
  return processReportJob(job.data);
});

notificationQueue.process(10, async (job) => {
  logger.info(`Processing notification job ${job.id}`);
  return processNotificationJob(job.data);
});

cleanupQueue.process(1, async (job) => {
  logger.info(`Processing cleanup job ${job.id}`);
  return processCleanupJob(job.data);
});

archiveQueue.process(1, async (job) => {
  logger.info(`Processing archive job ${job.id}`);
  return processArchiveJob(job.data);
});

scheduledReportsQueue.process(3, async (job) => {
  logger.info(`Processing scheduled reports job ${job.id}`);
  return processScheduledReportsJob(job.data);
});

// Event listeners
[reportQueue, notificationQueue, cleanupQueue, archiveQueue, scheduledReportsQueue].forEach((queue) => {
  queue.on('completed', (job) => {
    logger.info(`Job ${job.id} completed on ${queue.name}`);
  });
  queue.on('failed', (job, err) => {
    logger.error(`Job ${job.id} failed on ${queue.name}`, { error: err.message });
  });
  queue.on('stalled', (job) => {
    logger.warn(`Job ${job.id} stalled on ${queue.name}`);
  });
});

// Scheduled jobs (repeatable)
async function setupScheduledJobs() {
  // Cleanup expired sessions and old tokens every hour
  await cleanupQueue.add('expired-sessions', {}, { repeat: { cron: '0 * * * *' } });
  // Cleanup old report files every day at 3 AM
  await cleanupQueue.add('old-reports', { type: 'reports' }, { repeat: { cron: '0 3 * * *' } });
  // Archive old data yearly
  await archiveQueue.add('yearly-archive', {}, { repeat: { cron: '0 2 1 1 *' } });
  // Process scheduled reports every 15 minutes
  await scheduledReportsQueue.add('check-schedules', {}, { repeat: { cron: '*/15 * * * *' } });

  logger.info('Scheduled jobs configured');
}

// Graceful shutdown
async function shutdown() {
  logger.info('Worker shutting down...');
  await Promise.all([
    reportQueue.close(),
    notificationQueue.close(),
    cleanupQueue.close(),
    archiveQueue.close(),
    scheduledReportsQueue.close(),
  ]);
  logger.info('All queues closed');
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Start worker
setupScheduledJobs()
  .then(() => logger.info('Worker started successfully'))
  .catch((err) => {
    logger.error('Failed to start worker', { error: err.message });
    process.exit(1);
  });
