const { Client } = require('pg');

const client = new Client({
  host: 'mainline.proxy.rlwy.net',
  port: 49836,
  database: 'railway',
  user: 'postgres',
  password: 'nJDPHyNwZbazGIsHBxGJChkWqqVOeZdg',
  ssl: { rejectUnauthorized: false },
});

async function checkUser() {
  try {
    await client.connect();
    console.log('✅ Connected to database\n');

    // Check tenants
    const tenants = await client.query('SELECT * FROM tenants');
    console.log('📊 Tenants:', tenants.rows.length);
    tenants.rows.forEach((t) => {
      console.log(`  - ${t.municipality_name} (${t.schema_name})`);
    });

    // Check users
    const users = await client.query('SELECT id, username, email, role, is_active FROM users');
    console.log('\n👥 Users:', users.rows.length);
    users.rows.forEach((u) => {
      console.log(`  - ${u.email} (${u.role}) - Active: ${u.is_active}`);
    });
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.end();
  }
}

checkUser();
