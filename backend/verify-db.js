const { Client } = require('pg');

const client = new Client({
  host: 'mainline.proxy.rlwy.net',
  port: 49836,
  database: 'railway',
  user: 'postgres',
  password: 'nJDPHyNwZbazGIsHBxGJChkWqqVOeZdg',
  ssl: { rejectUnauthorized: false },
});

async function verifyDatabase() {
  try {
    await client.connect();
    console.log('✅ Successfully connected to PostgreSQL database!');

    // Get list of tables
    const result = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);

    console.log('\n📊 Tables created in the database:');
    result.rows.forEach((row, index) => {
      console.log(`${index + 1}. ${row.table_name}`);
    });

    console.log('\n✨ Database is ready for use!');
  } catch (error) {
    console.error('❌ Error connecting to database:', error.message);
  } finally {
    await client.end();
  }
}

verifyDatabase();
