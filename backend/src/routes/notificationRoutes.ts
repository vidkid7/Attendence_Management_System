import { Router, Request, Response } from 'express';
import { NotificationService } from '../services/notificationService';
import { csrfProtection } from '../middleware/csrf';

const router = Router();
const notificationService = new NotificationService();

// Get my notifications
router.get('/', async (req: Request, res: Response) => {
  const user = (req as any).user;
  const result = await notificationService.getUserNotifications(user.id, {
    isRead: req.query.isRead !== undefined ? req.query.isRead === 'true' : undefined,
    page: parseInt(req.query.page as string) || 1,
    limit: parseInt(req.query.limit as string) || 20,
  });
  res.json(result);
});

// Mark notification as read
router.post('/:notificationId/read', async (req: Request, res: Response) => {
  const user = (req as any).user;
  await notificationService.markAsRead(req.params.notificationId, user.id);
  res.json({ message: 'Marked as read' });
});

// Update notification preferences
router.put('/preferences', csrfProtection, async (req: Request, res: Response) => {
  const user = (req as any).user;
  await notificationService.updatePreferences(user.id, req.body);
  res.json({ message: 'Preferences updated' });
});

export default router;
