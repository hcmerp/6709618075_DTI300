# LabLend — Back-end API ระบบยืม–คืนอุปกรณ์ห้องแล็บ

Back-end API สำหรับยืม–คืนอุปกรณ์ (Raspberry Pi, Arduino, มัลติมิเตอร์ ฯลฯ)
พัฒนาด้วย **Node.js + Express 5 + PostgreSQL**

## เหตุผลที่เลือก Express

- เรียบง่าย โค้ดน้อย อ่านเข้าใจง่าย เหมาะกับโปรเจกต์ขนาดเล็กที่มี 6–7 endpoints
- Express 5 จับ error จากฟังก์ชัน `async` ให้อัตโนมัติ จึงไม่ต้องเขียน `try/catch` ทุก route
- มีคนใช้เยอะ เอกสารทางการครบ ใช้ร่วมกับ `pg` (node-postgres) ได้ตรงๆ โดยไม่ต้องมี ORM

## โครงสร้างโปรเจกต์

```
lablend-backend/
├── db/schema.sql            # สร้างตาราง (migration)
├── scripts/setup-db.js      # migrate + seed ในคำสั่งเดียว
├── src/
│   ├── server.js            # จุดเริ่มโปรแกรม
│   ├── app.js               # ประกอบ Express app + error handler
│   ├── db.js                # การเชื่อมต่อ PostgreSQL
│   ├── middleware/auth.js   # ตรวจ JWT Token
│   ├── routes/auth.js       # /auth/register, /auth/login
│   ├── routes/equipment.js  # /equipment
│   ├── routes/borrows.js    # /borrows
│   └── utils/validators.js  # ฟังก์ชันตรวจข้อมูล + คำนวณวันที่
├── tests/api.test.js        # Automated Tests
├── requests.http            # API Collection (VS Code REST Client)
└── .env.example
```

## วิธีติดตั้งและรัน

ต้องมี **Node.js 20+** และ **PostgreSQL 14+**

```bash
# 1) ติดตั้ง library
npm install

# 2) สร้างไฟล์ .env จากตัวอย่าง แล้วแก้ DATABASE_URL / JWT_SECRET
cp .env.example .env

# 3) สร้างฐานข้อมูลเปล่าใน PostgreSQL (ทำครั้งแรกครั้งเดียว)
#    ต้องเป็น UTF8 เพราะไฟล์ schema.sql มีคอมเมนต์ภาษาไทย
createdb -E UTF8 -T template0 lablend
#    หรือใน psql / pgAdmin: CREATE DATABASE lablend ENCODING 'UTF8' TEMPLATE template0;

# 4) migrate + seed (คำสั่งเดียว รันซ้ำได้ จะล้างข้อมูลเก่าทิ้ง)
npm run db:setup

# 5) รันเซิร์ฟเวอร์ => http://localhost:5002
npm start

# 6) รันทดสอบอัตโนมัติ (จะรีเซ็ตฐานข้อมูลก่อนทดสอบทุกครั้ง)
npm test
```

## บัญชีทดสอบ (จาก seed)

| role   | email                  | password     |
| ------ | ---------------------- | ------------ |
| admin  | admin@lablend.test     | Admin1234    |
| member | member1@lablend.test   | Member1234   |
| member | member2@lablend.test   | Member1234   |

อุปกรณ์ตัวอย่าง 5 รายการ: Raspberry Pi 4, Arduino Uno, Digital Multimeter, Oscilloscope, Breadboard Kit

## API Summary

ทุก endpoint (ยกเว้น `/auth/*`) ต้องส่ง header `Authorization: Bearer <token>`
Error ทุกตัวตอบรูปแบบเดียวกัน: `{ "error": "ข้อความ" }`

| Method | Path                     | สิทธิ์                  | Status Codes                 |
| ------ | ------------------------ | ---------------------- | ---------------------------- |
| POST   | `/auth/register`         | ทุกคน                  | 201, 400, 409                |
| POST   | `/auth/login`            | ทุกคน                  | 200, 400, 401                |
| GET    | `/equipment`             | ผู้ที่ล็อกอิน            | 200, 400, 401                |
| POST   | `/equipment`             | admin                  | 201, 400, 401, 403           |
| POST   | `/borrows`               | member, admin          | 201, 400, 401, 404, 409      |
| PATCH  | `/borrows/:id/return`    | เจ้าของรายการ หรือ admin | 200, 400, 401, 403, 404, 409 |
| GET    | `/borrows/me` (เสริม)     | ผู้ที่ล็อกอิน            | 200, 401                     |

### ตัวอย่าง Request / Response

**POST /auth/register**
```json
// Request
{ "email": "a@lablend.test", "password": "Password123", "name": "A" }
// 201
{ "id": 4, "email": "a@lablend.test", "name": "A", "role": "member", "created_at": "..." }
// 409
{ "error": "Email already registered" }
```

**POST /auth/login**
```json
// Request
{ "email": "member1@lablend.test", "password": "Member1234" }
// 200
{ "token": "eyJhbGciOi...", "user": { "id": 2, "email": "member1@lablend.test", "name": "Member One", "role": "member" } }
// 401 (ข้อความเดียวกันทั้ง email ผิดและ password ผิด)
{ "error": "Invalid email or password" }
```

**GET /equipment?category=board&available=true**
```json
// 200
[ { "id": 1, "name": "Raspberry Pi 4", "category": "board", "total_qty": 5, "available_qty": 5, "created_at": "..." } ]
// 400 (?available=abc)
{ "error": "available must be \"true\" or \"false\"" }
```

**POST /equipment** (admin)
```json
// Request
{ "name": "Soldering Station", "category": "tool", "total_qty": 3 }
// 201
{ "id": 6, "name": "Soldering Station", "category": "tool", "total_qty": 3, "available_qty": 3, "created_at": "..." }
// 403 (member เรียก)
{ "error": "Admin only" }
```

**POST /borrows**
```json
// Request
{ "equipment_id": 1, "due_date": "2026-12-20" }
// 201
{ "id": 1, "borrow": { "id": 1, "user_id": 2, "equipment_id": 1, "due_date": "2026-12-20", "status": "borrowed", "returned_at": null, "borrowed_at": "..." } }
// 404
{ "error": "Equipment not found" }
// 409
{ "error": "Equipment is out of stock" }
{ "error": "You already have 3 active borrows" }
```

**PATCH /borrows/1/return**
```json
// 200
{ "id": 1, "user_id": 2, "equipment_id": 1, "status": "returned", "returned_at": "...", "due_date": "2026-12-20", "borrowed_at": "..." }
// 403
{ "error": "You can only return your own borrows" }
// 409
{ "error": "This borrow has already been returned" }
```

## ข้อสมมติฐานและพฤติกรรมของระบบ

- **ลำดับการตรวจ error:** 401 → 400 → 404 → 403 → 409 ตามโจทย์
  (ดังนั้น member ที่ส่ง body ผิดรูปแบบมาที่ `POST /equipment` จะได้ 400 ก่อน 403)
- **สมัครสมาชิกโดยส่ง `role` มา:** ระบบ **ไม่สนใจค่า `role`** และสร้างเป็น `member` เสมอ (ตอบ 201)
- **รหัสผ่าน:** ยาวอย่างน้อย 8 ตัวอักษร, hash ด้วย bcrypt (cost 10)
- **email:** เก็บเป็นตัวพิมพ์เล็กเสมอ (`A@x.com` กับ `a@x.com` ถือเป็นอันเดียวกัน)
- **Token:** JWT อายุตาม `JWT_EXPIRES_IN` (ค่าเริ่มต้น 1 ชั่วโมง)
- **`due_date`:** รูปแบบ `YYYY-MM-DD` เท่านั้น
  - ใช้เขตเวลา **Asia/Bangkok** ทั้งระบบ
  - นับวันแบบ "วันตามปฏิทิน": วันที่ยืม = วันนี้ (เวลาไทย), `due_date - วันนี้` ต้องอยู่ระหว่าง **1 ถึง 14 วัน**
  - เช่น ยืมวันที่ 10 → กำหนดคืนได้ตั้งแต่วันที่ 11 ถึง 24
- **`?available`:** รับเฉพาะ `true` (available_qty > 0) หรือ `false` (available_qty = 0) ค่าอื่นตอบ 400
- **`equipment_id`:** ต้องเป็นตัวเลขจำนวนเต็มบวกใน JSON (เช่น `1` ไม่ใช่ `"1"`)
- **`total_qty`:** ตอนเพิ่มอุปกรณ์ต้องเป็นจำนวนเต็ม ≥ 1

## การรักษาความถูกต้องเมื่อมีคำขอพร้อมกัน

ใช้ **Transaction + Row-level Locking (`SELECT ... FOR UPDATE`)**

- **ยืม:** ภายใน Transaction เดียวจะล็อกแถว `users` ของผู้ยืม และล็อกแถว `equipment`
  ก่อนนับจำนวนรายการค้างและเช็คสต็อก → คำขอที่มาพร้อมกันต้องเข้าคิวทีละอัน
  จึงยืมเกินสต็อกหรือเกิน 3 รายการไม่ได้ จากนั้นลด `available_qty` และสร้าง `borrow_records` แล้วค่อย `COMMIT`
- **คืน:** ล็อกแถว `borrow_records` ก่อนเช็ค status → คำขอคืนซ้ำที่มาพร้อมกัน อันที่สองจะเห็น `returned` แล้วได้ 409
- **ด่านสุดท้าย:** ฐานข้อมูลมี `CHECK (available_qty >= 0 AND available_qty <= total_qty)` กันข้อมูลผิดไว้อีกชั้น

มี test `ยืมพร้อมกันหลายคำขอ` ใน `tests/api.test.js` ที่ยิง 5 คำขอพร้อมกันกับอุปกรณ์ที่มี 2 ชิ้น
แล้วตรวจว่ายืมสำเร็จแค่ 2

## Secure Coding

- ใช้ Parameterized Query (`$1, $2`) ทุกที่ ไม่ต่อ string SQL จาก input
- ไม่คืน `password_hash` ใน response
- Error 500 ตอบแค่ `Internal server error` ไม่เผย stack trace
- Secret อยู่ใน `.env` (ถูก ignore ใน git) และส่งเฉพาะ `.env.example`

## ผลการทดสอบ

รันด้วย `npm test` (ใช้ `node:test` ที่มากับ Node.js) ครอบคลุมกรณีทดสอบขั้นต่ำ 13 ข้อ + กรณีเสริม
ตรวจทั้ง status code และผลในฐานข้อมูล (`available_qty`) โดยรีเซ็ตฐานข้อมูลก่อนรันทุกครั้ง

npm notice run dti300@1.0.0 test
npm notice run node --test test/api-test.js
◇ injected env (4) from .env
✔ 1. ยืมสำเร็จ => 201 และจำนวนคงเหลือลดลง 1 (674.492ms)
✔ 2. ยืมอุปกรณ์ที่สต็อกหมด => 409 และจำนวนคงเหลือไม่ติดลบ (42.1538ms)
✔ 3. ไม่ส่ง Token ไปยัง Endpoint ที่ต้องล็อกอิน => 401 (11.005ms)
✔ 4. member เรียก POST /equipment => 403 (17.4463ms)
✔ 5. POST /borrows โดยไม่มี equipment_id => 400 (4.6407ms)
✔ 6 & 7. คืนสำเร็จ => 200 (+1) และคืนซ้ำ => 409 (ไม่เพิ่มซ้ำ) (35.0744ms)
✔ 8. member คืนรายการของผู้อื่น => 403 (แต่ admin คืนแทนได้) (54.8707ms)
✔ 9. ยืมเกินจำนวนรายการที่กำหนด (3) => 409 (66.5008ms)
✔ 10. กำหนดวันคืนเกิน 14 วัน => 400 (2.8054ms)
✔ 11. สมัครสมาชิกด้วย Email ที่มีอยู่แล้ว => 409 (79.0823ms)
✔ 12. เข้าสู่ระบบด้วยรหัสผ่านไม่ถูกต้อง => 401 (112.5339ms)
✔ 13. สมัครสมาชิกโดยส่ง role: admin => ได้ role member เท่านั้น (119.0621ms)
✔ เพิ่มเติม: ค่า query / path ผิดรูปแบบ => 400 (21.1006ms)
✔ เพิ่มเติม: กรองอุปกรณ์ด้วย category และ available พร้อมกัน (8.1945ms)
✔ เพิ่มเติม: ยืมพร้อมกันหลายคำขอ ต้องไม่ยืมเกินสต็อก (954.3242ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2503.9115

นอกจากนี้มี `requests.http` สำหรับลองยิง API ทีละคำขอด้วย VS Code extension **REST Client**

## AI Disclosure

> แก้ส่วนนี้ให้ตรงกับที่ใช้จริงก่อนส่งงาน

- **เครื่องมือ:** Claude (Anthropic) ผ่าน Claude Code
- **ตัวอย่าง Prompt:** "สร้าง backend ระบบยืม-คืนตามไฟล์ PDF โจทย์ ใช้ Express + JavaScript
  เขียนโค้ดให้เรียบง่ายเข้าใจง่าย และใส่คอมเมนต์ภาษาไทยทุกส่วน"
- **งานที่นำมาใช้:** โครงสร้างโปรเจกต์, schema ฐานข้อมูล, routes, middleware, tests และ README ฉบับร่าง
- **วิธีตรวจสอบ/ปรับแก้:** (เขียนเองว่าอ่านโค้ด/ทดลองรัน/แก้ส่วนไหนบ้าง)
