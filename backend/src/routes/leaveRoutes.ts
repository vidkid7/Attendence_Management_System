import { Router, Request, Response } from 'express';
import { LeaveService } from '../services/leaveService';
import { authorize } from '../middleware/authorize';
import { csrfProtection } from '../middleware/csrf';
import { validate } from '../middleware/validate';
import { z } from 'zod';

const router = Router();
const leaveService = new LeaveService();

const createLeaveSchema = z.object({
  startDate: z.string(),
  endDate: z.string(),
  reason: z.string().min(1),
  leaveType: z.string().min(1),
});

// Create leave request
router.post('/', csrfProtection, validate(createLeaveSchema), async (req: Request, res: Response) => {
  const user = (req as any).user;
  const request = await leaveService.createLeaveRequest({
    ...req.body,
    userId: user.id,
  });
  res.status(201).json(request);
});

// Get leave requests
router.get('/', async (req: Request, res: Response) => {
  const user = (req as any).user;
  const result = await leaveService.getLeaveRequests({
    userId: req.query.userId as string || (user.role === 'Student' || user.role === 'Teacher' ? user.id : undefined),
    schoolId: req.query.schoolId as string || user.schoolId,
    status: req.query.status as string,
    page: parseInt(req.query.page as string) || 1,
    limit: parseInt(req.query.limit as string) || 20,
  });
  res.json(result);
});

// Approve leave
router.post(
  '/:requestId/approve',
  csrfProtection,
  authorize('Teacher', 'School_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const updated = await leaveService.approveLeave(req.params.requestId, user.id);
    res.json(updated);
  },
);

// Reject leave
router.post(
  '/:requestId/reject',
  csrfProtection,
  authorize('Teacher', 'School_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const updated = await leaveService.rejectLeave(req.params.requestId, user.id, req.body.reason);
    res.json(updated);
  },
);

export default router;
