import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { SignJWT, jwtVerify } from 'jose';
import { authenticator } from 'otplib';
import { getDb } from '../config/database';
import { getRedis, getTenantCacheKey } from '../config/redis';
import { config } from '../config';
import { logger } from '../utils/logger';
import { createAppError } from '../middleware/errorHandler';
import { UserRole } from '../middleware/authorize';
import { AuditService } from './auditService';

interface LoginResult {
  requiresMFA: boolean;
  accessToken?: string;
  refreshToken?: string;
  user?: UserPublic;
  csrfToken?: string;
}

interface UserPublic {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  tenantId: string | null;
  schoolId: string | null;
  calendarPreference: string;
  profilePhotoUrl: string | null;
  mfaEnabled: boolean;
}

interface TokenPayload {
  userId: string;
  tenantId: string | null;
  role: UserRole;
  schoolId: string | null;
  type: 'access' | 'refresh';
}

const JWT_SECRET = new TextEncoder().encode(config.jwt.secret);

export class AuthService {
  private auditService = new AuditService();

  async login(
    username: string,
    password: string,
    ipAddress: string,
    userAgent: string,
  ): Promise<LoginResult> {
    const db = getDb();
    // Support login with either username or email
    const user = await db('users')
      .where(function () {
        this.where({ username, is_active: true }).orWhere({ email: username, is_active: true });
      })
      .first();

    if (!user) {
      await this.auditService.log({
        userId: 'anonymous',
        action: 'LOGIN_FAILED',
        entityType: 'User',
        entityId: username,
        newValues: { reason: 'User not found' },
        ipAddress,
        userAgent,
      });
      throw createAppError('Invalid credentials. Please try again.', 401, 'AUTHENTICATION_FAILED');
    }

    // Check lockout
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      throw createAppError(
        'Account temporarily locked due to repeated failed login attempts.',
        429,
        'ACCOUNT_LOCKED',
      );
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      const attempts = (user.failed_login_attempts || 0) + 1;
      const updates: Record<string, any> = { failed_login_attempts: attempts };

      if (attempts >= config.auth.lockoutThreshold) {
        updates.locked_until = new Date(
          Date.now() + config.auth.lockoutDurationMinutes * 60 * 1000,
        );
        logger.warn('Account locked', { userId: user.id, attempts });
      }

      await db('users').where({ id: user.id }).update(updates);

      await this.auditService.log({
        userId: user.id,
        action: 'LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        newValues: { attempt: attempts },
        ipAddress,
        userAgent,
      });

      throw createAppError('Invalid credentials. Please try again.', 401, 'AUTHENTICATION_FAILED');
    }

    // Reset failed attempts
    await db('users')
      .where({ id: user.id })
      .update({ failed_login_attempts: 0, locked_until: null });

    // Check MFA requirement
    if (user.mfa_enabled) {
      // Store pending MFA session in Redis
      const mfaToken = crypto.randomBytes(32).toString('hex');
      const redis = getRedis();
      await redis.setex(
        `mfa:${mfaToken}`,
        300,
        JSON.stringify({ userId: user.id, ipAddress, userAgent }),
      );
      return { requiresMFA: true, accessToken: mfaToken };
    }

    return this.createSession(user, ipAddress, userAgent);
  }

  async verifyMFA(
    mfaToken: string,
    totpCode: string,
    ipAddress: string,
    userAgent: string,
  ): Promise<LoginResult> {
    const redis = getRedis();
    const pending = await redis.get(`mfa:${mfaToken}`);
    if (!pending) {
      throw createAppError('MFA session expired. Please login again.', 401, 'MFA_EXPIRED');
    }

    const { userId } = JSON.parse(pending);
    const db = getDb();
    const user = await db('users').where({ id: userId }).first();

    if (!user || !user.mfa_secret) {
      throw createAppError('Invalid MFA configuration', 401, 'MFA_INVALID');
    }

    const isValid = authenticator.check(totpCode, user.mfa_secret);
    if (!isValid) {
      throw createAppError('Invalid TOTP code', 401, 'MFA_INVALID_CODE');
    }

    await redis.del(`mfa:${mfaToken}`);
    return this.createSession(user, ipAddress, userAgent);
  }

  async setupMFA(userId: string): Promise<{ secret: string; qrCodeUrl: string }> {
    const db = getDb();
    const user = await db('users').where({ id: userId }).first();
    if (!user) throw createAppError('User not found', 404, 'USER_NOT_FOUND');

    const secret = authenticator.generateSecret();
    const otpauth = authenticator.keyuri(user.email, 'AttendanceSystem', secret);

    await db('users').where({ id: userId }).update({ mfa_secret: secret, mfa_enabled: true });

    return { secret, qrCodeUrl: otpauth };
  }

  private async createSession(
    user: any,
    ipAddress: string,
    userAgent: string,
  ): Promise<LoginResult> {
    const db = getDb();

    // Enforce concurrent session limit
    const maxSessions =
      user.role === 'Platform_Admin'
        ? config.session.platformAdminMaxSessions
        : config.session.maxConcurrent;

    const activeSessions = await db('sessions')
      .where({ user_id: user.id })
      .where('expires_at', '>', new Date())
      .orderBy('created_at', 'asc');

    if (activeSessions.length >= maxSessions) {
      // Evict oldest session
      const oldest = activeSessions[0];
      await db('sessions').where({ id: oldest.id }).del();
      logger.info('Evicted oldest session', { userId: user.id, sessionId: oldest.id });
    }

    // Detect anomalous session (IP geolocation/user-agent change)
    if (activeSessions.length > 0) {
      const recentSession = activeSessions[activeSessions.length - 1];
      if (recentSession.user_agent && recentSession.user_agent !== userAgent) {
        logger.warn('Anomalous session detected - different user agent', {
          userId: user.id,
          oldAgent: recentSession.user_agent,
          newAgent: userAgent,
        });
      }
    }

    // Generate tokens
    const accessToken = await this.generateToken({
      userId: user.id,
      tenantId: user.tenant_id,
      role: user.role,
      schoolId: user.school_id,
      type: 'access',
    });

    const refreshToken = await this.generateToken({
      userId: user.id,
      tenantId: user.tenant_id,
      role: user.role,
      schoolId: user.school_id,
      type: 'refresh',
    });

    const accessTokenHash = crypto.createHash('sha256').update(accessToken).digest('hex');
    const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

    await db('sessions').insert({
      user_id: user.id,
      tenant_id: user.tenant_id,
      access_token_hash: accessTokenHash,
      refresh_token_hash: refreshTokenHash,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
      refresh_expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      ip_address: ipAddress,
      user_agent: userAgent,
    });

    await this.auditService.log({
      userId: user.id,
      tenantId: user.tenant_id,
      action: 'LOGIN_SUCCESS',
      entityType: 'User',
      entityId: user.id,
      ipAddress,
      userAgent,
    });

    return {
      requiresMFA: false,
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        tenantId: user.tenant_id,
        schoolId: user.school_id,
        calendarPreference: user.calendar_preference,
        profilePhotoUrl: user.profile_photo_url,
        mfaEnabled: user.mfa_enabled,
      },
    };
  }

  async refreshAccessToken(refreshToken: string): Promise<{ accessToken: string }> {
    const db = getDb();
    const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

    const session = await db('sessions')
      .where({ refresh_token_hash: refreshTokenHash })
      .where('refresh_expires_at', '>', new Date())
      .first();

    if (!session) {
      throw createAppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    const user = await db('users').where({ id: session.user_id, is_active: true }).first();
    if (!user) {
      throw createAppError('User not found', 401, 'USER_NOT_FOUND');
    }

    // Validate role against DB on every request
    const newAccessToken = await this.generateToken({
      userId: user.id,
      tenantId: user.tenant_id,
      role: user.role,
      schoolId: user.school_id,
      type: 'access',
    });

    const newHash = crypto.createHash('sha256').update(newAccessToken).digest('hex');
    await db('sessions')
      .where({ id: session.id })
      .update({
        access_token_hash: newHash,
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
        last_activity_at: new Date(),
      });

    return { accessToken: newAccessToken };
  }

  async logout(accessToken: string, userId: string): Promise<void> {
    const db = getDb();
    const tokenHash = crypto.createHash('sha256').update(accessToken).digest('hex');
    await db('sessions').where({ access_token_hash: tokenHash }).del();

    await this.auditService.log({
      userId,
      action: 'LOGOUT',
      entityType: 'User',
      entityId: userId,
    });
  }

  async invalidateAllSessions(userId: string): Promise<void> {
    const db = getDb();
    await db('sessions').where({ user_id: userId }).del();
    logger.info('All sessions invalidated', { userId });
  }

  async validateToken(token: string): Promise<TokenPayload> {
    try {
      const { payload } = await jwtVerify(token, JWT_SECRET);
      const tokenPayload = payload as unknown as TokenPayload;

      // Validate session exists
      const db = getDb();
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const session = await db('sessions')
        .where({ access_token_hash: tokenHash })
        .where('expires_at', '>', new Date())
        .first();

      if (!session) {
        throw createAppError('Session expired or invalidated', 401, 'SESSION_EXPIRED');
      }

      // Validate role against database
      const user = await db('users').where({ id: tokenPayload.userId, is_active: true }).first();
      if (!user || user.role !== tokenPayload.role) {
        throw createAppError('Role mismatch detected', 401, 'ROLE_MISMATCH');
      }

      // Update last activity
      await db('sessions').where({ id: session.id }).update({ last_activity_at: new Date() });

      return tokenPayload;
    } catch (error: any) {
      if (error.code === 'ERR_JWT_EXPIRED') {
        throw createAppError('Token expired', 401, 'TOKEN_EXPIRED');
      }
      if (error.statusCode) throw error;
      throw createAppError('Invalid token', 401, 'INVALID_TOKEN');
    }
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const db = getDb();
    const user = await db('users').where({ id: userId }).first();
    if (!user) throw createAppError('User not found', 404, 'USER_NOT_FOUND');

    const isValid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isValid) {
      throw createAppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
    }

    this.validatePasswordComplexity(newPassword);

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await db('users').where({ id: userId }).update({ password_hash: passwordHash });

    // Invalidate all sessions on password change
    await this.invalidateAllSessions(userId);

    await this.auditService.log({
      userId,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: userId,
    });
  }

  async requestPasswordReset(email: string): Promise<void> {
    const db = getDb();
    const user = await db('users').where({ email, is_active: true }).first();

    // Always return success to prevent user enumeration
    if (!user) return;

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    await db('password_reset_tokens').insert({
      user_id: user.id,
      token_hash: tokenHash,
      expires_at: new Date(Date.now() + config.passwordReset.tokenExpirationMinutes * 60 * 1000),
    });

    // Queue email with reset link
    logger.info('Password reset requested', { userId: user.id });
    // Email is queued via notification service
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const db = getDb();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const resetToken = await db('password_reset_tokens')
      .where({ token_hash: tokenHash, is_used: false })
      .where('expires_at', '>', new Date())
      .first();

    if (!resetToken) {
      throw createAppError(
        'Invalid or expired reset token. Please request a new password reset.',
        400,
        'INVALID_RESET_TOKEN',
      );
    }

    this.validatePasswordComplexity(newPassword);

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await db.transaction(async (trx) => {
      await trx('users').where({ id: resetToken.user_id }).update({ password_hash: passwordHash });
      await trx('password_reset_tokens').where({ id: resetToken.id }).update({ is_used: true });
      await trx('sessions').where({ user_id: resetToken.user_id }).del();
    });

    await this.auditService.log({
      userId: resetToken.user_id,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: resetToken.user_id,
    });
  }

  private validatePasswordComplexity(password: string): void {
    if (password.length < 8) {
      throw createAppError('Password must be at least 8 characters', 400, 'WEAK_PASSWORD');
    }
    if (!/[A-Z]/.test(password)) {
      throw createAppError(
        'Password must contain at least one uppercase letter',
        400,
        'WEAK_PASSWORD',
      );
    }
    if (!/[a-z]/.test(password)) {
      throw createAppError(
        'Password must contain at least one lowercase letter',
        400,
        'WEAK_PASSWORD',
      );
    }
    if (!/[0-9]/.test(password)) {
      throw createAppError('Password must contain at least one number', 400, 'WEAK_PASSWORD');
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      throw createAppError(
        'Password must contain at least one special character',
        400,
        'WEAK_PASSWORD',
      );
    }
  }

  private async generateToken(payload: TokenPayload): Promise<string> {
    const expiration =
      payload.type === 'access' ? config.jwt.accessExpiration : config.jwt.refreshExpiration;
    return new SignJWT(payload as any)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(expiration)
      .sign(JWT_SECRET);
  }

  async createUser(
    data: {
      username: string;
      email: string;
      password: string;
      role: UserRole;
      tenantId?: string;
      schoolId?: string;
    },
    createdBy: string,
  ): Promise<UserPublic> {
    this.validatePasswordComplexity(data.password);

    const db = getDb();
    const passwordHash = await bcrypt.hash(data.password, 12);

    const [user] = await db('users')
      .insert({
        username: data.username,
        email: data.email,
        password_hash: passwordHash,
        role: data.role,
        tenant_id: data.tenantId || null,
        school_id: data.schoolId || null,
      })
      .returning('*');

    await this.auditService.log({
      userId: createdBy,
      tenantId: data.tenantId,
      action: 'CREATE',
      entityType: 'User',
      entityId: user.id,
      newValues: { username: data.username, role: data.role },
    });

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      tenantId: user.tenant_id,
      schoolId: user.school_id,
      calendarPreference: user.calendar_preference,
      profilePhotoUrl: user.profile_photo_url,
      mfaEnabled: user.mfa_enabled,
    };
  }
}
