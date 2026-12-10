// สร้างฐานข้อมูลใหม่จากศูนย์: migrate (รัน db/schema.sql) แล้ว seed ข้อมูลตัวอย่าง
// ใช้ได้ 2 แบบ
//   1) รันจาก command line:  npm run db:setup
//   2) require จากไฟล์ test: const { setupDatabase } = require('../scripts/setup-db');
//                             await setupDatabase();  // รีเซ็ตฐานข้อมูลก่อนทดสอบ

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('../src/db');

const SCHEMA_PATH = path.join(__dirname, '..', 'db', 'schema.sql');

// ต้องเท่ากับรอบ hash ที่ใช้ใน routes/auth.js
const BCRYPT_ROUNDS = 10;

// ผู้ใช้ตัวอย่าง (export ออกไปให้ไฟล์ test ใช้ login ได้)
const SEED_USERS = [
  { email: 'admin@lablend.com', password: 'Admin1234', name: 'Admin', role: 'admin' },
  { email: 'member1@lablend.com', password: 'Member1234', name: 'Somchai Jaidee', role: 'member' },
  { email: 'member2@lablend.com', password: 'Member1234', name: 'Somsri Rakrian', role: 'member' },
];

// อุปกรณ์ตัวอย่าง: available_qty ต้องไม่เกิน total_qty ตาม CHECK ใน schema
const SEED_EQUIPMENT = [
  { name: 'Projector Epson EB-X51', category: 'Presentation', totalQty: 3, availableQty: 3 },
  { name: 'Laptop Dell Latitude 5440', category: 'Computer', totalQty: 5, availableQty: 5 },
  { name: 'Canon EOS M50 Camera', category: 'Camera', totalQty: 2, availableQty: 2 },
  { name: 'Wireless Microphone Shure BLX', category: 'Audio', totalQty: 4, availableQty: 4 },
  { name: 'HDMI Cable 3m', category: 'Accessory', totalQty: 10, availableQty: 10 },
];

// อ่านไฟล์ schema.sql แล้วรันทั้งไฟล์ (ลบตารางเก่า + สร้างตารางใหม่)
// client.query ที่ไม่มี parameter รันหลายคำสั่งในครั้งเดียวได้
async function migrate(client) {
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  await client.query(schemaSql);
}

// ใส่ผู้ใช้ตัวอย่าง (รหัสผ่านถูก hash ไว้ก่อนแล้ว) คืนแถวที่สร้างพร้อม id
async function seedUsers(client, passwordHashes) {
  const users = [];

  for (let i = 0; i < SEED_USERS.length; i++) {
    const { email, name, role } = SEED_USERS[i];
    const { rows } = await client.query(
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, name, role`,
      [email, passwordHashes[i], name, role]
    );
    users.push(rows[0]);
  }

  return users;
}

// ใส่อุปกรณ์ตัวอย่าง คืนแถวที่สร้างพร้อม id
async function seedEquipment(client) {
  const equipment = [];

  for (const item of SEED_EQUIPMENT) {
    const { rows } = await client.query(
      `INSERT INTO equipment (name, category, total_qty, available_qty)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, category, total_qty, available_qty`,
      [item.name, item.category, item.totalQty, item.availableQty]
    );
    equipment.push(rows[0]);
  }

  return equipment;
}

// migrate + seed ภายใน transaction เดียว
// ถ้าพังกลางทาง จะ ROLLBACK ทั้งหมด ฐานข้อมูลจะไม่ค้างครึ่งๆ กลางๆ
// ฟังก์ชันนี้ไม่ปิด pool เพื่อให้ไฟล์ test เรียกซ้ำได้หลายครั้ง
async function setupDatabase() {
  // hash ก่อนเปิด transaction เพราะ bcrypt ช้า (ตั้งใจให้ช้า) จะได้ไม่ถือ transaction ค้างไว้นาน
  const passwordHashes = await Promise.all(
    SEED_USERS.map((user) => bcrypt.hash(user.password, BCRYPT_ROUNDS))
  );

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await migrate(client);
    const users = await seedUsers(client, passwordHashes);
    const equipment = await seedEquipment(client);
    await client.query('COMMIT');
    return { users, equipment };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ส่วนนี้ทำงานเฉพาะตอนรันไฟล์นี้ตรงๆ (npm run db:setup) ไม่ทำงานตอนถูก require
if (require.main === module) {
  setupDatabase()
    .then(({ users, equipment }) => {
      console.log(`Database ready: ${users.length} users, ${equipment.length} equipment`);
      for (const user of SEED_USERS) {
        console.log(`  ${user.role.padEnd(6)} ${user.email} / ${user.password}`);
      }
    })
    .catch((err) => {
      console.error('Database setup failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { setupDatabase, SEED_USERS, SEED_EQUIPMENT };
