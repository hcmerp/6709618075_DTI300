// ฟังก์ชันช่วยตรวจสอบข้อมูล (validation) สำหรับ Express
// ไม่ใช้ library ภายนอก

// ค่าสูงสุดของชนิด INTEGER ใน PostgreSQL
const MAX_INT = 2147483647;

// เขตเวลาที่ใช้คำนวณ "วันนี้"
const TIMEZONE = 'Asia/Bangkok';

// จำนวนมิลลิวินาทีใน 1 วัน
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// ตรวจว่าเป็น string และไม่ว่าง (หลังตัดช่องว่างหัว-ท้ายด้วย trim)
// เช่น "abc" → true, "   " → false, 123 → false
function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

// ตรวจว่าเป็นจำนวนเต็มบวก (> 0) และไม่เกิน MAX_INT
// ใช้ตรวจ id ที่มาจาก JSON body ซึ่งควรเป็น number อยู่แล้ว
// เช่น 5 → true, 0 → false, 1.5 → false, "5" → false (เพราะเป็น string)
function isPositiveInt(value) {
  return Number.isInteger(value) && value > 0 && value <= MAX_INT;
}

// แปลง id จาก URL (req.params เป็น string เสมอ) ให้เป็นตัวเลข
// ยอมรับเฉพาะตัวเลขล้วน และต้องเป็น id ที่ใช้ได้จริง (1 ถึง MAX_INT)
// เช่น "15" → 15, "abc" → null, "1.5" → null, "-3" → null, "0" → null
function parseIdParam(text) {
  if (typeof text !== 'string' || !/^\d+$/.test(text)) {
    return null;
  }

  const id = Number(text);
  return isPositiveInt(id) ? id : null;
}

// ตรวจรูปแบบ email แบบง่าย: ข้อความ@ข้อความ.ข้อความ และห้ามมีช่องว่าง
// เช่น "a@b.com" → true, "a@b" → false, "a b@c.com" → false
function isValidEmail(value) {
  if (typeof value !== 'string' || value.length > 254) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// ตรวจว่าปีนี้เป็นปีอธิกสุรทิน (กุมภาพันธ์มี 29 วัน) หรือไม่
function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

// ตรวจว่าเป็นวันที่รูปแบบ YYYY-MM-DD และเป็นวันที่มีอยู่จริง
// เช่น "2026-02-28" → true, "2026-02-30" → false, "2026-2-5" → false
function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);

  if (year < 1 || month < 1 || month > 12) {
    return false;
  }

  // จำนวนวันของแต่ละเดือน (ม.ค. ถึง ธ.ค.)
  const daysInMonth = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  return day >= 1 && day <= daysInMonth[month - 1];
}

// คืนวันที่วันนี้เป็น string 'YYYY-MM-DD' ตามเขตเวลา TIMEZONE
// ไม่ใช้ toISOString() เพราะนั่นเป็นเวลา UTC ซึ่งช่วง 00:00-06:59 น. ของไทยจะได้วันเมื่อวาน
function todayString() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  // ดึงค่าปี เดือน วัน ออกมาจาก parts
  const get = (type) => parts.find((part) => part.type === type).value;

  return `${get('year')}-${get('month')}-${get('day')}`;
}

// แปลง 'YYYY-MM-DD' เป็นเวลาเที่ยงคืนแบบ UTC (มิลลิวินาที)
// ใช้ UTC ทั้งสองฝั่ง จึงไม่เพี้ยนเพราะ timezone หรือเวลาออมแสง
function toUtcMs(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day); // ใช้ setUTCFullYear เพื่อให้ปี 0001-0099 ถูกต้อง
  return date.getTime();
}

// นับจำนวนวันตามปฏิทินจาก from ถึง to (ทั้งคู่เป็น 'YYYY-MM-DD')
// คืนค่าเป็นตัวเลข (ติดลบได้ถ้า to มาก่อน from) หรือ null ถ้าวันที่ไม่ถูกต้อง
// เช่น daysBetween('2026-01-30', '2026-02-02') → 3
function daysBetween(from, to) {
  if (!isValidDateString(from) || !isValidDateString(to)) {
    return null;
  }
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}

module.exports = {
  MAX_INT,
  TIMEZONE,
  isNonEmptyString,
  isPositiveInt,
  parseIdParam,
  isValidEmail,
  isValidDateString,
  todayString,
  daysBetween,
};
