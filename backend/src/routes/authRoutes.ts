import { Router, Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { validate } from '../middleware/validate';
import { apiRateLimiter, authRateLimiter, passwordResetLimiter } from '../middleware/rateLimiter';
import { csrfProtection, setCsrfTokenInResponse } from '../middleware/csrf';
import { z } from 'zod';

const router = Router();
const authService = new AuthService();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const mfaVerifySchema = z.object({
  userId: z.string().uuid(),
  code: z.string().length(6),
  sessionToken: z.string(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

const passwordResetRequestSchema = z.object({
  email: z.string().email(),
});

const passwordResetSchema = z.object({
  token: z.string(),
  newPassword: z.string().min(8),
});

// Login
router.post(
  '/login',
  authRateLimiter,
  validate(loginSchema),
  async (req: Request, res: Response) => {
    try {
      const result = await authService.login(
        req.body.email,
        req.body.password,
        req.ip || '',
        req.headers['user-agent'] || '',
      );

      if (result.requiresMfa) {
        return res.json({
          requiresMfa: true,
          accessToken: result.accessToken,
        });
      }

      // Set refresh token in httpOnly cookie
      res.cookie('refreshToken', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        path: '/api/v1/auth/refresh',
      });

      setCsrfTokenInResponse(res);

      res.json({
        accessToken: result.accessToken,
        user: result.user,
      });
    } catch (error) {
      throw error;
    }
  },
);

// MFA verification
router.post(
  '/mfa/verify',
  authRateLimiter,
  validate(mfaVerifySchema),
  async (req: Request, res: Response) => {
    const { userId, code, sessionToken } = req.body;
    const verified = await authService.verifyMFA(userId, code);

    if (!verified) {
      return res.status(401).json({ error: 'Invalid MFA code' });
    }

    const { getDb } = await import('../config/database');
    const user = await getDb()('users').where({ id: userId }).first();
    const session = await authService.createSession(
      user,
      req.headers['user-agent'] || '',
      req.ip || '',
    );

    res.cookie('refreshToken', session.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/v1/auth/refresh',
    });

    setCsrfTokenInResponse(res);
    res.json({ accessToken: session.accessToken, user });
  },
);

// MFA setup
router.post('/mfa/setup', async (req: Request, res: Response) => {
  const user = (req as any).user;
  const result = await authService.setupMFA(user.id, user.email);
  res.json(result);
});

// Refresh token
router.post('/refresh', async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.refreshToken;
  if (!refreshToken) {
    return res.status(401).json({ error: 'No refresh token' });
  }

  const result = await authService.refreshAccessToken(refreshToken);
  res.json({ accessToken: result.accessToken });
});

// Logout
router.post('/logout', async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.refreshToken;
  if (refreshToken) {
    await authService.logout(refreshToken);
  }

  res.clearCookie('refreshToken', { path: '/api/v1/auth/refresh' });
  res.json({ message: 'Logged out' });
});

// Change password
router.post(
  '/change-password',
  csrfProtection,
  validate(changePasswordSchema),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    await authService.changePassword(user.id, req.body.currentPassword, req.body.newPassword);
    res.json({ message: 'Password changed successfully' });
  },
);

// Request password reset
router.post(
  '/password-reset/request',
  passwordResetLimiter,
  validate(passwordResetRequestSchema),
  async (req: Request, res: Response) => {
    await authService.requestPasswordReset(req.body.email);
    res.json({ message: 'If an account exists with that email, a reset link has been sent.' });
  },
);

// Reset password
router.post(
  '/password-reset',
  validate(passwordResetSchema),
  async (req: Request, res: Response) => {
    await authService.resetPassword(req.body.token, req.body.newPassword);
    res.json({ message: 'Password reset successful' });
  },
);

// Get current user
router.get('/me', async (req: Request, res: Response) => {
  const user = (req as any).user;
  res.json({ user });
});

export default router;
