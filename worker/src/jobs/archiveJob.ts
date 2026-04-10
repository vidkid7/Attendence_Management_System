import knex from 'knex';

const db = knex({
  client: 'pg',
  connection: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'attendance_system',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  },
});

export async function processArchiveJob(data: any): Promise<void> {
  const archiveYearsThreshold = parseInt(process.env.ARCHIVE_YEARS_THRESHOLD || '2');
  const cutoffDate = new Date();
  cutoffDate.setFullYear(cutoffDate.getFullYear() - archiveYearsThreshold);

  const tenants = await db('tenants').where('is_active', true).select('id', 'slug');

  for (const tenant of tenants) {
    const schema = `tenant_${tenant.id}`;

    // Archive old attendance records
    const attendanceCount = await db.raw(`
      INSERT INTO "${schema}".archives (id, archive_type, original_table, data, archived_at, academic_year)
      SELECT gen_random_uuid(), 'attendance', 'attendance_records',
             row_to_json(ar)::jsonb, NOW(),
             EXTRACT(YEAR FROM cs.session_date)::text
      FROM "${schema}".attendance_records ar
      JOIN "${schema}".class_sessions cs ON ar.session_id = cs.id
      WHERE cs.session_date < $1
      AND ar.id NOT IN (SELECT (data->>'id')::uuid FROM "${schema}".archives WHERE archive_type = 'attendance')
    `, [cutoffDate.toISOString()]);

    // Archive old audit logs
    const auditCount = await db.raw(`
      INSERT INTO "${schema}".archives (id, archive_type, original_table, data, archived_at, academic_year)
      SELECT gen_random_uuid(), 'audit_log', 'audit_logs',
             row_to_json(al)::jsonb, NOW(),
             EXTRACT(YEAR FROM al.created_at)::text
      FROM "${schema}".audit_logs al
      WHERE al.created_at < $1
      AND al.id NOT IN (SELECT (data->>'id')::uuid FROM "${schema}".archives WHERE archive_type = 'audit_log')
    `, [cutoffDate.toISOString()]);

    console.log(`Archived data for tenant ${tenant.slug}`);
  }
}
