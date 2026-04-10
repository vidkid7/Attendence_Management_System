import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Devices table
  await knex.schema.createTable('devices', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('school_id').notNullable().references('id').inTable('schools').onDelete('CASCADE');
    table.string('device_identifier').notNullable().unique();
    table.string('location');
    table.enum('status', ['Online', 'Offline', 'Maintenance', 'Decommissioned']).defaultTo('Offline');
    table.string('firmware_version');
    table.timestamp('last_seen');
    table.date('installation_date');
    table.jsonb('configuration').defaultTo('{"scanTimeoutSeconds":10,"qualityThreshold":60,"offlineStorageCapacity":1000}');
    table.uuid('replaced_by').references('id').inTable('devices');
    table.timestamps(true, true);

    table.index(['school_id', 'status'], 'idx_device_school_status');
  });

  // Biometric templates
  await knex.schema.createTable('biometric_templates', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').notNullable().unique();
    table.text('encrypted_template').notNullable();
    table.integer('quality').notNullable();
    table.uuid('enrolled_by').notNullable();
    table.timestamp('enrolled_at').defaultTo(knex.fn.now());
    table.timestamps(true, true);
  });

  // Class sessions table
  await knex.schema.createTable('class_sessions', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('section_id').notNullable().references('id').inTable('sections').onDelete('CASCADE');
    table.uuid('subject_id').notNullable().references('id').inTable('subjects');
    table.uuid('teacher_id').notNullable().references('id').inTable('users');
    table.timestamp('start_time').notNullable();
    table.timestamp('end_time').notNullable();
    table.integer('late_threshold_minutes').defaultTo(15);
    table.integer('absent_threshold_minutes').defaultTo(30);
    table.integer('grace_period_minutes').defaultTo(5);
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);

    table.index(['section_id', 'start_time'], 'idx_session_section_time');
    table.index('teacher_id', 'idx_session_teacher');
    table.index('subject_id', 'idx_session_subject');
  });

  // Attendance records table
  await knex.schema.createTable('attendance_records', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').notNullable();
    table.enum('user_type', ['Student', 'Staff']).notNullable();
    table.uuid('session_id').notNullable().references('id').inTable('class_sessions');
    table.enum('status', ['Present', 'Late', 'Absent']).notNullable();
    table.timestamp('timestamp').notNullable();
    table.enum('source', ['Biometric', 'Manual', 'OfflineSync']).notNullable();
    table.uuid('device_id').references('id').inTable('devices');
    table.uuid('created_by');
    table.timestamp('modified_at');
    table.uuid('modified_by');
    table.string('modification_reason');
    table.boolean('is_offline_sync').defaultTo(false);
    table.boolean('is_flagged').defaultTo(false);
    table.timestamps(true, true);

    table.unique(['user_id', 'session_id'], 'idx_attendance_user_session');
    table.index(['user_id', 'timestamp'], 'idx_attendance_user_timestamp');
    table.index('session_id', 'idx_attendance_session');
    table.index('device_id', 'idx_attendance_device');
    table.index('created_at', 'idx_attendance_created');
  });

  // Holidays table
  await knex.schema.createTable('holidays', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('school_id').notNullable().references('id').inTable('schools').onDelete('CASCADE');
    table.string('name').notNullable();
    table.date('date').notNullable();
    table.boolean('is_recurring').defaultTo(false);
    table.timestamps(true, true);

    table.index('school_id', 'idx_holiday_school');
  });

  // Leave requests table
  await knex.schema.createTable('leave_requests', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').notNullable();
    table.enum('user_type', ['Student', 'Staff']).notNullable();
    table.enum('leave_type', ['Sick', 'Casual', 'Authorized']).notNullable();
    table.date('start_date').notNullable();
    table.date('end_date').notNullable();
    table.text('reason');
    table.enum('status', ['Pending', 'Approved', 'Rejected']).defaultTo('Pending');
    table.uuid('requested_by').notNullable();
    table.uuid('reviewed_by');
    table.timestamp('reviewed_at');
    table.text('review_notes');
    table.timestamps(true, true);

    table.index('user_id', 'idx_leave_user');
  });

  // Audit logs table (tenant-scoped)
  await knex.schema.createTable('audit_logs', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tenant_id');
    table.uuid('user_id').notNullable();
    table.string('action').notNullable();
    table.string('entity_type').notNullable();
    table.string('entity_id');
    table.jsonb('old_values');
    table.jsonb('new_values');
    table.string('ip_address');
    table.string('user_agent');
    table.timestamp('timestamp').defaultTo(knex.fn.now());

    table.index(['tenant_id', 'timestamp'], 'idx_audit_tenant_timestamp');
    table.index('user_id', 'idx_audit_user');
    table.index(['entity_type', 'entity_id'], 'idx_audit_entity');
  });

  // Report jobs table
  await knex.schema.createTable('report_jobs', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('type').notNullable();
    table.enum('format', ['PDF', 'CSV']).notNullable();
    table.jsonb('filters').defaultTo('{}');
    table.uuid('requested_by').notNullable();
    table.enum('status', ['Queued', 'Processing', 'Completed', 'Failed']).defaultTo('Queued');
    table.string('file_url');
    table.text('error_message');
    table.timestamp('completed_at');
    table.timestamp('expires_at');
    table.timestamp('first_downloaded_at');
    table.timestamps(true, true);

    table.index('requested_by', 'idx_report_requested_by');
    table.index('status', 'idx_report_status');
  });

  // Report schedules table
  await knex.schema.createTable('report_schedules', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('type').notNullable();
    table.enum('format', ['PDF', 'CSV']).notNullable();
    table.jsonb('filters').defaultTo('{}');
    table.string('schedule').notNullable(); // cron expression
    table.specificType('recipients', 'text[]');
    table.uuid('created_by').notNullable();
    table.boolean('is_active').defaultTo(true);
    table.timestamp('last_run_at');
    table.timestamp('next_run_at');
    table.timestamps(true, true);
  });

  // Notifications table
  await knex.schema.createTable('notifications', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').notNullable();
    table.string('type').notNullable();
    table.string('title').notNullable();
    table.text('message').notNullable();
    table.enum('severity', ['Info', 'Warning', 'Error']).defaultTo('Info');
    table.string('action_url');
    table.boolean('is_read').defaultTo(false);
    table.timestamps(true, true);

    table.index(['user_id', 'is_read'], 'idx_notification_user');
  });

  // Student transfers table
  await knex.schema.createTable('student_transfers', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('student_id').notNullable().references('id').inTable('students');
    table.uuid('from_school_id').notNullable().references('id').inTable('schools');
    table.uuid('to_school_id').notNullable().references('id').inTable('schools');
    table.date('transfer_date').notNullable();
    table.uuid('initiated_by').notNullable();
    table.timestamps(true, true);
  });

  // Archives table
  await knex.schema.createTable('archives', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('entity_type').notNullable();
    table.date('start_date').notNullable();
    table.date('end_date').notNullable();
    table.string('file_path').notNullable();
    table.integer('record_count').notNullable();
    table.string('checksum');
    table.timestamp('archived_at').defaultTo(knex.fn.now());
    table.timestamp('expires_at');
    table.timestamps(true, true);

    table.index('entity_type', 'idx_archive_entity_type');
    table.index('archived_at', 'idx_archive_date');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('archives');
  await knex.schema.dropTableIfExists('student_transfers');
  await knex.schema.dropTableIfExists('notifications');
  await knex.schema.dropTableIfExists('report_schedules');
  await knex.schema.dropTableIfExists('report_jobs');
  await knex.schema.dropTableIfExists('audit_logs');
  await knex.schema.dropTableIfExists('leave_requests');
  await knex.schema.dropTableIfExists('holidays');
  await knex.schema.dropTableIfExists('attendance_records');
  await knex.schema.dropTableIfExists('class_sessions');
  await knex.schema.dropTableIfExists('biometric_templates');
  await knex.schema.dropTableIfExists('devices');
}
