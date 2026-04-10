import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Add missing columns to users table
  await knex.schema.alterTable('users', (table) => {
    table.string('full_name');
    table.string('phone');
  });

  // Update existing users to have a full_name (use username as fallback)
  await knex.raw(`
    UPDATE users 
    SET full_name = COALESCE(username, email)
    WHERE full_name IS NULL
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('full_name');
    table.dropColumn('phone');
  });
}
