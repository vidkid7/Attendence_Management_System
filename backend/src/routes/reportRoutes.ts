import { Router, Request, Response } from 'express';
import { ReportService } from '../services/reportService';
import { authorize } from '../middleware/authorize';
import { csrfProtection } from '../middleware/csrf';
import { validate } from '../middleware/validate';
import { z } from 'zod';

const router = Router();
const reportService = new ReportService();

const createReportSchema = z.object({
  reportType: z.string().min(1),
  format: z.enum(['PDF', 'CSV']),
  parameters: z.record(z.any()),
  schoolId: z.string().uuid().optional(),
});

const scheduleReportSchema = z.object({
  reportType: z.string().min(1),
  format: z.enum(['PDF', 'CSV']),
  schedule: z.string().min(1),
  recipients: z.array(z.string().email()),
  schoolId: z.string().uuid().optional(),
});

// Request report generation
router.post(
  '/',
  csrfProtection,
  authorize('Teacher', 'School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  validate(createReportSchema),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const job = await reportService.createReportJob({
      tenantId: user.tenantId,
      schoolId: req.body.schoolId || user.schoolId,
      reportType: req.body.reportType,
      format: req.body.format,
      parameters: req.body.parameters,
      requestedBy: user.id,
    });
    res.status(201).json(job);
  },
);

// Get report jobs
router.get(
  '/',
  authorize('Teacher', 'School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const result = await reportService.getReportJobs(user.tenantId, {
      status: req.query.status as string,
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
    });
    res.json(result);
  },
);

// Download report
router.get(
  '/:jobId/download',
  authorize('Teacher', 'School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const path = await import('path');
    const fs = await import('fs');
    const { getDb } = await import('../config/database');
    const db = getDb();

    const job = await db('report_jobs').where({ id: req.params.jobId }).first();
    if (!job || job.status !== 'Completed' || !job.file_url) {
      return res.status(404).json({ error: 'Report not ready or not found' });
    }

    await reportService.recordDownload(req.params.jobId);

    const filePath = path.join(process.cwd(), 'data', job.file_url);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Report file not found' });
    }

    res.download(filePath);
  },
);

// Schedule report
router.post(
  '/schedules',
  csrfProtection,
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  validate(scheduleReportSchema),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const schedule = await reportService.scheduleReport({
      tenantId: user.tenantId,
      schoolId: req.body.schoolId || user.schoolId,
      reportType: req.body.reportType,
      format: req.body.format,
      schedule: req.body.schedule,
      recipients: req.body.recipients,
      createdBy: user.id,
    });
    res.status(201).json(schedule);
  },
);

export default router;
