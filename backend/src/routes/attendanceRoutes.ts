import { Router, Request, Response } from 'express';
import { AttendanceService } from '../services/attendanceService';
import { ClassSessionService } from '../services/classSessionService';
import { authorize, requireSchool } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { csrfProtection } from '../middleware/csrf';
import { z } from 'zod';

const router = Router();
const attendanceService = new AttendanceService();
const classSessionService = new ClassSessionService();

const scanSchema = z.object({
  deviceIdentifier: z.string(),
  biometricData: z.string(),
  timestamp: z.string().datetime(),
  sectionId: z.string().uuid().optional(),
});

const manualRecordSchema = z.object({
  userId: z.string().uuid(),
  sessionId: z.string().uuid(),
  status: z.enum(['Present', 'Late', 'Absent']),
  reason: z.string().min(1),
});

const updateRecordSchema = z.object({
  status: z.enum(['Present', 'Late', 'Absent']),
  reason: z.string().min(1),
});

const offlineSyncSchema = z.object({
  scans: z.array(z.object({
    deviceIdentifier: z.string(),
    biometricData: z.string(),
    timestamp: z.string().datetime(),
  })),
});

// Process biometric scan
router.post('/scan', validate(scanSchema), async (req: Request, res: Response) => {
  const result = await attendanceService.processScan(req.body);
  res.json(result);
});

// Create manual attendance record
router.post(
  '/manual',
  csrfProtection,
  authorize('Teacher', 'School_Admin'),
  validate(manualRecordSchema),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const record = await attendanceService.createManualRecord({
      ...req.body,
      recordedBy: user.id,
    });
    res.status(201).json(record);
  },
);

// Update/correct attendance record
router.put(
  '/:recordId',
  csrfProtection,
  authorize('Teacher', 'School_Admin'),
  validate(updateRecordSchema),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const record = await attendanceService.updateRecord(
      req.params.recordId,
      req.body.status,
      req.body.reason,
      user.id,
    );
    res.json(record);
  },
);

// Sync offline scans
router.post(
  '/sync',
  validate(offlineSyncSchema),
  async (req: Request, res: Response) => {
    const results = await attendanceService.syncOfflineScans(req.body.scans);
    res.json(results);
  },
);

// Get attendance history
router.get('/', async (req: Request, res: Response) => {
  const user = (req as any).user;
  const records = await attendanceService.getAttendanceHistory({
    userId: req.query.userId as string || user.id,
    sessionId: req.query.sessionId as string,
    startDate: req.query.startDate as string,
    endDate: req.query.endDate as string,
    status: req.query.status as string,
    page: parseInt(req.query.page as string) || 1,
    limit: parseInt(req.query.limit as string) || 20,
  });
  res.json(records);
});

// Class session routes
router.post(
  '/sessions',
  csrfProtection,
  authorize('Teacher', 'School_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const session = await classSessionService.createSession(req.body, user.id);
    res.status(201).json(session);
  },
);

router.get('/sessions', async (req: Request, res: Response) => {
  const sessions = await classSessionService.getSessions({
    sectionId: req.query.sectionId as string,
    teacherId: req.query.teacherId as string,
    date: req.query.date as string,
    startDate: req.query.startDate as string,
    endDate: req.query.endDate as string,
  });
  res.json(sessions);
});

router.get('/sessions/:sessionId', async (req: Request, res: Response) => {
  const session = await classSessionService.getSessionById(req.params.sessionId);
  res.json(session);
});

router.get('/sessions/:sessionId/attendance', async (req: Request, res: Response) => {
  const result = await classSessionService.getSessionAttendance(req.params.sessionId);
  res.json(result);
});

export default router;
