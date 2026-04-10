import { Router, Request, Response } from 'express';
import { UserService } from '../services/userService';
import { AuthService } from '../services/authService';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { csrfProtection } from '../middleware/csrf';
import { z } from 'zod';

const router = Router();
const userService = new UserService();
const authService = new AuthService();

const createUserSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(1),
  role: z.enum(['Platform_Admin', 'Municipality_Admin', 'School_Admin', 'Teacher', 'Student']),
  tenantId: z.string().uuid().optional(),
  schoolId: z.string().uuid().optional(),
  password: z.string().min(8),
  phone: z.string().optional(),
});

const updateUserSchema = z.object({
  full_name: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  role: z.string().optional(),
  school_id: z.string().uuid().optional(),
  is_active: z.boolean().optional(),
});

// Get current user profile
router.get('/me', async (req: Request, res: Response) => {
  const user = (req as any).user;
  const profile = await userService.getUser(user.id);
  res.json(profile);
});

// Update own profile
router.put('/me', csrfProtection, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const updated = await userService.updateProfile(user.id, {
    fullName: req.body.fullName,
    phone: req.body.phone,
    photoUrl: req.body.photoUrl,
  });
  res.json(updated);
});

// List users (admin only)
router.get(
  '/',
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const result = await userService.listUsers({
      tenantId: req.query.tenantId as string || user.tenantId,
      schoolId: req.query.schoolId as string,
      role: req.query.role as string,
      isActive: req.query.isActive !== undefined ? req.query.isActive === 'true' : undefined,
      search: req.query.search as string,
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
    });
    res.json(result);
  },
);

// Get specific user
router.get(
  '/:userId',
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const user = await userService.getUser(req.params.userId);
    res.json(user);
  },
);

// Create user
router.post(
  '/',
  csrfProtection,
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  validate(createUserSchema),
  async (req: Request, res: Response) => {
    const creator = (req as any).user;
    const newUser = await authService.createUser({
      email: req.body.email,
      password: req.body.password,
      fullName: req.body.fullName,
      role: req.body.role,
      tenantId: req.body.tenantId || creator.tenantId,
      schoolId: req.body.schoolId,
    });
    res.status(201).json(newUser);
  },
);

// Update user
router.put(
  '/:userId',
  csrfProtection,
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  validate(updateUserSchema),
  async (req: Request, res: Response) => {
    const updater = (req as any).user;
    const updated = await userService.updateUser(req.params.userId, req.body, updater.id);
    res.json(updated);
  },
);

// Deactivate user
router.post(
  '/:userId/deactivate',
  csrfProtection,
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const admin = (req as any).user;
    await userService.deactivateUser(req.params.userId, admin.id);
    res.json({ message: 'User deactivated' });
  },
);

// Reactivate user
router.post(
  '/:userId/reactivate',
  csrfProtection,
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const admin = (req as any).user;
    await userService.reactivateUser(req.params.userId, admin.id);
    res.json({ message: 'User reactivated' });
  },
);

export default router;
