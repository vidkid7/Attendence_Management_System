import { Router, Request, Response } from 'express';
import { DeviceService } from '../services/deviceService';
import { BiometricService } from '../services/biometricService';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { csrfProtection } from '../middleware/csrf';
import { z } from 'zod';

const router = Router();
const deviceService = new DeviceService();
const biometricService = new BiometricService();

const registerDeviceSchema = z.object({
  schoolId: z.string().uuid(),
  deviceIdentifier: z.string().min(1),
  location: z.string().min(1),
  firmwareVersion: z.string().optional(),
});

const enrollBiometricSchema = z.object({
  userId: z.string().uuid(),
  biometricData: z.string().min(1),
  quality: z.number().min(0).max(100),
});

// Register device
router.post(
  '/',
  csrfProtection,
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  validate(registerDeviceSchema),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const device = await deviceService.registerDevice(req.body, user.id);
    res.status(201).json(device);
  },
);

// List devices for school
router.get(
  '/',
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const devices = await deviceService.listDevices(req.query.schoolId as string);
    res.json(devices);
  },
);

// Device heartbeat (called by devices)
router.post('/heartbeat', async (req: Request, res: Response) => {
  const result = await deviceService.heartbeat(req.body.deviceIdentifier);
  res.json(result);
});

// Device time sync check
router.post('/time-check', async (req: Request, res: Response) => {
  const result = await deviceService.checkTimeDrift(
    req.body.deviceIdentifier,
    new Date(req.body.deviceTime),
  );
  res.json(result);
});

// Get device health
router.get(
  '/:deviceId/health',
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const health = await deviceService.getDeviceHealth(req.params.deviceId);
    res.json(health);
  },
);

// Configure device
router.put(
  '/:deviceId/config',
  csrfProtection,
  authorize('School_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    await deviceService.configureDevice(req.params.deviceId, req.body, user.id);
    res.json({ message: 'Device configured' });
  },
);

// Replace device
router.post(
  '/:deviceId/replace',
  csrfProtection,
  authorize('School_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const newDevice = await deviceService.replaceDevice(req.params.deviceId, req.body, user.id);
    res.json(newDevice);
  },
);

// Biometric enrollment
router.post(
  '/biometrics/enroll',
  csrfProtection,
  authorize('School_Admin'),
  validate(enrollBiometricSchema),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const template = await biometricService.enrollFingerprint(req.body, user.id);
    res.status(201).json({ id: template.id, userId: template.user_id, quality: template.quality });
  },
);

// Check biometric enrollment status
router.get(
  '/biometrics/:userId/status',
  authorize('School_Admin', 'Teacher'),
  async (req: Request, res: Response) => {
    const enrolled = await biometricService.hasEnrollment(req.params.userId);
    res.json({ enrolled });
  },
);

export default router;
