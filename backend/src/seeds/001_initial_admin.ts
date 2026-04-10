import { Knex } from 'knex';
import bcrypt from 'bcrypt';
import { v4 as uuid } from 'uuid';

export async function seed(knex: Knex): Promise<void> {
  // Check if platform admin tenant already exists
  const existingTenant = await knex('tenants').where({ schema_name: 'platform' }).first();

  if (existingTenant) {
    console.log('Initial admin already exists, skipping seed');
    return;
  }

  // Create platform admin tenant
  const tenantId = uuid();
  await knex('tenants').insert({
    id: tenantId,
    municipality_name: 'Platform Administration',
    contact_email: 'admin@attendance.com',
    contact_phone: '+977-1-1234567',
    schema_name: 'platform',
    configuration: JSON.stringify({}),
    is_active: true,
    created_at: knex.fn.now(),
    updated_at: knex.fn.now(),
  });

  // Create platform admin user
  const userId = uuid();
  const hashedPassword = await bcrypt.hash('admin123', 10);

  await knex('users').insert({
    id: userId,
    tenant_id: tenantId,
    username: 'admin',
    email: 'admin@attendance.com',
    password_hash: hashedPassword,
    role: 'Platform_Admin',
    mfa_enabled: false,
    calendar_preference: 'BS',
    is_active: true,
    failed_login_attempts: 0,
    created_at: knex.fn.now(),
    updated_at: knex.fn.now(),
  });

  console.log('✅ Initial admin user created successfully!');
  console.log('📧 Email: admin@attendance.com');
  console.log('🔑 Password: admin123');
  console.log('⚠️  Please change this password after first login!');
}
