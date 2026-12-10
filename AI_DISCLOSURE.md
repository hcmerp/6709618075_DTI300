# AI Disclosure

เอกสารนี้เปิดเผยการใช้ AI ในช่วงทำงานล่วงหน้า ตามข้อ 10 ของโจทย์

## เครื่องมือที่ใช้

| เครื่องมือ | ใช้ทำอะไร |
|---|---|
| **Claude Code** (Claude Opus 5.5) ใน VS Code | เขียนโค้ดบางไฟล์, ตรวจโค้ด, หาสาเหตุบั๊ก, รันคำสั่งในเครื่อง |
| **Claude** (session อื่น) | สอนออกแบบ transaction การยืม, เขียนไฟล์ test, เขียน README |

## ใครเขียนไฟล์ไหน

**ผู้สอบเขียนโค้ดเอง** (AI ช่วยสอน / ตรวจ / ชี้จุดผิด)

| ไฟล์ | AI มีส่วนอย่างไร |
|---|---|
| `db/schema.sql` | เป็นติวเตอร์ ถามคำถามนำและชี้จุดที่ควรแก้ **ไม่ได้เขียน SQL ให้** |
| `routes/borrows.js` | ออกแบบ flow ของ transaction และสอนทีละขั้น (walkthrough) |
| `routes/auth.js`<br>`routes/equipment.js`<br>`middleware/auth.js`<br>`src/app.js`<br>`src/server.js`<br>`src/db.js` | ชี้จุดบั๊กพร้อมเหตุผล แล้วผู้สอบแก้เอง |

**AI เขียนให้** (ผู้สอบกำหนดความต้องการ แล้วตรวจหรือปรับแก้ต่อ)

| ไฟล์ | เขียนโดย | ผู้สอบทำอะไรต่อ |
|---|---|---|
| `src/utils/validators.js` | Claude Code | กำหนด spec ทุกฟังก์ชัน |
| `scripts/setup-db.js` | Claude Code | กำหนดความต้องการ, แก้ข้อมูลอุปกรณ์ใน seed |
| `test/api-test.js` | Claude (session อื่น) | ปรับให้เข้ากับโปรเจกต์ (path, ข้อมูล seed) |
| `README.md` | Claude Code (ฉบับร่างแรกเขียนโดย Claude session อื่น) | ตรวจให้ตรงกับโค้ดจริง |
| `AI_DISCLOSURE.md` | Claude Code | ตรวจและยืนยันความถูกต้อง |

**จุดที่ AI แก้ในไฟล์ของผู้สอบโดยตรง** (ตามคำสั่ง)

- `src/db.js`: แก้คำพิมพ์ผิด 2 จุด คือ `module.export` และ `valu`
- `package.json`: เพิ่มคำสั่ง `db:setup` และเปลี่ยน `"type"` เป็น `commonjs`
- เปลี่ยนชื่อ `isNoneEmptyString` เป็น `isNonEmptyString` ใน 3 ไฟล์
- ตั้งค่า Git: สร้าง repository, เพิ่ม `.gitignore`, แทนค่า secret ใน `.env.example` ด้วยค่าตัวอย่าง และทำ commit แรก

## ตัวอย่าง Prompt ที่ใช้

1. **เขียน validators:**
   > เขียนไฟล์ src/utils/validators.js สำหรับ Express (JavaScript, CommonJS) ไม่ใช้ library ภายนอก โค้ดเรียบง่ายสำหรับมือใหม่ ใส่คอมเมนต์ภาษาไทยทุกฟังก์ชัน … isPositiveInt(value) – ต้องเป็นจำนวนเต็ม > 0 และไม่เกิน 2147483647 … daysBetween(from, to) – นับจำนวนวันตามปฏิทิน … ต้องไม่เพี้ยนเพราะ timezone

2. **ให้เป็นติวเตอร์ออกแบบ schema (ห้ามเขียน SQL ให้):**
   > ช่วยเป็นติวเตอร์สอนผมออกแบบ schema PostgreSQL … ห้ามเขียน SQL ที่เสร็จสมบูรณ์ให้ผม ให้ผมเขียนเองก่อนเสมอ … เวลาผมผิด ให้บอกแค่ว่าผิดตรงไหนหรือใบ้เป็นคำถาม ไม่ต้องแก้ให้

3. **ตรวจ schema:**
   > ช่วยตรวจ schema.sql ให้หน่อย

4. **เขียน migrate + seed:**
   > Help me coding a migrate db and seeding in this script setup-db.js — รันคำสั่งเดียว (npm run db:setup) แล้วได้ฐานข้อมูลใหม่จากศูนย์ … ไฟล์ test ต้อง require ไปเรียกใช้ซ้ำได้

5. **วินิจฉัย error โดยยังไม่ให้แก้:**
   > I have ran db migrate and seeding but when i try the auth login endpoint … i got internal server error, please diagnose … don't fix it yet just tell me first

6. **ตรวจไฟล์ test ก่อนรัน:**
   > can you look at this test script if it will run into issues if i ran it

- **Transaction การยืม:** ให้ Claude ออกแบบ flow การยืมที่ป้องกันคำขอพร้อมกันได้ และอธิบายทีละขั้นให้ผู้สอบเขียนโค้ดเอง
- **ไฟล์ test:** ให้ Claude เขียน Automated Tests ด้วย `node:test` ให้ครอบคลุมกรณีทดสอบขั้นต่ำ 13 ข้อในโจทย์
- **README:** ให้ Claude เขียน README ตามรายการที่โจทย์ข้อ 8 กำหนด

## วิธีตรวจสอบผลลัพธ์จาก AI

- **`validators.js`:** รันชุด assertion ทดสอบทุกฟังก์ชัน
  - `parseIdParam`: `"abc"`, `"1.5"`, `"-3"`, `"0"` ต้องได้ `null`
  - `isValidDateString`: `2026-02-30` ต้องไม่ผ่าน ส่วน `2024-02-29` (ปีอธิกสุรทิน) ต้องผ่าน
  - `daysBetween`: ทดสอบข้ามเดือน และทดสอบโดยตั้ง timezone ของเครื่องเป็นเขตอื่น ผลต้องไม่เปลี่ยน
- **`setup-db.js`:**
  - รัน `npm run db:setup` กับ PostgreSQL ในเครื่องจริง
  - เรียก `setupDatabase()` ซ้ำ 2 ครั้ง แล้วตรวจว่าข้อมูลเก่าถูกลบ, `id` เริ่มนับจาก 1 ใหม่ และรหัสผ่านที่ seed ไว้ผ่าน `bcrypt.compare`
- **Transaction การยืม:** ตรวจด้วยเทสต์ใน `test/api-test.js` ทั้งกรณียืมสำเร็จ, ของหมด, ยืมเกิน 3 รายการ และการยืมพร้อมกันหลายคำขอ
- **ไฟล์ test:** ให้ Claude Code ตรวจไฟล์ก่อนรันจริง พบปัญหา เช่น import `setupDatabase` ผิดรูปแบบ และอีเมลในเทสต์ไม่ตรงกับข้อมูล seed แล้วผู้สอบแก้เอง
- **README:** ทำตามขั้นตอนใน README เองว่าติดตั้ง สร้างฐานข้อมูล และรันเทสต์ได้จริง
- **การวินิจฉัยบั๊ก:** ให้ AI จำลองส่ง request จริงจนเห็น error ตรงกับที่ผู้สอบเจอ จากนั้นผู้สอบแก้เองแล้วทดสอบซ้ำ
- **Secure Coding:** AI ตรวจพบว่า `.env.example` มีค่า `JWT_SECRET` จริง ผู้สอบจึงเลือกให้แทนด้วยค่าตัวอย่างก่อน push และค่าจริงย้ายไปอยู่ใน `.env` ซึ่งอยู่ใน `.gitignore`

## สิ่งที่ผู้สอบปรับแก้หรือตัดสินใจเองหลังได้ผลจาก AI

- เขียน `db/schema.sql` เองทั้งหมด AI ทำหน้าที่ถามนำและชี้จุดที่ควรแก้เท่านั้น
- เขียนโค้ด transaction การยืม–คืนใน `routes/borrows.js` เองจากการ walkthrough ของ Claude
- ปรับไฟล์ test ที่ Claude เขียนให้เข้ากับโปรเจกต์จริง
- แก้บั๊กใน `middleware/auth.js`, `routes/auth.js`, `routes/equipment.js`, `routes/borrows.js` และ `src/app.js` เองตามที่ AI ชี้ เช่น
  - `split` สะกดผิด
  - เงื่อนไขตรวจ token กลับด้าน
  - ตัวแปร `client` สะกดผิดหลายแบบ
  - ชื่อตารางและคอลัมน์สะกดผิดใน SQL
- เลือกให้ AI ไม่แก้โค้ดทันทีในหลายครั้ง (ให้อธิบายสาเหตุก่อน) เพื่อทำความเข้าใจและแก้เอง

ผู้สอบเข้าใจและรับผิดชอบผลงานทั้งหมดใน repository นี้
