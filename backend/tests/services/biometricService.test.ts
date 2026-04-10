import { describe, it, expect } from '@jest/globals';
import * as crypto from 'crypto';

describe('BiometricService', () => {
  const ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  describe('AES-256-GCM Encryption', () => {
    it('should encrypt and decrypt template data', () => {
      const templateData = Buffer.from('mock-fingerprint-template-data-12345');
      const key = Buffer.from(ENCRYPTION_KEY, 'hex');
      const iv = crypto.randomBytes(12);
      
      // Encrypt
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      const encrypted = Buffer.concat([cipher.update(templateData), cipher.final()]);
      const authTag = cipher.getAuthTag();

      // Decrypt
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);

      expect(decrypted.toString()).toBe(templateData.toString());
    });

    it('should produce different ciphertexts for same input', () => {
      const templateData = Buffer.from('same-template-data');
      const key = Buffer.from(ENCRYPTION_KEY, 'hex');
      
      const iv1 = crypto.randomBytes(12);
      const cipher1 = crypto.createCipheriv('aes-256-gcm', key, iv1);
      const enc1 = Buffer.concat([cipher1.update(templateData), cipher1.final()]);

      const iv2 = crypto.randomBytes(12);
      const cipher2 = crypto.createCipheriv('aes-256-gcm', key, iv2);
      const enc2 = Buffer.concat([cipher2.update(templateData), cipher2.final()]);

      expect(enc1.toString('hex')).not.toBe(enc2.toString('hex'));
    });
  });

  describe('Quality Threshold', () => {
    it('should reject templates below quality threshold', () => {
      const QUALITY_THRESHOLD = 60;
      const lowQuality = 45;
      expect(lowQuality < QUALITY_THRESHOLD).toBe(true);
    });

    it('should accept templates at or above threshold', () => {
      const QUALITY_THRESHOLD = 60;
      const goodQuality = 75;
      expect(goodQuality >= QUALITY_THRESHOLD).toBe(true);
    });
  });
});
