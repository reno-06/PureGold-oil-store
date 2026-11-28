const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'puregold_oils'
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL idle client error:', err);
});

module.exports = pool;
