// ตั้งค่าการเชื่อมต่อฐานข้อมูล

require('dotenv').config();
const { Pool, types} = require('pg');

types.setTypeParser(1082, (value) => value);
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

modules.exports = pool;
