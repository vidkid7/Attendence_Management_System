const { Client } = require('pg');

const client = new Client({
  host: 'mainline.proxy.rlwy.net',
  port: 49836,
  database: 'railway',
  user: 'postgres',
  password: 'nJDPHyNwZbazGIsHBxGJChkWqqVOeZdg',
  ssl: { rejectUnauthorized: false },
});

async function checkSchema() {
  try {
    await client.connect();

    // Check users table columns
    const usersColumns = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'users' 
      ORDER BY ordinal_position;
    `);
    console.log('📋 Users table columns:');
    usersColumns.rows.forEach((col) => {
      console.log(`  - ${col.column_name}: ${col.data_type}`);
    });

    // Check notifications table columns
    const notifColumns = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'notifications' 
      ORDER BY ordinal_position;
    `);
    console.log('\n📋 Notifications table columns:');
    notifColumns.rows.forEach((col) => {
      console.log(`  - ${col.column_name}: ${col.data_type}`);
    });
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.end();
  }
}

checkSchema();
