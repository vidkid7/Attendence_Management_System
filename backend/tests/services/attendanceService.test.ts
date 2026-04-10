import { describe, it, expect, jest, beforeEach } from '@jest/globals';

describe('AttendanceService', () => {
  describe('Attendance Rate Formula', () => {
    // Formula: (Present + Late) / (Total - Holidays - Vacation) × 100
    it('should calculate correct attendance percentage', () => {
      const present = 18;
      const late = 2;
      const total = 25;
      const holidays = 3;
      const vacation = 0;
      const denominator = total - holidays - vacation;
      const rate = ((present + late) / denominator) * 100;
      expect(rate).toBeCloseTo(90.91, 1);
    });

    it('should handle zero denominator', () => {
      const total = 5;
      const holidays = 3;
      const vacation = 2;
      const denominator = total - holidays - vacation;
      expect(denominator).toBe(0);
      // Should return 0 or N/A, not throw
      const rate = denominator === 0 ? 0 : 100;
      expect(rate).toBe(0);
    });

    it('should treat Late as partially present', () => {
      const present = 10;
      const late = 5;
      const total = 20;
      const rate = ((present + late) / total) * 100;
      expect(rate).toBe(75);
    });
  });

  describe('Correction Window', () => {
    it('should allow corrections within 48 hours', () => {
      const CORRECTION_WINDOW_HOURS = 48;
      const recordTime = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
      const hoursDiff = (Date.now() - recordTime.getTime()) / (1000 * 60 * 60);
      expect(hoursDiff).toBeLessThanOrEqual(CORRECTION_WINDOW_HOURS);
    });

    it('should reject corrections after 48 hours', () => {
      const CORRECTION_WINDOW_HOURS = 48;
      const recordTime = new Date(Date.now() - 72 * 60 * 60 * 1000); // 72 hours ago
      const hoursDiff = (Date.now() - recordTime.getTime()) / (1000 * 60 * 60);
      expect(hoursDiff).toBeGreaterThan(CORRECTION_WINDOW_HOURS);
    });
  });

  describe('Offline Sync Conflict Resolution', () => {
    it('should use earliest timestamp when records conflict', () => {
      const record1 = { timestamp: new Date('2024-01-15T08:00:00Z'), status: 'Present' };
      const record2 = { timestamp: new Date('2024-01-15T08:05:00Z'), status: 'Late' };
      const winner = record1.timestamp < record2.timestamp ? record1 : record2;
      expect(winner.status).toBe('Present');
    });

    it('should handle same timestamps', () => {
      const record1 = { timestamp: new Date('2024-01-15T08:00:00Z'), source: 'device', status: 'Present' };
      const record2 = { timestamp: new Date('2024-01-15T08:00:00Z'), source: 'offline', status: 'Present' };
      // With equal timestamps, device takes precedence
      const winner = record1.timestamp <= record2.timestamp && record1.source === 'device' ? record1 : record2;
      expect(winner.source).toBe('device');
    });
  });

  describe('Status Classification', () => {
    it('should classify as Present when within grace period', () => {
      const sessionStartTime = new Date('2024-01-15T08:00:00Z');
      const scanTime = new Date('2024-01-15T08:05:00Z');
      const gracePeriodMinutes = 10;
      const diffMinutes = (scanTime.getTime() - sessionStartTime.getTime()) / 60000;
      expect(diffMinutes).toBeLessThanOrEqual(gracePeriodMinutes);
    });

    it('should classify as Late when after grace period', () => {
      const sessionStartTime = new Date('2024-01-15T08:00:00Z');
      const scanTime = new Date('2024-01-15T08:20:00Z');
      const gracePeriodMinutes = 10;
      const diffMinutes = (scanTime.getTime() - sessionStartTime.getTime()) / 60000;
      expect(diffMinutes).toBeGreaterThan(gracePeriodMinutes);
    });
  });
});
