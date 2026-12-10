-- สร้างตารางทั้งหมด

-- ลบตารางเก่า
DROP TABLE IF EXISTS borrow_records;
DROP TABLE IF EXISTS equipment;
DROP TABLE IF EXISTS users;

-- ตาราง users เก็บข้อมูลผู้ใช้

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE
          CHECK (email <> ''),
    password_hash TEXT NOT NULL,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(10) NOT NULL DEFAULT 'member'
         CHECK (role IN ('member', 'admin')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

--ตาราง equipment

CREATE TABLE equipment (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL CHECK (name <> ''), -- ชื่อห้ามว่าง
  category      VARCHAR(50) NOT NULL,
  total_qty     INTEGER NOT NULL CHECK (total_qty >= 0),  -- จำนวนทั้งหมด 
  available_qty INTEGER NOT NULL,                         -- จำนวนที่เหลือให้ยืม
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- กฎ: 0 <= available_qty <= total_qty  
  CHECK (available_qty >= 0 AND available_qty <= total_qty)
);

--ตาราง borrow_record

CREATE TABLE borrow_records (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id),     -- FK ไปที่ users
  equipment_id  INTEGER NOT NULL REFERENCES equipment(id), -- FK ไปที่ equipment
  borrowed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_date      DATE NOT NULL,                             -- วันกำหนดคืน (YYYY-MM-DD)
  returned_at   TIMESTAMPTZ,                               -- ว่างได้ (NULL) จนกว่าจะคืน
  status        VARCHAR(10) NOT NULL DEFAULT 'borrowed'
                CHECK (status IN ('borrowed', 'returned')),
  --ถ้ายังยืมอยู่ returned_at ต้องว่าง / ถ้าคืนแล้ว returned_at ต้องมีค่า
  CHECK (
    (status = 'borrowed' AND returned_at IS NULL) OR
    (status = 'returned' AND returned_at IS NOT NULL)
  )
);