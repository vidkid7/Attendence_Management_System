import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import { getDb } from '../config/database';
import { createAppError } from '../middleware/errorHandler';
import { AuditService } from './auditService';
import { logger } from '../utils/logger';

interface ImportResult {
  total: number;
  imported: number;
  errors: Array<{ row: number; error: string }>;
}

export class ImportExportService {
  private auditService = new AuditService();

  async importStudents(csvContent: string, schoolId: string, importedBy: string): Promise<ImportResult> {
    const db = getDb();
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const result: ImportResult = { total: records.length, imported: 0, errors: [] };

    await db.transaction(async (trx) => {
      for (let i = 0; i < records.length; i++) {
        const row = records[i];
        const rowNum = i + 2; // 1-indexed + header row

        try {
          // Validate required fields
          if (!row.full_name) {
            result.errors.push({ row: rowNum, error: 'Missing required field: full_name' });
            continue;
          }
          if (!row.roll_number) {
            result.errors.push({ row: rowNum, error: 'Missing required field: roll_number' });
            continue;
          }

          // Check duplicate roll number
          const existing = await trx('students')
            .where({ school_id: schoolId, roll_number: row.roll_number })
            .first();

          if (existing) {
            result.errors.push({ row: rowNum, error: `Duplicate roll number: ${row.roll_number}` });
            continue;
          }

          // Insert student
          await trx('students').insert({
            school_id: schoolId,
            section_id: row.section_id || null,
            full_name: row.full_name,
            roll_number: row.roll_number,
            guardian_name: row.guardian_name || null,
            guardian_phone: row.guardian_phone || null,
            date_of_birth: row.date_of_birth || null,
            gender: row.gender || null,
            address: row.address || null,
            admission_date: row.admission_date || new Date().toISOString().split('T')[0],
          });

          result.imported++;
        } catch (error: any) {
          result.errors.push({ row: rowNum, error: error.message });
        }
      }

      await this.auditService.log({
        userId: importedBy,
        action: 'STUDENTS_IMPORTED',
        entityType: 'Student',
        entityId: schoolId,
        newValues: { total: result.total, imported: result.imported, errors: result.errors.length },
      });
    });

    logger.info('Student import completed', { schoolId, ...result });
    return result;
  }

  async importStaff(csvContent: string, schoolId: string, importedBy: string): Promise<ImportResult> {
    const db = getDb();
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const result: ImportResult = { total: records.length, imported: 0, errors: [] };

    await db.transaction(async (trx) => {
      for (let i = 0; i < records.length; i++) {
        const row = records[i];
        const rowNum = i + 2;

        try {
          if (!row.full_name || !row.employee_id || !row.email) {
            result.errors.push({ row: rowNum, error: 'Missing required fields: full_name, employee_id, email' });
            continue;
          }

          const existing = await trx('staff')
            .where({ school_id: schoolId, employee_id: row.employee_id })
            .first();

          if (existing) {
            result.errors.push({ row: rowNum, error: `Duplicate employee ID: ${row.employee_id}` });
            continue;
          }

          await trx('staff').insert({
            school_id: schoolId,
            department_id: row.department_id || null,
            full_name: row.full_name,
            employee_id: row.employee_id,
            email: row.email,
            phone: row.phone || null,
            designation: row.designation || null,
            join_date: row.join_date || new Date().toISOString().split('T')[0],
          });

          result.imported++;
        } catch (error: any) {
          result.errors.push({ row: rowNum, error: error.message });
        }
      }
    });

    return result;
  }

  async exportStudents(schoolId: string, filters?: { sectionId?: string }) {
    const db = getDb();
    let query = db('students').where({ school_id: schoolId });
    if (filters?.sectionId) query = query.where({ section_id: filters.sectionId });

    const students = await query.orderBy('full_name');
    return stringify(students, {
      header: true,
      columns: ['roll_number', 'full_name', 'guardian_name', 'guardian_phone', 'date_of_birth', 'gender', 'address'],
    });
  }

  async exportAttendance(schoolId: string, params: {
    startDate: string;
    endDate: string;
    sectionId?: string;
  }) {
    const db = getDb();
    let query = db('attendance_records as ar')
      .join('users as u', 'ar.user_id', 'u.id')
      .join('class_sessions as cs', 'ar.session_id', 'cs.id')
      .where('u.school_id', schoolId)
      .where('ar.timestamp', '>=', params.startDate)
      .where('ar.timestamp', '<=', params.endDate);

    if (params.sectionId) query = query.where('cs.section_id', params.sectionId);

    const records = await query
      .select('u.full_name', 'u.email', 'ar.status', 'ar.timestamp', 'ar.method', 'cs.subject_id')
      .orderBy('ar.timestamp');

    return stringify(records, {
      header: true,
      columns: ['full_name', 'email', 'status', 'timestamp', 'method', 'subject_id'],
    });
  }
}
