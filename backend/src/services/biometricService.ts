import crypto from 'crypto';
import { getDb } from '../config/database';
import { config } from '../config';
import { logger } from '../utils/logger';
import { createAppError } from '../middleware/errorHandler';
import { AuditService } from './auditService';

export class BiometricService {
  private auditService = new AuditService();

  encrypt(data: string): string {
    const iv = crypto.randomBytes(16);
    const key = crypto.scryptSync(config.biometric.encryptionKey, 'salt', 32);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    return `${iv.toString('hex')}:${authTag}:${encrypted}`;
  }

  decrypt(encryptedData: string): string {
    const [ivHex, authTagHex, encrypted] = encryptedData.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const key = crypto.scryptSync(config.biometric.encryptionKey, 'salt', 32);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  async enrollFingerprint(data: {
    userId: string;
    biometricData: string;
    quality: number;
  }, enrolledBy: string) {
    const db = getDb();

    // Check quality threshold
    if (data.quality < 60) {
      throw createAppError(
        'Fingerprint quality is below threshold. Please try again with a clean, dry finger placed firmly on the scanner.',
        400,
        'LOW_BIOMETRIC_QUALITY',
      );
    }

    // Check for duplicate template
    const existingTemplates = await db('biometric_templates').whereNot({ user_id: data.userId });
    for (const template of existingTemplates) {
      // In production, compare actual biometric features
      if (template.encrypted_template === this.encrypt(data.biometricData)) {
        throw createAppError('This fingerprint is already enrolled for another user', 409, 'DUPLICATE_BIOMETRIC');
      }
    }

    const encryptedTemplate = this.encrypt(data.biometricData);

    // Check if re-enrollment
    const existing = await db('biometric_templates').where({ user_id: data.userId }).first();

    if (existing) {
      // Re-enrollment - update existing
      await db('biometric_templates').where({ user_id: data.userId }).update({
        encrypted_template: encryptedTemplate,
        quality: data.quality,
        enrolled_by: enrolledBy,
        enrolled_at: new Date(),
      });

      await this.auditService.log({
        userId: enrolledBy,
        action: 'BIOMETRIC_RE_ENROLLED',
        entityType: 'BiometricTemplate',
        entityId: existing.id,
        newValues: { userId: data.userId, quality: data.quality },
      });

      return { ...existing, encrypted_template: encryptedTemplate };
    }

    // New enrollment
    const [template] = await db('biometric_templates').insert({
      user_id: data.userId,
      encrypted_template: encryptedTemplate,
      quality: data.quality,
      enrolled_by: enrolledBy,
    }).returning('*');

    await this.auditService.log({
      userId: enrolledBy,
      action: 'BIOMETRIC_ENROLLED',
      entityType: 'BiometricTemplate',
      entityId: template.id,
      newValues: { userId: data.userId, quality: data.quality },
    });

    return template;
  }

  async matchTemplate(biometricData: string): Promise<{ userId: string; confidence: number } | null> {
    const db = getDb();
    const templates = await db('biometric_templates');
    const encryptedInput = this.encrypt(biometricData);

    for (const template of templates) {
      try {
        // In production, decrypt and compare using biometric SDK
        // Simplified: direct encrypted match
        if (template.encrypted_template === encryptedInput) {
          return { userId: template.user_id, confidence: 95 };
        }
      } catch (error) {
        logger.error('Failed to compare biometric template', { templateId: template.id });
      }
    }

    return null;
  }

  async hasEnrollment(userId: string): Promise<boolean> {
    const db = getDb();
    const template = await db('biometric_templates').where({ user_id: userId }).first();
    return !!template;
  }
}
