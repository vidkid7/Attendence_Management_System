import { Router, Request, Response } from 'express';
import { HolidayService } from '../services/holidayService';
import { authorize } from '../middleware/authorize';
import { csrfProtection } from '../middleware/csrf';
import { validate } from '../middleware/validate';
import { z } from 'zod';

const router = Router();
const holidayService = new HolidayService();

const createHolidaySchema = z.object({
  schoolId: z.string().uuid(),
  name: z.string().min(1),
  date: z.string(),
  isRecurring: z.boolean().optional(),
});

router.post(
  '/',
  csrfProtection,
  authorize('School_Admin', 'Municipality_Admin'),
  validate(createHolidaySchema),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const holiday = await holidayService.createHoliday(req.body, user.id);
    res.status(201).json(holiday);
  },
);

router.get('/', async (req: Request, res: Response) => {
  const user = (req as any).user;
  const holidays = await holidayService.getHolidays(
    req.query.schoolId as string || user.schoolId,
    req.query.year ? parseInt(req.query.year as string) : undefined,
  );
  res.json(holidays);
});

router.delete(
  '/:holidayId',
  csrfProtection,
  authorize('School_Admin', 'Municipality_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    await holidayService.deleteHoliday(req.params.holidayId, user.id);
    res.json({ message: 'Holiday deleted' });
  },
);

export default router;
