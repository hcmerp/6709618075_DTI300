// =========================================================
// api.test.js : Automated Tests ครอบคลุมกรณีทดสอบขั้นต่ำ 13 ข้อในโจทย์
// วิธีรัน: npm test
// ใช้ node:test ที่มากับ Node.js (ไม่ต้องลง library ทดสอบเพิ่ม)
// คำเตือน: test จะรีเซ็ตฐานข้อมูลใหม่ทุกครั้งที่รัน
// =========================================================

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const pool = require('../src/db');
const { setupDatabase } = require('../scripts/setup-db');
const { todayString } = require('../src/utils/validators');

let server;   // เซิร์ฟเวอร์ที่เปิดไว้ระหว่างทดสอบ
let baseUrl;  // เช่น http://localhost:54321
const tokens = {}; // เก็บ token ของ admin, member1, member2

// ---------- ฟังก์ชันช่วย ----------

// ส่ง request ไปที่ API แล้วคืนค่า { status, body }
async function api(method, path, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(baseUrl + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

// ล็อกอินแล้วคืน token
async function login(email, password) {
  const res = await api('POST', '/auth/login', { body: { email, password } });
  return res.body.token;
}

// อ่านจำนวนคงเหลือของอุปกรณ์ตรงจากฐานข้อมูล (เพื่อตรวจผลกระทบต่อข้อมูลจริง)
async function getAvailableQty(equipmentId) {
  const result = await pool.query('SELECT available_qty FROM equipment WHERE id = $1', [equipmentId]);
  return result.rows[0].available_qty;
}

// สร้างวันที่ล่วงหน้า n วันจากวันนี้ (รูปแบบ YYYY-MM-DD)
function daysFromToday(n) {
  const date = new Date(todayString() + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

// ---------- เตรียมก่อนทดสอบ / เก็บกวาดหลังทดสอบ ----------

before(async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
  await setupDatabase(); // รีเซ็ตฐานข้อมูล => รันซ้ำกี่ครั้งก็ได้ผลเหมือนเดิม

  // เปิดเซิร์ฟเวอร์ที่พอร์ตสุ่ม (port 0 = ให้ระบบเลือกพอร์ตว่างให้)
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://localhost:${server.address().port}`;

  tokens.admin = await login('admin@lablend.com', 'Admin1234');
  tokens.member1 = await login('member1@lablend.com', 'Member1234');
  tokens.member2 = await login('member2@lablend.com', 'Member1234');
});

after(async () => {
  server.close();
  await pool.end();
});

// ---------- กรณีทดสอบตามโจทย์ ----------

test('1. ยืมสำเร็จ => 201 และจำนวนคงเหลือลดลง 1', async () => {
  const before = await getAvailableQty(1);
  const res = await api('POST', '/borrows', {
    token: tokens.member1,
    body: { equipment_id: 1, due_date: daysFromToday(7) },
  });
  assert.equal(res.status, 201);
  assert.ok(res.body.id, 'ต้องได้ ID รายการยืมกลับมา');
  assert.equal(await getAvailableQty(1), before - 1);
});

test('2. ยืมอุปกรณ์ที่สต็อกหมด => 409 และจำนวนคงเหลือไม่ติดลบ', async () => {
  // admin สร้างอุปกรณ์ที่มีแค่ 1 ชิ้น แล้วให้ member1 ยืมไปก่อน
  const created = await api('POST', '/equipment', {
    token: tokens.admin,
    body: { name: 'Logic Analyzer', category: 'meter', total_qty: 1 },
  });
  const id = created.body.id;
  await api('POST', '/borrows', { token: tokens.member1, body: { equipment_id: id, due_date: daysFromToday(3) } });

  // member2 มายืมต่อ => ของหมดแล้ว
  const res = await api('POST', '/borrows', {
    token: tokens.member2,
    body: { equipment_id: id, due_date: daysFromToday(3) },
  });
  assert.equal(res.status, 409);
  assert.equal(await getAvailableQty(id), 0);
});

test('3. ไม่ส่ง Token ไปยัง Endpoint ที่ต้องล็อกอิน => 401', async () => {
  const res = await api('GET', '/equipment');
  assert.equal(res.status, 401);
});

test('4. member เรียก POST /equipment => 403', async () => {
  const res = await api('POST', '/equipment', {
    token: tokens.member1,
    body: { name: 'Soldering Iron', category: 'tool', total_qty: 3 },
  });
  assert.equal(res.status, 403);
});

test('5. POST /borrows โดยไม่มี equipment_id => 400', async () => {
  const res = await api('POST', '/borrows', {
    token: tokens.member1,
    body: { due_date: daysFromToday(3) },
  });
  assert.equal(res.status, 400);
});

test('6 & 7. คืนสำเร็จ => 200 (+1) และคืนซ้ำ => 409 (ไม่เพิ่มซ้ำ)', async () => {
  const borrow = await api('POST', '/borrows', {
    token: tokens.member1,
    body: { equipment_id: 2, due_date: daysFromToday(5) },
  });
  const afterBorrow = await getAvailableQty(2);

  // 7. คืนสำเร็จ
  const first = await api('PATCH', `/borrows/${borrow.body.id}/return`, { token: tokens.member1 });
  assert.equal(first.status, 200);
  assert.equal(first.body.status, 'returned');
  assert.equal(await getAvailableQty(2), afterBorrow + 1);

  // 6. คืนซ้ำ
  const second = await api('PATCH', `/borrows/${borrow.body.id}/return`, { token: tokens.member1 });
  assert.equal(second.status, 409);
  assert.equal(await getAvailableQty(2), afterBorrow + 1, 'จำนวนต้องไม่เพิ่มซ้ำ');
});

test('8. member คืนรายการของผู้อื่น => 403 (แต่ admin คืนแทนได้)', async () => {
  const borrow = await api('POST', '/borrows', {
    token: tokens.member2,
    body: { equipment_id: 3, due_date: daysFromToday(5) },
  });

  const res = await api('PATCH', `/borrows/${borrow.body.id}/return`, { token: tokens.member1 });
  assert.equal(res.status, 403);

  const byAdmin = await api('PATCH', `/borrows/${borrow.body.id}/return`, { token: tokens.admin });
  assert.equal(byAdmin.status, 200);
});

test('9. ยืมเกินจำนวนรายการที่กำหนด (3) => 409', async () => {
  // admin ยังไม่มีรายการยืมเลย ยืม 3 ครั้งต้องผ่าน ครั้งที่ 4 ต้องไม่ผ่าน
  for (let i = 0; i < 3; i++) {
    const ok = await api('POST', '/borrows', {
      token: tokens.admin,
      body: { equipment_id: 5, due_date: daysFromToday(2) },
    });
    assert.equal(ok.status, 201);
  }
  const res = await api('POST', '/borrows', {
    token: tokens.admin,
    body: { equipment_id: 5, due_date: daysFromToday(2) },
  });
  assert.equal(res.status, 409);
});

test('10. กำหนดวันคืนเกิน 14 วัน => 400', async () => {
  const res = await api('POST', '/borrows', {
    token: tokens.member2,
    body: { equipment_id: 1, due_date: daysFromToday(15) },
  });
  assert.equal(res.status, 400);
});

test('11. สมัครสมาชิกด้วย Email ที่มีอยู่แล้ว => 409', async () => {
  const res = await api('POST', '/auth/register', {
    body: { email: 'member1@lablend.com', password: 'Password123', name: 'Dup' },
  });
  assert.equal(res.status, 409);
});

test('12. เข้าสู่ระบบด้วยรหัสผ่านไม่ถูกต้อง => 401', async () => {
  const res = await api('POST', '/auth/login', {
    body: { email: 'member1@lablend.com', password: 'wrong-password' },
  });
  assert.equal(res.status, 401);
});

test('13. สมัครสมาชิกโดยส่ง role: admin => ได้ role member เท่านั้น', async () => {
  const res = await api('POST', '/auth/register', {
    body: { email: 'hacker@lablend.com', password: 'Password123', name: 'Hacker', role: 'admin' },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.role, 'member');
  assert.equal(res.body.password_hash, undefined, 'ห้ามคืน password_hash');
});

// ---------- กรณีเพิ่มเติม ----------

test('เพิ่มเติม: ค่า query / path ผิดรูปแบบ => 400', async () => {
  const badQuery = await api('GET', '/equipment?available=abc', { token: tokens.member1 });
  assert.equal(badQuery.status, 400);

  const badId = await api('PATCH', '/borrows/abc/return', { token: tokens.member1 });
  assert.equal(badId.status, 400);
});

test('เพิ่มเติม: กรองอุปกรณ์ด้วย category และ available พร้อมกัน', async () => {
  const res = await api('GET', '/equipment?category=meter&available=true', { token: tokens.member1 });
  assert.equal(res.status, 200);
  for (const item of res.body) {
    assert.equal(item.category, 'meter');
    assert.ok(item.available_qty > 0);
  }
});

test('เพิ่มเติม: ยืมพร้อมกันหลายคำขอ ต้องไม่ยืมเกินสต็อก', async () => {
  // สร้างอุปกรณ์ 2 ชิ้น และผู้ใช้ใหม่ 5 คน แล้วให้ทั้ง 5 คนยืม "พร้อมกัน"
  const created = await api('POST', '/equipment', {
    token: tokens.admin,
    body: { name: 'ESP32', category: 'board', total_qty: 2 },
  });
  const id = created.body.id;

  const userTokens = [];
  for (let i = 1; i <= 5; i++) {
    const email = `race${i}@lablend.come`;
    await api('POST', '/auth/register', { body: { email, password: 'Password123', name: `Race ${i}` } });
    userTokens.push(await login(email, 'Password123'));
  }

  const results = await Promise.all(
    userTokens.map((token) =>
      api('POST', '/borrows', { token, body: { equipment_id: id, due_date: daysFromToday(3) } })
    )
  );

  const successCount = results.filter((r) => r.status === 201).length;
  assert.equal(successCount, 2, 'ต้องยืมสำเร็จแค่ 2 คนเท่ากับจำนวนของ');
  assert.equal(await getAvailableQty(id), 0);
});
