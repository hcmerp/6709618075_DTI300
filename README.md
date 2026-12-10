# LabLend — Back-end API ระบบยืม–คืนอุปกรณ์ห้องแล็บ

Back-end API กลางสำหรับระบบยืม–คืนอุปกรณ์ของห้องปฏิบัติการ
พัฒนาด้วย **Node.js + Express 5 + PostgreSQL** (ไม่มี Front-end)

- **member** (นักศึกษา): สมัครสมาชิก, เข้าสู่ระบบ, ดูรายการอุปกรณ์, ยืมและคืนอุปกรณ์ของตนเอง
- **admin** (เจ้าหน้าที่ห้องแล็บ): ทำได้ทุกอย่างที่ member ทำได้ + เพิ่มอุปกรณ์ + คืนรายการของผู้อื่น

## สารบัญ

1. [เหตุผลที่เลือก Framework](#เหตุผลที่เลือก-framework)
2. [โครงสร้างโปรเจกต์](#โครงสร้างโปรเจกต์)
3. [วิธีติดตั้งและรัน](#วิธีติดตั้งและรัน)
4. [บัญชีทดสอบและข้อมูล Seed](#บัญชีทดสอบและข้อมูล-seed)
5. [ER Diagram](#er-diagram)
6. [API Summary](#api-summary)
7. [ข้อสมมติฐานและพฤติกรรมของระบบ](#ข้อสมมติฐานและพฤติกรรมของระบบ)
8. [การป้องกันคำขอพร้อมกัน](#การป้องกันคำขอพร้อมกัน)
9. [Secure Coding](#secure-coding)
10. [ผลการทดสอบ](#ผลการทดสอบ)
11. [AI Disclosure](#ai-disclosure)

## เหตุผลที่เลือก Framework

เลือก **Express 5** เพราะ

- **เรียบง่าย:** โค้ดน้อยและอ่านตามได้ตรงๆ เหมาะกับระบบที่มี 6–7 endpoints
- **จัดการ error จาก `async` ให้อัตโนมัติ:** Express 5 ส่ง error ที่เกิดใน route แบบ `async` ไปที่ error handler กลาง (`src/app.js`) ให้เอง ไม่ต้องเขียน `try/catch` ทุก route
- **ใช้กับ `pg` (node-postgres) ได้ตรงๆ:** เขียน SQL แบบ Parameterized Query เองได้ เห็นชัดว่า Transaction และ Row Lock ทำงานอย่างไร โดยไม่ต้องใช้ ORM
- **เอกสารทางการครบและมีผู้ใช้มาก**

| ส่วนประกอบ | ใช้ทำอะไร |
|---|---|
| `express` | Web framework |
| `pg` | เชื่อมต่อ PostgreSQL |
| `bcryptjs` | Hash รหัสผ่าน |
| `jsonwebtoken` | สร้างและตรวจ JWT Token |
| `dotenv` | โหลดค่าจากไฟล์ `.env` |
| `node:test` | Automated Tests (มากับ Node.js ไม่ต้องติดตั้งเพิ่ม) |

## โครงสร้างโปรเจกต์

```
.
├── db/
│   └── schema.sql            # สร้างตารางทั้งหมด (migration) รันซ้ำได้
├── scripts/
│   └── setup-db.js           # migrate + seed ในคำสั่งเดียว
├── src/
│   ├── server.js             # จุดเริ่มโปรแกรม (เปิดพอร์ต)
│   ├── app.js                # ประกอบ Express app + 404 + error handler
│   ├── db.js                 # Connection Pool ของ PostgreSQL
│   └── utils/
│       └── validators.js     # ฟังก์ชันตรวจข้อมูล + คำนวณวันที่
├── middleware/
│   └── auth.js               # ตรวจ JWT Token (requireAuth)
├── routes/
│   ├── auth.js               # POST /auth/register, POST /auth/login
│   ├── equipment.js          # GET /equipment, POST /equipment
│   └── borrows.js            # POST /borrows, PATCH /borrows/:id/return, GET /borrows/me
├── test/
│   └── api-test.js           # Automated Tests
├── request.http              # API Collection สำหรับ VS Code REST Client
├── ER-Diagram.pdf            # ER Diagram ฉบับรูปภาพ
├── .env.example              # ตัวอย่างตัวแปรที่ต้องตั้งค่า (ไม่มีค่าจริง)
└── AI_DISCLOSURE.md          # การเปิดเผยการใช้ AI
```

## วิธีติดตั้งและรัน

**ต้องมี:** Node.js 20 ขึ้นไป (ทดสอบบน v24.18.0) และ PostgreSQL (ทดสอบบน 19.0)

### 1. ติดตั้ง library

```bash
npm install
```

### 2. สร้างไฟล์ `.env`

```bash
cp .env.example .env        # Windows (cmd): copy .env.example .env
```

แก้ค่าในไฟล์ `.env`

| ตัวแปร | ความหมาย | ตัวอย่าง |
|---|---|---|
| `DATABASE_URL` | URL เชื่อมต่อ PostgreSQL | `postgres://postgres:your_password@localhost:5432/lablend` |
| `JWT_SECRET` | Secret สำหรับ sign Token **(ต้องตั้ง ไม่อย่างนั้นเซิร์ฟเวอร์จะไม่เริ่ม)** | สตริงสุ่มยาวๆ |
| `JWT_EXPIRES_IN` | อายุ Token | `1h` |
| `PORT` | พอร์ตของเซิร์ฟเวอร์ | `5002` |

### 3. สร้างฐานข้อมูลเปล่า (ทำครั้งแรกครั้งเดียว)

ใน psql หรือ pgAdmin:

```sql
CREATE DATABASE lablend ENCODING 'UTF8' TEMPLATE template0;
```

ต้องเป็น UTF8 เพราะไฟล์ `schema.sql` มีคอมเมนต์ภาษาไทย

### 4. Migrate + Seed (คำสั่งเดียว)

```bash
npm run db:setup
```

- รัน `db/schema.sql` (ลบตารางเก่าแล้วสร้างใหม่) และใส่ข้อมูล seed ภายใน Transaction เดียว
- **รันซ้ำได้ทุกเมื่อ** จะได้ฐานข้อมูลใหม่จากศูนย์ทุกครั้ง (ข้อมูลเดิมจะถูกลบ)

ผลที่ควรเห็น:

```text
Database ready: 3 users, 5 equipment
  admin  admin@lablend.com / Admin1234
  member member1@lablend.com / Member1234
  member member2@lablend.com / Member1234
```

### 5. รันเซิร์ฟเวอร์

```bash
npm run dev
```

เซิร์ฟเวอร์จะเปิดที่ `http://localhost:5002` (หรือพอร์ตตาม `PORT` ใน `.env`)

### 6. รันทดสอบอัตโนมัติ

```bash
npm test
```

เทสต์จะรีเซ็ตฐานข้อมูลด้วย `setupDatabase()` ก่อนเริ่มทุกครั้ง จึงรันซ้ำได้ผลเหมือนเดิม และเปิดเซิร์ฟเวอร์ที่พอร์ตสุ่มเอง ไม่ต้องรัน `npm run dev` ไว้ก่อน

## บัญชีทดสอบและข้อมูล Seed

| role | email | password |
|---|---|---|
| admin | `admin@lablend.com` | `Admin1234` |
| member | `member1@lablend.com` | `Member1234` |
| member | `member2@lablend.com` | `Member1234` |

| id | name | category | total_qty | available_qty |
|---|---|---|---|---|
| 1 | Projector | Presentation | 3 | 3 |
| 2 | Laptop Acer Nitro | Computer | 5 | 5 |
| 3 | Canon Camera | Camera | 2 | 2 |
| 4 | Wireless Microphone | Audio | 4 | 4 |
| 5 | HDMI Cable 3m | Accessory | 10 | 10 |

## ER Diagram

```mermaid
erDiagram
    users ||--o{ borrow_records : "ยืม"
    equipment ||--o{ borrow_records : "ถูกยืม"

    users {
        serial id PK
        varchar email UK "NOT NULL, ห้ามว่าง"
        text password_hash "NOT NULL"
        varchar name "NOT NULL"
        varchar role "member หรือ admin (ค่าเริ่มต้น member)"
        timestamptz created_at "NOT NULL DEFAULT NOW()"
    }

    equipment {
        serial id PK
        varchar name "NOT NULL, ห้ามว่าง"
        varchar category "NOT NULL"
        integer total_qty "NOT NULL, >= 0"
        integer available_qty "NOT NULL, 0 <= available_qty <= total_qty"
        timestamptz created_at "NOT NULL DEFAULT NOW()"
    }

    borrow_records {
        serial id PK
        integer user_id FK "NOT NULL -> users.id"
        integer equipment_id FK "NOT NULL -> equipment.id"
        timestamptz borrowed_at "NOT NULL DEFAULT NOW()"
        date due_date "NOT NULL"
        timestamptz returned_at "NULL ได้จนกว่าจะคืน"
        varchar status "borrowed หรือ returned"
    }
```

ฉบับรูปภาพอยู่ที่ [ER-Diagram.pdf](ER-Diagram.pdf)

**ความสัมพันธ์**
- `users` 1 คน มีได้หลาย `borrow_records` (One-to-Many)
- `equipment` 1 รายการ มีได้หลาย `borrow_records` (One-to-Many)
- `equipment` 1 แถว หมายถึงกลุ่มอุปกรณ์ชนิดเดียวกันที่ใช้จำนวนคงเหลือร่วมกัน และ `borrow_records` 1 แถว หมายถึงการยืม 1 หน่วย

**Constraints ที่ฐานข้อมูลบังคับเอง** (นอกเหนือจาก PK/FK/NOT NULL)

| ตาราง | Constraint |
|---|---|
| `users` | `email` UNIQUE และ `email <> ''`, `role IN ('member', 'admin')` |
| `equipment` | `name <> ''`, `total_qty >= 0`, `available_qty >= 0 AND available_qty <= total_qty` |
| `borrow_records` | `status IN ('borrowed', 'returned')` และ `status` ต้องสอดคล้องกับ `returned_at`: ถ้า `borrowed` ต้องเป็น NULL, ถ้า `returned` ต้องมีค่า |

## API Summary

- Endpoint ที่ต้องล็อกอินต้องส่ง header `Authorization: Bearer <token>`
- Request และ Response เป็น JSON
- Error ทุกตัวตอบรูปแบบเดียวกัน: `{ "error": "ข้อความ" }`

| Method | Path | สิทธิ์ | หน้าที่ | Status Codes |
|---|---|---|---|---|
| POST | `/auth/register` | ทุกคน | สมัครบัญชี (role `member` เท่านั้น) | 201, 400, 409 |
| POST | `/auth/login` | ทุกคน | ตรวจ email/password แล้วออก Token | 200, 400, 401 |
| GET | `/equipment` | ผู้ที่ล็อกอิน | ดูรายการอุปกรณ์ กรองด้วย `?category=` และ `?available=true` | 200, 400, 401 |
| POST | `/equipment` | admin | เพิ่มอุปกรณ์ (`available_qty` เริ่มเท่ากับ `total_qty`) | 201, 400, 401, 403 |
| POST | `/borrows` | member, admin | ยืมอุปกรณ์ 1 หน่วย | 201, 400, 401, 404, 409 |
| PATCH | `/borrows/:id/return` | เจ้าของรายการ หรือ admin | คืนอุปกรณ์ | 200, 400, 401, 403, 404, 409 |
| GET | `/borrows/me` | ผู้ที่ล็อกอิน | ดูรายการยืมของตนเอง (ส่วนเสริม) | 200, 401 |

ตัวอย่างด้านล่างเป็น Response จริงจากระบบ ค่าเวลาตัดให้สั้นลงด้วย `...`

### POST /auth/register

Request (ส่ง `role: "admin"` มาด้วย ระบบไม่สนใจค่านี้):

```json
{ "email": "newuser@lablend.com", "password": "Password123", "name": "New User", "role": "admin" }
```

| Status | Response |
|---|---|
| 201 | `{ "id": 4, "email": "newuser@lablend.com", "name": "New User", "role": "member", "created_at": "..." }` |
| 400 | `{ "error": "โปรดใส่อีเมลให้ถูกต้อง" }`<br>`{ "error": "รหัสผ่านควรยาว 8 ตัวขึ้นไป" }`<br>`{ "error": "ต้องการชื่อผู้ใช้" }` |
| 409 | `{ "error": "อีเมลถูกใช้งานแล้ว" }` |

### POST /auth/login

Request:

```json
{ "email": "member1@lablend.com", "password": "Member1234" }
```

| Status | Response |
|---|---|
| 200 | `{ "token": "eyJhbGciOiJIUzI1NiIs...", "user": { "id": 2, "email": "member1@lablend.com", "name": "Somchai Jaidee", "role": "member" } }` |
| 400 | `{ "error": "โปรดใส่ email กับ password" }` |
| 401 | `{ "error": "password หรือ email ผิด" }` (ข้อความเดียวกันทั้งกรณี email ผิดและ password ผิด) |

### GET /equipment?category=Camera&available=true

| Status | Response |
|---|---|
| 200 | `[ { "id": 3, "name": "Canon Camera", "category": "Camera", "total_qty": 2, "available_qty": 2, "created_at": "..." } ]` |
| 400 | `{ "error": "available must be \"true\" or \"false\"" }` (เช่น `?available=abc`)<br>`{ "error": "category must be a non-empty string" }` (เช่น `?category=`) |
| 401 | `{ "error": "Authenthication Required" }` (ไม่ส่ง Token)<br>`{ "error": "Invalid or token expired" }` (Token ปลอมหรือหมดอายุ) |

### POST /equipment (admin)

Request:

```json
{ "name": "Raspberry Pi 5", "category": "Board", "total_qty": 4 }
```

| Status | Response |
|---|---|
| 201 | `{ "id": 6, "name": "Raspberry Pi 5", "category": "Board", "total_qty": 4, "available_qty": 4, "created_at": "..." }` |
| 400 | `{ "error": "name is required" }`<br>`{ "error": "category is required" }`<br>`{ "error": "total_qty must be a postive integer" }` |
| 401 | ดู GET /equipment |
| 403 | `{ "error": "Admin Only" }` (member เรียก) |

### POST /borrows

Request:

```json
{ "equipment_id": 1, "due_date": "2026-12-18" }
```

| Status | Response |
|---|---|
| 201 | `{ "id": 1, "borrow": { "id": 1, "user_id": 2, "equipment_id": 1, "borrowed_at": "...", "due_date": "2026-12-18", "returned_at": null, "status": "borrowed" } }` |
| 400 | `{ "error": "equipment_id ต้องเป็นเลขจำนวนเต็มบวก" }`<br>`{ "error": "due_date ต้องถูกต้องตามนี้ YYYY-MM-DD" }`<br>`{ "error": "due_date must be 1- 14 days after today" }` |
| 401 | ดู GET /equipment |
| 404 | `{ "error": "ไม่เจออุปกรณ์นี้" }` |
| 409 | `{ "error": "คุณได้ทำการยืมไป 3 รายการแล้ว" }` (ยืมค้างครบ 3 รายการ)<br>`{ "error": "อุปกรณ์หมดแล้ว" }` (`available_qty` เป็น 0) |

### PATCH /borrows/:id/return

ไม่ต้องส่ง body

| Status | Response |
|---|---|
| 200 | `{ "id": 1, "user_id": 2, "equipment_id": 1, "borrowed_at": "...", "due_date": "2026-12-18", "returned_at": "...", "status": "returned" }` |
| 400 | `{ "error": "id must be a positive integer" }` (เช่น `/borrows/abc/return`) |
| 401 | ดู GET /equipment |
| 403 | `{ "error": "You can only return your own borrows" }` |
| 404 | `{ "error": "ไม่มีรายการยืม" }` |
| 409 | `{ "error": "This borrow has already been returned" }` |

### GET /borrows/me (ส่วนเสริม)

| Status | Response |
|---|---|
| 200 | `[ { "id": 1, "user_id": 2, "equipment_id": 1, "borrowed_at": "...", "due_date": "2026-12-18", "returned_at": "...", "status": "returned", "equipment_name": "Projector" } ]` |

### Error ทั่วไป

| Status | Response | เมื่อไร |
|---|---|---|
| 400 | `{ "error": "Invalid JSON body" }` | body ไม่ใช่ JSON ที่ถูกต้อง |
| 404 | `{ "error": "Route not found" }` | เรียก path ที่ไม่มี |
| 500 | `{ "error": "Internal Server Error" }` | error ที่ไม่คาดคิด (ไม่เผย stack trace) |

## ข้อสมมติฐานและพฤติกรรมของระบบ

**ลำดับการตรวจ error:** ใช้ 401 → 400 → 404 → 403 → 409 ตามโจทย์
- เช่น member ที่ส่ง body ผิดรูปแบบมาที่ `POST /equipment` จะได้ 400 ก่อน 403
- ใน `POST /borrows` ถ้าผิดทั้งสองข้อของ 409 จะตรวจ "ยืมค้างครบ 3 รายการ" ก่อน "ของหมด"

**สมัครสมาชิกโดยส่ง `role` มา:** ระบบ **ไม่สนใจค่า `role`** และสร้างเป็น `member` เสมอ (ตอบ 201)

**`due_date` และการนับวัน**
- รูปแบบ `YYYY-MM-DD` เท่านั้น และต้องเป็นวันที่มีอยู่จริง เช่น `2026-02-30` ได้ 400
- ใช้เขตเวลา **Asia/Bangkok** ทั้งระบบ
- นับแบบ **วันตามปฏิทิน**: วันที่ยืม = วันนี้ตามเวลาไทย, `due_date − วันที่ยืม` ต้องอยู่ระหว่าง **1 ถึง 14 วัน**
- ตัวอย่าง: ยืมวันที่ 11 ธ.ค. กำหนดคืนได้ตั้งแต่ 12 ถึง 25 ธ.ค. ส่วนวันที่ 11 (วันเดียวกัน) หรือ 26 ได้ 400
- คำนวณใน `src/utils/validators.js` (`todayString`, `daysBetween`) โดยแปลงทั้งสองวันเป็นเวลา UTC เที่ยงคืนก่อนลบกัน ผลจึงไม่เพี้ยนตาม timezone ของเครื่องเซิร์ฟเวอร์

**การกรองอุปกรณ์ (`GET /equipment`)**
- `?category=` ต้องตรงทั้งคำ และแยกตัวพิมพ์ใหญ่–เล็ก
- `?available=true` แสดงเฉพาะอุปกรณ์ที่ `available_qty > 0`
- ไม่ส่ง `available` หรือส่ง `?available=false` จะไม่กรองตามจำนวนคงเหลือ (แสดงทั้งหมด)
- ค่าอื่น เช่น `?available=abc` ได้ 400
- ส่งหลายตัวกรองพร้อมกัน จะแสดงเฉพาะอุปกรณ์ที่ตรงทุกเงื่อนไข

**รูปแบบข้อมูลที่รับ**
- `equipment_id` และ `total_qty` ต้องเป็น **number** ใน JSON (เช่น `1` ไม่ใช่ `"1"`)
- `total_qty` ตอนเพิ่มอุปกรณ์ต้องเป็นจำนวนเต็ม 1 ถึง 2,147,483,647 (ค่าสูงสุดของ `INTEGER`)
- `:id` ใน path ต้องเป็นตัวเลขล้วน ค่าเช่น `abc`, `1.5`, `-3`, `0` ได้ 400

**บัญชีผู้ใช้**
- รหัสผ่านยาวอย่างน้อย 8 ตัวอักษร hash ด้วย bcrypt (cost 10)
- email ถูกแปลงเป็นตัวพิมพ์เล็กก่อนบันทึกและก่อนค้นหา (`A@x.com` กับ `a@x.com` ถือเป็นอันเดียวกัน)

**Token:** JWT อายุตาม `JWT_EXPIRES_IN` (ค่าเริ่มต้น 1 ชั่วโมง) ใน payload มีแค่ `id` และ `role`

**กฎการยืม** (ใช้กับทั้ง member และ admin)
- ยืมได้เมื่อ `available_qty > 0`
- มีรายการที่ยังไม่คืนได้ไม่เกิน 3 รายการต่อคน

## การป้องกันคำขอพร้อมกัน

ใช้ **Transaction + Row-level Locking (`SELECT ... FOR UPDATE`)** ใน `routes/borrows.js`

**ยืม (`POST /borrows`)** ทำทั้งหมดใน Transaction เดียว
1. `BEGIN`
2. ล็อกแถว `users` ของผู้ยืม คำขอของผู้ใช้คนเดียวกันที่มาพร้อมกันต้องรอคิว จึงนับจำนวนรายการค้างได้ถูกต้อง
3. ล็อกแถว `equipment` ที่จะยืม คำขอยืมอุปกรณ์ชิ้นเดียวกันต้องรอคิว จึงเห็นจำนวนคงเหลือล่าสุดเสมอ
4. ตรวจว่ายืมค้างไม่ถึง 3 รายการ และ `available_qty > 0`
5. ลด `available_qty` ลง 1 และสร้าง `borrow_records`
6. `COMMIT` (ถ้าพังกลางทางจะ `ROLLBACK` ทั้งหมด)

**คืน (`PATCH /borrows/:id/return`)**
- ล็อกแถว `borrow_records` ก่อนตรวจ `status`
- ถ้ามีคำขอคืนซ้ำมาพร้อมกัน คำขอที่สองจะรอจนคำขอแรก `COMMIT` แล้วเห็น `returned` จึงได้ 409 และจำนวนไม่ถูกเพิ่มซ้ำ
- บันทึกการคืนและเพิ่ม `available_qty` อยู่ใน Transaction เดียวกัน

**ด่านสุดท้าย:** `CHECK (available_qty >= 0 AND available_qty <= total_qty)` ในฐานข้อมูลกันจำนวนติดลบหรือเกินไว้อีกชั้น

เทสต์ "ยืมพร้อมกันหลายคำขอ" ยิงคำขอยืม 5 คำขอพร้อมกันไปที่อุปกรณ์ที่มี 2 ชิ้น แล้วตรวจว่ายืมสำเร็จแค่ 2 และ `available_qty` เหลือ 0

## Secure Coding

- **Parameterized Query:** ใช้ `$1, $2, ...` ทุกคำสั่ง ไม่ต่อ string SQL จาก input
- **Hash รหัสผ่าน:** ใช้ bcrypt และไม่คืน `password_hash` ใน response ใดๆ
- **Login ผิด:** ตอบข้อความเดียวกันทั้งกรณี email ผิดและ password ผิด
- **Error 500:** ตอบแค่ `Internal Server Error` ไม่เผย stack trace (stack trace พิมพ์เฉพาะใน console ของเซิร์ฟเวอร์)
- **Secret:** อยู่ใน `.env` ซึ่งถูก ignore ใน git และส่งเฉพาะ `.env.example` ที่ไม่มีค่าจริง
- **Validate input:** ตรวจทุก endpoint ก่อนแตะฐานข้อมูล (`src/utils/validators.js`)

## ผลการทดสอบ

**Automated Tests:** `test/api-test.js` ใช้ `node:test` ครอบคลุมกรณีทดสอบขั้นต่ำ 13 ข้อในโจทย์ + กรณีเพิ่มเติม 3 ข้อ
- ตรวจทั้ง status code, ข้อมูลใน response และผลกระทบในฐานข้อมูล (อ่าน `available_qty` จากฐานข้อมูลตรงๆ)
- รีเซ็ตฐานข้อมูลก่อนรันทุกครั้ง จึงรันซ้ำได้

| กรณีทดสอบตามโจทย์ | ผลที่คาดหวัง | เทสต์ |
|---|---|---|
| 1. ยืมสำเร็จ | 201 และจำนวนคงเหลือลดลง 1 | ข้อ 1 |
| 2. ยืมอุปกรณ์ที่สต็อกหมด | 409 และจำนวนคงเหลือไม่ติดลบ | ข้อ 2 |
| 3. ไม่ส่ง Token | 401 | ข้อ 3 |
| 4. member เรียก POST /equipment | 403 | ข้อ 4 |
| 5. ส่งข้อมูลไม่ครบ (POST /borrows ไม่มี equipment_id) | 400 | ข้อ 5 |
| 6. คืนซ้ำ | 409 และจำนวนคงเหลือไม่เพิ่มซ้ำ | ข้อ 6 & 7 |
| 7. คืนสำเร็จ | 200 และจำนวนคงเหลือเพิ่มขึ้น 1 | ข้อ 6 & 7 |
| 8. member คืนรายการของผู้อื่น | 403 | ข้อ 8 |
| 9. ยืมเกินจำนวนรายการที่กำหนด | 409 | ข้อ 9 |
| 10. กำหนดวันคืนเกิน 14 วัน | 400 | ข้อ 10 |
| 11. สมัครด้วย Email ที่มีอยู่แล้ว | 409 | ข้อ 11 |
| 12. เข้าสู่ระบบด้วยรหัสผ่านไม่ถูกต้อง | 401 | ข้อ 12 |
| 13. สมัครโดยส่ง role: admin | ได้บัญชี role member เท่านั้น | ข้อ 13 |

**ผลรัน `npm test`** วันที่ 11 ธ.ค. 2569 บนโค้ดของ commit `9455cdd` (Node.js v24.18.0, PostgreSQL 19.0)

```text
✔ 1. ยืมสำเร็จ => 201 และจำนวนคงเหลือลดลง 1 (601.188ms)
✔ 2. ยืมอุปกรณ์ที่สต็อกหมด => 409 และจำนวนคงเหลือไม่ติดลบ (44.2384ms)
✔ 3. ไม่ส่ง Token ไปยัง Endpoint ที่ต้องล็อกอิน => 401 (12.4496ms)
✔ 4. member เรียก POST /equipment => 403 (15.6277ms)
✔ 5. POST /borrows โดยไม่มี equipment_id => 400 (15.1069ms)
✔ 6 & 7. คืนสำเร็จ => 200 (+1) และคืนซ้ำ => 409 (ไม่เพิ่มซ้ำ) (47.7933ms)
✔ 8. member คืนรายการของผู้อื่น => 403 (แต่ admin คืนแทนได้) (48.7641ms)
✔ 9. ยืมเกินจำนวนรายการที่กำหนด (3) => 409 (45.9193ms)
✔ 10. กำหนดวันคืนเกิน 14 วัน => 400 (2.1501ms)
✔ 11. สมัครสมาชิกด้วย Email ที่มีอยู่แล้ว => 409 (70.2277ms)
✔ 12. เข้าสู่ระบบด้วยรหัสผ่านไม่ถูกต้อง => 401 (198.4878ms)
✔ 13. สมัครสมาชิกโดยส่ง role: admin => ได้ role member เท่านั้น (69.7549ms)
✔ เพิ่มเติม: ค่า query / path ผิดรูปแบบ => 400 (27.8675ms)
✔ เพิ่มเติม: กรองอุปกรณ์ด้วย category และ available พร้อมกัน (5.7402ms)
✔ เพิ่มเติม: ยืมพร้อมกันหลายคำขอ ต้องไม่ยืมเกินสต็อก (919.8088ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2393.5895
```

**API Collection:** [request.http](request.http) สำหรับยิง API ทีละคำขอด้วย VS Code extension **REST Client**
1. รัน `npm run dev`
2. ยิงคำขอล็อกอินก่อน ระบบจะจำ token ไว้ใช้ในคำขอถัดไปเอง
3. คำขอยืมต้องแก้ `due_date` ให้อยู่ภายใน 1–14 วันจากวันนี้

## AI Disclosure

รายละเอียดการใช้ AI (เครื่องมือ, ตัวอย่าง Prompt, งานที่นำมาใช้ และวิธีตรวจสอบ) อยู่ที่ [AI_DISCLOSURE.md](AI_DISCLOSURE.md)
