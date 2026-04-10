import { getDb } from '../config/database';
import { createAppError } from '../middleware/errorHandler';
import { AuditService } from './auditService';

export class SchoolService {
  private auditService = new AuditService();

  async createSchool(data: {
    tenantId: string;
    name: string;
    address?: string;
    contactEmail?: string;
    contactPhone?: string;
  }, createdBy: string) {
    const db = getDb();
    const [school] = await db('schools').insert({
      tenant_id: data.tenantId,
      name: data.name,
      address: data.address,
      contact_email: data.contactEmail,
      contact_phone: data.contactPhone,
    }).returning('*');

    await this.auditService.log({
      userId: createdBy,
      action: 'SCHOOL_CREATED',
      entityType: 'School',
      entityId: school.id,
      newValues: { name: data.name },
    });

    return school;
  }

  async getSchools(tenantId: string) {
    const db = getDb();
    return db('schools').where({ tenant_id: tenantId }).orderBy('name');
  }

  async getSchool(schoolId: string) {
    const db = getDb();
    const school = await db('schools').where({ id: schoolId }).first();
    if (!school) throw createAppError('School not found', 404, 'SCHOOL_NOT_FOUND');
    return school;
  }

  async updateSchool(schoolId: string, data: Record<string, any>, updatedBy: string) {
    const db = getDb();
    const old = await db('schools').where({ id: schoolId }).first();
    const [school] = await db('schools').where({ id: schoolId }).update({
      ...data,
      updated_at: new Date(),
    }).returning('*');

    await this.auditService.log({
      userId: updatedBy,
      action: 'SCHOOL_UPDATED',
      entityType: 'School',
      entityId: schoolId,
      oldValues: old,
      newValues: data,
    });

    return school;
  }

  // Department management
  async createDepartment(schoolId: string, name: string, createdBy: string) {
    const db = getDb();
    const [dept] = await db('departments').insert({
      school_id: schoolId,
      name,
    }).returning('*');
    return dept;
  }

  async getDepartments(schoolId: string) {
    return getDb()('departments').where({ school_id: schoolId }).orderBy('name');
  }

  // Class management
  async createClass(data: {
    schoolId: string;
    name: string;
    level?: number;
    category?: string;
  }) {
    const db = getDb();
    const [cls] = await db('classes').insert({
      school_id: data.schoolId,
      name: data.name,
      level: data.level,
      category: data.category,
    }).returning('*');
    return cls;
  }

  async getClasses(schoolId: string) {
    return getDb()('classes').where({ school_id: schoolId }).orderBy('level', 'name');
  }

  // Section management
  async createSection(data: { classId: string; name: string }) {
    const db = getDb();
    const [section] = await db('sections').insert({
      class_id: data.classId,
      name: data.name,
    }).returning('*');
    return section;
  }

  async getSections(classId: string) {
    return getDb()('sections').where({ class_id: classId }).orderBy('name');
  }

  // Subject management
  async createSubject(data: {
    schoolId: string;
    name: string;
    code: string;
  }) {
    const db = getDb();
    const [subject] = await db('subjects').insert({
      school_id: data.schoolId,
      name: data.name,
      code: data.code,
    }).returning('*');
    return subject;
  }

  async getSubjects(schoolId: string) {
    return getDb()('subjects').where({ school_id: schoolId }).orderBy('name');
  }

  // Teacher assignment
  async assignTeacher(data: {
    staffId: string;
    sectionId: string;
    subjectId: string;
    isClassTeacher?: boolean;
  }) {
    const db = getDb();
    const [assignment] = await db('teacher_assignments').insert({
      staff_id: data.staffId,
      section_id: data.sectionId,
      subject_id: data.subjectId,
      is_class_teacher: data.isClassTeacher || false,
    }).returning('*');
    return assignment;
  }

  async getTeacherAssignments(filters: { staffId?: string; sectionId?: string }) {
    const db = getDb();
    let query = db('teacher_assignments as ta')
      .join('staff as s', 'ta.staff_id', 's.id')
      .join('sections as se', 'ta.section_id', 'se.id')
      .join('subjects as su', 'ta.subject_id', 'su.id');

    if (filters.staffId) query = query.where('ta.staff_id', filters.staffId);
    if (filters.sectionId) query = query.where('ta.section_id', filters.sectionId);

    return query.select('ta.*', 's.full_name as teacher_name', 'se.name as section_name', 'su.name as subject_name');
  }

  // Student transfer
  async transferStudent(data: {
    studentId: string;
    fromSchoolId: string;
    toSchoolId: string;
    fromSectionId?: string;
    toSectionId?: string;
    reason: string;
  }, transferredBy: string) {
    const db = getDb();

    return db.transaction(async (trx) => {
      const [transfer] = await trx('student_transfers').insert({
        student_id: data.studentId,
        from_school_id: data.fromSchoolId,
        to_school_id: data.toSchoolId,
        from_section_id: data.fromSectionId,
        to_section_id: data.toSectionId,
        reason: data.reason,
        transferred_by: transferredBy,
        transfer_date: new Date(),
      }).returning('*');

      // Update student's school and section
      await trx('students').where({ id: data.studentId }).update({
        school_id: data.toSchoolId,
        section_id: data.toSectionId || null,
      });

      await this.auditService.log({
        userId: transferredBy,
        action: 'STUDENT_TRANSFERRED',
        entityType: 'Student',
        entityId: data.studentId,
        oldValues: { schoolId: data.fromSchoolId, sectionId: data.fromSectionId },
        newValues: { schoolId: data.toSchoolId, sectionId: data.toSectionId },
      });

      return transfer;
    });
  }

  async getStudents(filters: { schoolId?: string; classId?: string; sectionId?: string; search?: string }) {
    const db = getDb();
    let query = db('students as st')
      .leftJoin('sections as sec', 'st.section_id', 'sec.id')
      .leftJoin('classes as cls', 'sec.class_id', 'cls.id')
      .select(
        'st.id', 'st.full_name', 'st.roll_number', 'st.school_id',
        'st.enrollment_date', 'st.section_id', 'st.created_at',
        'sec.name as section_name', 'cls.id as class_id', 'cls.name as class_name',
      );

    if (filters.schoolId) query = query.where('st.school_id', filters.schoolId);
    if (filters.sectionId) query = query.where('st.section_id', filters.sectionId);
    if (filters.classId) query = query.where('cls.id', filters.classId);
    if (filters.search) query = query.where('st.full_name', 'ilike', `%${filters.search}%`);

    return query.orderBy('cls.level').orderBy('cls.name').orderBy('st.roll_number');
  }

  async getStaff(filters: { schoolId?: string; departmentId?: string; search?: string }) {
    const db = getDb();
    let query = db('staff as s')
      .leftJoin('departments as d', 's.department_id', 'd.id')
      .select(
        's.id', 's.full_name', 's.email', 's.phone', 's.role',
        's.school_id', 's.department_id', 's.is_active', 's.created_at',
        'd.name as department_name',
      );

    if (filters.schoolId) query = query.where('s.school_id', filters.schoolId);
    if (filters.departmentId) query = query.where('s.department_id', filters.departmentId);
    if (filters.search) query = query.where('s.full_name', 'ilike', `%${filters.search}%`);

    return query.orderBy('s.full_name');
  }
}
