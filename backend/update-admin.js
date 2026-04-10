const { Client } = require('pg');

const client = new Client({
  host: 'mainline.proxy.rlwy.net',
  port: 49836,
  database: 'railway',
  user: 'postgres',
  password: 'nJDPHyNwZbazGIsHBxGJChkWqqVOeZdg',
  ssl: { rejectUnauthorized: false },
});

async function updateAdmin() {
  try {
    await client.connect();

    await client.query(`
      UPDATE users 
      SET full_name = 'Platform Administrator',
          phone = '+977-1-1234567'
      WHERE email = 'admin@attendance.com'
    `);

    console.log('✅ Admin user updated with full_name and phone');
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.end();
  }
}

updateAdmin();
