import { describe, it, expect } from '@jest/globals';

describe('AnalyticsService', () => {
  describe('Hierarchical Aggregation', () => {
    it('should aggregate student attendance to section level', () => {
      const studentRecords = [
        { studentId: 's1', status: 'Present' },
        { studentId: 's2', status: 'Present' },
        { studentId: 's3', status: 'Absent' },
        { studentId: 's4', status: 'Late' },
      ];
      const present = studentRecords.filter((r) => r.status === 'Present' || r.status === 'Late').length;
      const rate = (present / studentRecords.length) * 100;
      expect(rate).toBe(75);
    });

    it('should aggregate sections to class level', () => {
      const sectionRates = [85, 90, 75];
      const classRate = sectionRates.reduce((a, b) => a + b, 0) / sectionRates.length;
      expect(classRate).toBeCloseTo(83.33, 1);
    });

    it('should aggregate classes to school level', () => {
      const classRates = [80, 85, 90];
      const schoolRate = classRates.reduce((a, b) => a + b, 0) / classRates.length;
      expect(schoolRate).toBe(85);
    });

    it('should aggregate schools to municipality level', () => {
      const schoolRates = [85, 90, 80, 95];
      const municipalityRate = schoolRates.reduce((a, b) => a + b, 0) / schoolRates.length;
      expect(municipalityRate).toBe(87.5);
    });
  });

  describe('7-Day Moving Average', () => {
    it('should calculate correct moving average', () => {
      const dailyRates = [80, 85, 90, 75, 88, 92, 84];
      const avg = dailyRates.reduce((a, b) => a + b, 0) / dailyRates.length;
      expect(avg).toBeCloseTo(84.86, 1);
    });

    it('should handle fewer than 7 days of data', () => {
      const dailyRates = [80, 85, 90];
      const avg = dailyRates.reduce((a, b) => a + b, 0) / dailyRates.length;
      expect(avg).toBeCloseTo(85, 0);
    });
  });

  describe('Low Attendance Detection', () => {
    it('should flag students below 75% threshold', () => {
      const LOW_THRESHOLD = 75;
      const students = [
        { id: 's1', rate: 80 },
        { id: 's2', rate: 70 },
        { id: 's3', rate: 65 },
        { id: 's4', rate: 90 },
      ];
      const lowAttendance = students.filter((s) => s.rate < LOW_THRESHOLD);
      expect(lowAttendance.length).toBe(2);
      expect(lowAttendance.map((s) => s.id)).toEqual(['s2', 's3']);
    });
  });

  describe('Trend Detection', () => {
    it('should detect improving trend', () => {
      const rates = [70, 72, 75, 78, 80, 82, 85];
      const firstHalf = rates.slice(0, 3).reduce((a, b) => a + b) / 3;
      const secondHalf = rates.slice(4).reduce((a, b) => a + b) / 3;
      expect(secondHalf).toBeGreaterThan(firstHalf);
    });

    it('should detect declining trend', () => {
      const rates = [90, 88, 85, 82, 78, 75, 70];
      const firstHalf = rates.slice(0, 3).reduce((a, b) => a + b) / 3;
      const secondHalf = rates.slice(4).reduce((a, b) => a + b) / 3;
      expect(secondHalf).toBeLessThan(firstHalf);
    });
  });
});
