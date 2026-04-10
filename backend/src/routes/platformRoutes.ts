import { Router, Request, Response } from 'express';
import { TenantService } from '../services/tenantService';
import { AuditService } from '../services/auditService';
import { authorize } from '../middleware/authorize';
import { csrfProtection } from '../middleware/csrf';
import { validate } from '../middleware/validate';
import { z } from 'zod';

const router = Router();
const tenantService = new TenantService();
const auditService = new AuditService();

const createTenantSchema = z.object({
  municipalityName: z.string().min(1),
  contactEmail: z.string().email(),
  contactPhone: z.string().optional(),
  configuration: z.record(z.any()).optional(),
});

// Platform admin routes
router.post(
  '/tenants',
  csrfProtection,
  authorize('Platform_Admin'),
  validate(createTenantSchema),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const tenant = await tenantService.createTenant(req.body, user.id);
    res.status(201).json(tenant);
  },
);

router.get(
  '/tenants',
  authorize('Platform_Admin'),
  async (req: Request, res: Response) => {
    const tenants = await tenantService.getTenants();
    res.json(tenants);
  },
);

router.get(
  '/tenants/:tenantId',
  authorize('Platform_Admin'),
  async (req: Request, res: Response) => {
    const tenant = await tenantService.getTenant(req.params.tenantId);
    res.json(tenant);
  },
);

router.put(
  '/tenants/:tenantId',
  csrfProtection,
  authorize('Platform_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const tenant = await tenantService.updateTenant(req.params.tenantId, req.body, user.id);
    res.json(tenant);
  },
);

router.post(
  '/tenants/:tenantId/deactivate',
  csrfProtection,
  authorize('Platform_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    await tenantService.deactivateTenant(req.params.tenantId, user.id);
    res.json({ message: 'Tenant deactivated' });
  },
);

// Global audit logs
router.get(
  '/audit-logs',
  authorize('Platform_Admin'),
  async (req: Request, res: Response) => {
    const logs = await auditService.getGlobalAuditLogs({
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
      userId: req.query.userId as string,
      action: req.query.action as string,
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 50,
    });
    res.json(logs);
  },
);

// Tenant-scoped audit logs
router.get(
  '/audit-logs/tenant',
  authorize('Municipality_Admin', 'School_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const logs = await auditService.getAuditLogs({
      tenantId: req.query.tenantId as string || user.tenantId,
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
      userId: req.query.userId as string,
      action: req.query.action as string,
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 50,
    });
    res.json(logs);
  },
);

export default router;
