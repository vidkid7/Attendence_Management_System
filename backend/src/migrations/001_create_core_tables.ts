import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Public schema tables (shared across tenants)

  // Tenants table
  await knex.schema.createTable('tenants', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('municipality_name').notNullable();
    table.string('contact_email').notNullable();
    table.string('contact_phone');
    table.string('schema_name').notNullable().unique();
    table.jsonb('configuration').defaultTo('{}');
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);
  });

  // Users table (global - includes Platform_Admin)
  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tenant_id').references('id').inTable('tenants').onDelete('SET NULL');
    table.string('username').notNullable().unique();
    table.string('email').notNullable().unique();
    table.string('password_hash').notNullable();
    table.enum('role', ['Platform_Admin', 'Municipality_Admin', 'School_Admin', 'Teacher_Admin']).notNullable();
    table.uuid('school_id');
    table.boolean('mfa_enabled').defaultTo(false);
    table.string('mfa_secret');
    table.string('profile_photo_url');
    table.enum('calendar_preference', ['BS', 'AD']).defaultTo('BS');
    table.boolean('is_active').defaultTo(true);
    table.integer('failed_login_attempts').defaultTo(0);
    table.timestamp('locked_until');
    table.timestamps(true, true);

    table.index(['tenant_id', 'role'], 'idx_user_tenant_role');
    table.index('school_id', 'idx_user_school');
  });

  // Sessions table
  await knex.schema.createTable('sessions', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.uuid('tenant_id').references('id').inTable('tenants').onDelete('CASCADE');
    table.string('access_token_hash').notNullable().unique();
    table.string('refresh_token_hash').notNullable().unique();
    table.timestamp('expires_at').notNullable();
    table.timestamp('refresh_expires_at').notNullable();
    table.string('ip_address');
    table.string('user_agent');
    table.timestamps(true, true);
    table.timestamp('last_activity_at').defaultTo(knex.fn.now());

    table.index('user_id', 'idx_session_user');
    table.index('expires_at', 'idx_session_expires');
  });

  // Password reset tokens
  await knex.schema.createTable('password_reset_tokens', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.string('token_hash').notNullable().unique();
    table.timestamp('expires_at').notNullable();
    table.boolean('is_used').defaultTo(false);
    table.timestamps(true, true);
  });

  // Global audit log (for Platform_Admin actions)
  await knex.schema.createTable('global_audit_logs', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tenant_id').references('id').inTable('tenants');
    table.uuid('user_id').notNullable();
    table.string('action').notNullable();
    table.string('entity_type').notNullable();
    table.string('entity_id');
    table.jsonb('old_values');
    table.jsonb('new_values');
    table.string('ip_address');
    table.string('user_agent');
    table.timestamp('timestamp').defaultTo(knex.fn.now());

    table.index(['tenant_id', 'timestamp'], 'idx_global_audit_tenant_timestamp');
    table.index('user_id', 'idx_global_audit_user');
    table.index(['entity_type', 'entity_id'], 'idx_global_audit_entity');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('global_audit_logs');
  await knex.schema.dropTableIfExists('password_reset_tokens');
  await knex.schema.dropTableIfExists('sessions');
  await knex.schema.dropTableIfExists('users');
  await knex.schema.dropTableIfExists('tenants');
}
