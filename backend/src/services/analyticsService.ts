import { getDb } from '../config/database';
import { getRedis, getTenantCacheKey } from '../config/redis';
import { config } from '../config';
import { logger } from '../utils/logger';

interface AttendanceStats {
  presentCount: number;
  lateCount: number;
  absentCount: number;
  totalSessions: number;
  holidayCount: number;
  approvedLeaveCount: number;
  percentage: number | null;
  scope: string;
}

interface TrendData {
  date: string;
  percentage: number;
  direction: 'Improving' | 'Declining' | 'Stable';
}

export class AnalyticsService {
  /**
   * Calculate attendance percentage:
   * (Present + Late) / (Total Sessions - Holidays - Approved Leaves) × 100
   * Rounded to 2 decimal places.
   * Returns null ("Insufficient Data") if total sessions < 5.
   */
  calculateAttendancePercentage(params: {
    presentCount: number;
    lateCount: number;
    totalSessions: number;
    holidayCount: number;
    approvedLeaveCount: number;
  }): number | null {
    const effectiveSessions = params.totalSessions - params.holidayCount - params.approvedLeaveCount;
    if (effectiveSessions < 5) return null; // Insufficient data
    if (effectiveSessions <= 0) return null;

    const percentage = ((params.presentCount + params.lateCount) / effectiveSessions) * 100;
    return Math.round(percentage * 100) / 100;
  }

  async getStudentStats(studentId: string, startDate: Date, endDate: Date): Promise<AttendanceStats> {
    const db = getDb();

    const records = await db('attendance_records')
      .where('user_id', studentId)
      .whereBetween('timestamp', [startDate, endDate]);

    const presentCount = records.filter((r: any) => r.status === 'Present').length;
    const lateCount = records.filter((r: any) => r.status === 'Late').length;
    const absentCount = records.filter((r: any) => r.status === 'Absent').length;
    const totalSessions = records.length;

    // Count holidays
    const holidays = await db('holidays')
      .whereBetween('date', [startDate, endDate]);
    const holidayCount = holidays.length;

    // Count approved leaves
    const leaves = await db('leave_requests')
      .where({ user_id: studentId, status: 'Approved' })
      .where('start_date', '<=', endDate)
      .where('end_date', '>=', startDate);
    const approvedLeaveCount = leaves.length;

    const percentage = this.calculateAttendancePercentage({
      presentCount, lateCount, totalSessions, holidayCount, approvedLeaveCount,
    });

    return {
      presentCount, lateCount, absentCount, totalSessions,
      holidayCount, approvedLeaveCount, percentage, scope: 'student',
    };
  }

  async getSectionStats(sectionId: string, startDate: Date, endDate: Date): Promise<AttendanceStats> {
    const db = getDb();

    const students = await db('students').where({ current_section_id: sectionId, is_active: true });
    let totalPercentage = 0;
    let validStudents = 0;

    for (const student of students) {
      const stats = await this.getStudentStats(student.id, startDate, endDate);
      if (stats.percentage !== null) {
        totalPercentage += stats.percentage;
        validStudents++;
      }
    }

    const avgPercentage = validStudents > 0 ? Math.round((totalPercentage / validStudents) * 100) / 100 : null;

    return {
      presentCount: 0, lateCount: 0, absentCount: 0, totalSessions: 0,
      holidayCount: 0, approvedLeaveCount: 0,
      percentage: avgPercentage, scope: 'section',
    };
  }

  async getClassStats(classId: string, startDate: Date, endDate: Date): Promise<AttendanceStats> {
    const db = getDb();

    const sections = await db('sections').where({ class_id: classId, is_active: true });
    let totalPercentage = 0;
    let validSections = 0;

    for (const section of sections) {
      const stats = await this.getSectionStats(section.id, startDate, endDate);
      if (stats.percentage !== null) {
        totalPercentage += stats.percentage;
        validSections++;
      }
    }

    const avgPercentage = validSections > 0 ? Math.round((totalPercentage / validSections) * 100) / 100 : null;

    return {
      presentCount: 0, lateCount: 0, absentCount: 0, totalSessions: 0,
      holidayCount: 0, approvedLeaveCount: 0,
      percentage: avgPercentage, scope: 'class',
    };
  }

  async getSchoolStats(schoolId: string, startDate: Date, endDate: Date): Promise<AttendanceStats> {
    const db = getDb();

    const classes = await db('classes').where({ school_id: schoolId, is_active: true });
    let totalPercentage = 0;
    let validClasses = 0;

    for (const cls of classes) {
      const stats = await this.getClassStats(cls.id, startDate, endDate);
      if (stats.percentage !== null) {
        totalPercentage += stats.percentage;
        validClasses++;
      }
    }

    const avgPercentage = validClasses > 0 ? Math.round((totalPercentage / validClasses) * 100) / 100 : null;

    return {
      presentCount: 0, lateCount: 0, absentCount: 0, totalSessions: 0,
      holidayCount: 0, approvedLeaveCount: 0,
      percentage: avgPercentage, scope: 'school',
    };
  }

  async getMunicipalityStats(tenantId: string, startDate: Date, endDate: Date): Promise<AttendanceStats> {
    const db = getDb();

    const schools = await db('schools').where({ tenant_id: tenantId, is_active: true });
    let totalPercentage = 0;
    let validSchools = 0;

    for (const school of schools) {
      const stats = await this.getSchoolStats(school.id, startDate, endDate);
      if (stats.percentage !== null) {
        totalPercentage += stats.percentage;
        validSchools++;
      }
    }

    const avgPercentage = validSchools > 0 ? Math.round((totalPercentage / validSchools) * 100) / 100 : null;

    return {
      presentCount: 0, lateCount: 0, absentCount: 0, totalSessions: 0,
      holidayCount: 0, approvedLeaveCount: 0,
      percentage: avgPercentage, scope: 'municipality',
    };
  }

  async getDailyTrends(scope: { type: string; id: string }, days: number = 30): Promise<TrendData[]> {
    const db = getDb();
    const trends: TrendData[] = [];
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - days * 24 * 60 * 60 * 1000);

    // Calculate 7-day moving average
    for (let i = 6; i < days; i++) {
      const current = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
      const weekStart = new Date(current.getTime() - 6 * 24 * 60 * 60 * 1000);

      let query = db('attendance_records')
        .whereBetween('timestamp', [weekStart, current]);

      const records = await query;
      const total = records.length;
      if (total === 0) continue;

      const present = records.filter((r: any) => r.status === 'Present' || r.status === 'Late').length;
      const percentage = Math.round((present / total) * 10000) / 100;

      const prev = trends.length > 0 ? trends[trends.length - 1].percentage : percentage;
      const diff = percentage - prev;
      const direction = diff > 2 ? 'Improving' : diff < -2 ? 'Declining' : 'Stable';

      trends.push({
        date: current.toISOString().split('T')[0],
        percentage,
        direction,
      });
    }

    return trends;
  }

  async getDashboardData(userId: string, role: string, tenantId?: string, schoolId?: string) {
    const redis = getRedis();
    const cacheKey = `dashboard:${userId}:${role}`;
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    let dashboardData: any = {};

    switch (role) {
      case 'Municipality_Admin':
        if (tenantId) {
          dashboardData = await this.getMunicipalityDashboard(tenantId, thirtyDaysAgo, now);
        }
        break;
      case 'School_Admin':
        if (schoolId) {
          dashboardData = await this.getSchoolDashboard(schoolId, thirtyDaysAgo, now);
        }
        break;
      case 'Teacher_Admin':
        dashboardData = await this.getTeacherDashboard(userId, thirtyDaysAgo, now);
        break;
      case 'Platform_Admin':
        dashboardData = await this.getPlatformDashboard();
        break;
    }

    // Cache with TTL
    await redis.setex(cacheKey, config.cache.dashboardTtl, JSON.stringify(dashboardData));
    return dashboardData;
  }

  async checkLowAttendance(schoolId: string, startDate: Date, endDate: Date) {
    const db = getDb();
    const students = await db('students').where({ school_id: schoolId, is_active: true });
    const lowAttendance: any[] = [];

    for (const student of students) {
      const stats = await this.getStudentStats(student.id, startDate, endDate);
      if (stats.percentage !== null && stats.percentage < config.thresholds.lowAttendanceStudent) {
        lowAttendance.push({
          student,
          percentage: stats.percentage,
          threshold: config.thresholds.lowAttendanceStudent,
        });
      }
    }

    return lowAttendance;
  }

  private async getMunicipalityDashboard(tenantId: string, startDate: Date, endDate: Date) {
    const db = getDb();
    const schools = await db('schools').where({ tenant_id: tenantId, is_active: true });
    const schoolStats = await Promise.all(
      schools.map(async (school: any) => ({
        school,
        stats: await this.getSchoolStats(school.id, startDate, endDate),
      })),
    );
    const trends = await this.getDailyTrends({ type: 'municipality', id: tenantId });

    return { schools: schoolStats, trends, totalSchools: schools.length };
  }

  private async getSchoolDashboard(schoolId: string, startDate: Date, endDate: Date) {
    const db = getDb();

    // Today's date range
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    // Total active students
    const totalRow = await db('students')
      .where({ school_id: schoolId, is_active: true })
      .count('* as count')
      .first();
    const totalStudents = Number(totalRow?.count ?? 0);

    // Today's attendance (students only, via INNER JOIN)
    const todayRecords = await db('attendance_records')
      .join('students', 'attendance_records.user_id', 'students.id')
      .where('students.school_id', schoolId)
      .whereBetween('attendance_records.timestamp', [todayStart, todayEnd])
      .select(
        'attendance_records.id',
        'attendance_records.status',
        'attendance_records.timestamp',
        'students.first_name',
        'students.last_name',
        'students.current_class_id',
      );

    const presentToday = todayRecords.filter((r: any) => r.status === 'Present').length;
    const lateToday    = todayRecords.filter((r: any) => r.status === 'Late').length;
    const absentToday  = todayRecords.filter((r: any) => r.status === 'Absent').length;
    const attendanceRate = totalStudents > 0
      ? Math.round(((presentToday + lateToday) / totalStudents) * 10000) / 100
      : 0;

    // Most-recent 25 records for live feed
    const recentAttendance = [...todayRecords]
      .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 25)
      .map((r: any) => ({
        id: r.id,
        studentName: `${r.first_name} ${r.last_name}`,
        status: r.status,
        timestamp: r.timestamp,
        classId: r.current_class_id,
      }));

    const classes = await db('classes').where({ school_id: schoolId, is_active: true });
    const classStats = await Promise.all(
      classes.map(async (cls: any) => ({
        class: cls,
        stats: await this.getClassStats(cls.id, startDate, endDate),
      })),
    );
    const lowAttendance = await this.checkLowAttendance(schoolId, startDate, endDate);
    const trends = await this.getDailyTrends({ type: 'school', id: schoolId });

    return {
      totalStudents, presentToday, lateToday, absentToday, attendanceRate,
      recentAttendance, classes: classStats, lowAttendance, trends,
    };
  }

  private async getTeacherDashboard(teacherId: string, startDate: Date, endDate: Date) {
    const db = getDb();
    const assignments = await db('teacher_assignments')
      .where({ teacher_id: teacherId, is_active: true })
      .leftJoin('subjects', 'teacher_assignments.subject_id', 'subjects.id')
      .leftJoin('sections', 'teacher_assignments.section_id', 'sections.id')
      .leftJoin('classes', 'teacher_assignments.class_id', 'classes.id');

    return { assignments };
  }

  private async getPlatformDashboard() {
    const db = getDb();
    const tenants = await db('tenants').where({ is_active: true });
    const tenantStats = await Promise.all(
      tenants.map(async (tenant: any) => ({
        tenant,
        schoolCount: await db('schools').where({ tenant_id: tenant.id }).count('* as count').first(),
      })),
    );
    return { tenants: tenantStats };
  }
}
