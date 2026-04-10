import { getDb } from '../config/database';
import { createAppError } from '../middleware/errorHandler';
import { AuditService } from './auditService';

export class ClassSessionService {
  private auditService = new AuditService();

  async createSession(data: {
    sectionId: string;
    subjectId?: string;
    teacherId?: string;
    sessionDate: string;
    startTime: string;
    endTime?: string;
    gracePeriodMinutes?: number;
  }, createdBy: string) {
    const db = getDb();

    const [session] = await db('class_sessions').insert({
      section_id: data.sectionId,
      subject_id: data.subjectId,
      teacher_id: data.teacherId,
      session_date: data.sessionDate,
      start_time: data.startTime,
      end_time: data.endTime,
      grace_period_minutes: data.gracePeriodMinutes || 15,
    }).returning('*');

    return session;
  }

  async getSessions(filters: {
    sectionId?: string;
    teacherId?: string;
    date?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const db = getDb();
    let query = db('class_sessions as cs')
      .leftJoin('subjects as s', 'cs.subject_id', 's.id')
      .leftJoin('sections as se', 'cs.section_id', 'se.id');

    if (filters.sectionId) query = query.where('cs.section_id', filters.sectionId);
    if (filters.teacherId) query = query.where('cs.teacher_id', filters.teacherId);
    if (filters.date) query = query.where('cs.session_date', filters.date);
    if (filters.startDate) query = query.where('cs.session_date', '>=', filters.startDate);
    if (filters.endDate) query = query.where('cs.session_date', '<=', filters.endDate);

    return query
      .select('cs.*', 's.name as subject_name', 'se.name as section_name')
      .orderBy('cs.session_date')
      .orderBy('cs.start_time');
  }

  async getSessionById(sessionId: string) {
    const db = getDb();
    const session = await db('class_sessions').where({ id: sessionId }).first();
    if (!session) throw createAppError('Session not found', 404);
    return session;
  }

  async getActiveSession(sectionId: string): Promise<any | null> {
    const db = getDb();
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const currentTime = now.toTimeString().split(' ')[0];

    return db('class_sessions')
      .where({ section_id: sectionId, session_date: today })
      .where('start_time', '<=', currentTime)
      .where(function () {
        this.whereNull('end_time').orWhere('end_time', '>=', currentTime);
      })
      .first();
  }

  async getSessionAttendance(sessionId: string) {
    const db = getDb();
    const records = await db('attendance_records as ar')
      .join('users as u', 'ar.user_id', 'u.id')
      .where('ar.session_id', sessionId)
      .select('ar.*', 'u.full_name', 'u.email');

    const summary = {
      total: records.length,
      present: records.filter(r => r.status === 'Present').length,
      late: records.filter(r => r.status === 'Late').length,
      absent: records.filter(r => r.status === 'Absent').length,
    };

    return { records, summary };
  }
}
