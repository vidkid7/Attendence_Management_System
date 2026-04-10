import { getDb } from '../config/database';
import { createAppError } from '../middleware/errorHandler';
import { AuditService } from './auditService';

export class HolidayService {
  private auditService = new AuditService();

  async createHoliday(data: {
    schoolId: string;
    name: string;
    date: string;
    isRecurring?: boolean;
  }, createdBy: string) {
    const db = getDb();

    const existing = await db('holidays')
      .where({ school_id: data.schoolId, date: data.date })
      .first();
    if (existing) {
      throw createAppError('Holiday already exists for this date', 409);
    }

    const [holiday] = await db('holidays').insert({
      school_id: data.schoolId,
      name: data.name,
      date: data.date,
      is_recurring: data.isRecurring || false,
    }).returning('*');

    await this.auditService.log({
      userId: createdBy,
      action: 'HOLIDAY_CREATED',
      entityType: 'Holiday',
      entityId: holiday.id,
      newValues: { name: data.name, date: data.date },
    });

    return holiday;
  }

  async getHolidays(schoolId: string, year?: number) {
    const db = getDb();
    let query = db('holidays').where({ school_id: schoolId });

    if (year) {
      const startDate = `${year}-01-01`;
      const endDate = `${year}-12-31`;
      query = query.where('date', '>=', startDate).where('date', '<=', endDate);
    }

    return query.orderBy('date');
  }

  async deleteHoliday(holidayId: string, deletedBy: string) {
    const db = getDb();
    const holiday = await db('holidays').where({ id: holidayId }).first();
    if (!holiday) throw createAppError('Holiday not found', 404);

    await db('holidays').where({ id: holidayId }).delete();

    await this.auditService.log({
      userId: deletedBy,
      action: 'HOLIDAY_DELETED',
      entityType: 'Holiday',
      entityId: holidayId,
      oldValues: holiday,
    });
  }

  async isHoliday(schoolId: string, date: string): Promise<boolean> {
    const db = getDb();
    const holiday = await db('holidays').where({ school_id: schoolId, date }).first();
    return !!holiday;
  }
}
