import { Knex } from 'knex';

/**
 * Creates the tenant-scoped tables for schools, classes, sections, subjects, etc.
 * These will be created in each tenant's schema.
 */
export async function up(knex: Knex): Promise<void> {
  // Schools table
  await knex.schema.createTable('schools', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tenant_id').notNullable();
    table.string('name').notNullable();
    table.enum('affiliation', ['Government', 'Community', 'Private', 'Institutional']).notNullable();
    table.string('address');
    table.string('contact_email');
    table.string('contact_phone');
    table.jsonb('configuration').defaultTo('{}');
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);

    table.index('tenant_id', 'idx_school_tenant');
  });

  // Departments table
  await knex.schema.createTable('departments', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('school_id').notNullable().references('id').inTable('schools').onDelete('CASCADE');
    table.string('name').notNullable();
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);

    table.unique(['school_id', 'name']);
  });

  // Classes table
  await knex.schema.createTable('classes', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('school_id').notNullable().references('id').inTable('schools').onDelete('CASCADE');
    table.integer('level').notNullable(); // 1-12, -1=Nursery, -2=LKG, -3=UKG
    table.string('name').notNullable();
    table.enum('category', ['ECD', 'Basic', 'Secondary', 'HigherSecondary']).notNullable();
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);

    table.index('school_id', 'idx_class_school');
  });

  // Sections table
  await knex.schema.createTable('sections', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('class_id').notNullable().references('id').inTable('classes').onDelete('CASCADE');
    table.string('name').notNullable(); // A, B, C, etc.
    table.integer('capacity').defaultTo(40);
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);

    table.unique(['class_id', 'name']);
  });

  // Subjects table
  await knex.schema.createTable('subjects', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('school_id').notNullable().references('id').inTable('schools').onDelete('CASCADE');
    table.uuid('department_id').notNullable().references('id').inTable('departments').onDelete('RESTRICT');
    table.string('name').notNullable();
    table.string('code').notNullable();
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);

    table.unique(['school_id', 'code']);
    table.index('department_id', 'idx_subject_department');
  });

  // Students table
  await knex.schema.createTable('students', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('school_id').notNullable().references('id').inTable('schools').onDelete('CASCADE');
    table.string('roll_number').notNullable();
    table.string('first_name').notNullable();
    table.string('last_name').notNullable();
    table.date('date_of_birth');
    table.string('guardian_name');
    table.string('guardian_phone');
    table.string('guardian_email');
    table.uuid('current_class_id').references('id').inTable('classes');
    table.uuid('current_section_id').references('id').inTable('sections');
    table.date('enrollment_date').defaultTo(knex.fn.now());
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);

    table.unique(['school_id', 'roll_number']);
    table.index('school_id', 'idx_student_school');
    table.index('current_class_id', 'idx_student_class');
  });

  // Staff table
  await knex.schema.createTable('staff', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('school_id').notNullable().references('id').inTable('schools').onDelete('CASCADE');
    table.string('employee_id').notNullable();
    table.string('first_name').notNullable();
    table.string('last_name').notNullable();
    table.string('email');
    table.string('phone');
    table.uuid('department_id').references('id').inTable('departments');
    table.string('position');
    table.date('hire_date');
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);

    table.unique(['school_id', 'employee_id']);
    table.index('school_id', 'idx_staff_school');
  });

  // Teacher assignments table
  await knex.schema.createTable('teacher_assignments', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('teacher_id').notNullable().references('id').inTable('users');
    table.uuid('subject_id').notNullable().references('id').inTable('subjects').onDelete('RESTRICT');
    table.uuid('class_id').notNullable().references('id').inTable('classes');
    table.uuid('section_id').notNullable().references('id').inTable('sections');
    table.string('academic_year').notNullable();
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);

    table.index('teacher_id', 'idx_assignment_teacher');
    table.index(['class_id', 'section_id'], 'idx_assignment_class_section');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('teacher_assignments');
  await knex.schema.dropTableIfExists('staff');
  await knex.schema.dropTableIfExists('students');
  await knex.schema.dropTableIfExists('subjects');
  await knex.schema.dropTableIfExists('sections');
  await knex.schema.dropTableIfExists('classes');
  await knex.schema.dropTableIfExists('departments');
  await knex.schema.dropTableIfExists('schools');
}
