import { Router, Request, Response } from 'express';
import { AnalyticsService } from '../services/analyticsService';
import { authorize } from '../middleware/authorize';

const router = Router();
const analyticsService = new AnalyticsService();

// Dashboard data (role-based)
router.get('/dashboard', async (req: Request, res: Response) => {
  const user = (req as any).user;
  const data = await analyticsService.getDashboardData(user.id, user.role, user.tenant_id, user.school_id);
  res.json(data);
});

// Student attendance stats
router.get('/students/:studentId', async (req: Request, res: Response) => {
  const stats = await analyticsService.getStudentStats(
    req.params.studentId,
    req.query.startDate as string,
    req.query.endDate as string,
  );
  res.json(stats);
});

// Section stats
router.get(
  '/sections/:sectionId',
  authorize('Teacher', 'School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const stats = await analyticsService.getSectionStats(
      req.params.sectionId,
      req.query.startDate as string,
      req.query.endDate as string,
    );
    res.json(stats);
  },
);

// Class stats
router.get(
  '/classes/:classId',
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const stats = await analyticsService.getClassStats(
      req.params.classId,
      req.query.startDate as string,
      req.query.endDate as string,
    );
    res.json(stats);
  },
);

// School stats
router.get(
  '/schools/:schoolId',
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const stats = await analyticsService.getSchoolStats(
      req.params.schoolId,
      req.query.startDate as string,
      req.query.endDate as string,
    );
    res.json(stats);
  },
);

// Municipality stats
router.get(
  '/municipality/:tenantId',
  authorize('Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const stats = await analyticsService.getMunicipalityStats(
      req.params.tenantId,
      req.query.startDate as string,
      req.query.endDate as string,
    );
    res.json(stats);
  },
);

// Trends
router.get('/trends', async (req: Request, res: Response) => {
  const trends = await analyticsService.getDailyTrends(
    { type: (req.query.entityType as string) || 'school', id: req.query.entityId as string },
    30,
  );
  res.json(trends);
});

// Low attendance alerts
router.get(
  '/low-attendance',
  authorize('Teacher', 'School_Admin', 'Municipality_Admin'),
  async (req: Request, res: Response) => {
    const now = new Date();
    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const endDate = req.query.endDate ? new Date(req.query.endDate as string) : now;
    const alerts = await analyticsService.checkLowAttendance(
      req.query.schoolId as string,
      startDate,
      endDate,
    );
    res.json(alerts);
  },
);

export default router;
