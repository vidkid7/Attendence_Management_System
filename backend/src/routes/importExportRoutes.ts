import { Router, Request, Response } from 'express';
import { ImportExportService } from '../services/importExportService';
import { authorize } from '../middleware/authorize';
import { csrfProtection } from '../middleware/csrf';

const router = Router();
const importExportService = new ImportExportService();

// Import students from CSV
router.post(
  '/students/import',
  csrfProtection,
  authorize('School_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const csvContent = req.body.csvContent;
    if (!csvContent) {
      return res.status(400).json({ error: 'csvContent is required' });
    }
    const result = await importExportService.importStudents(csvContent, req.body.schoolId || user.schoolId, user.id);
    res.json(result);
  },
);

// Import staff from CSV
router.post(
  '/staff/import',
  csrfProtection,
  authorize('School_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const result = await importExportService.importStaff(req.body.csvContent, req.body.schoolId || user.schoolId, user.id);
    res.json(result);
  },
);

// Export students as CSV
router.get(
  '/students/export',
  authorize('School_Admin', 'Municipality_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const csv = await importExportService.exportStudents(
      req.query.schoolId as string || user.schoolId,
      { sectionId: req.query.sectionId as string },
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=students.csv');
    res.send(csv);
  },
);

// Export attendance as CSV
router.get(
  '/attendance/export',
  authorize('Teacher', 'School_Admin', 'Municipality_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const csv = await importExportService.exportAttendance(
      req.query.schoolId as string || user.schoolId,
      {
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
        sectionId: req.query.sectionId as string,
      },
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=attendance.csv');
    res.send(csv);
  },
);

export default router;
