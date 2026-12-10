//ยืม คืน อุปกรณ์ และ ดูรายการยืม

const express = require('express');
const pool = require('../db');
const requireAuth = require('../middleware/auth');
const {
    isPositiveInt,
    isValidDateString,
    parseIdParam,
    todayString,
    daysBetween,
} = require('../utils/validators');

const router = express.Router();

const MAX_ACTIVE_BORROWS = 3; //ยิมค้างได้ไม่เกิน 3 รายการต่อคน
const MAX_BORROWS_DAYS = 14; //กำหนดคินได้ไม่เกิน 14 วัน

//POST /borrows
router.post('/', requireAuth, async (req, res) => {
    const { equipment_id, due_date } = req.body || {};

    //ตรวจข้อมูล
    if (!isPositiveInt(equipment_id)) {
        return res.status(400).json({ error: 'equipment_id ต้องเป็นเลขจำนวนเต็มบวก'});
    }
    if (!isValidDateString(due_date)) {
        return res.status(400).json({error : 'due_date ต้องถูกต้องตามนี้ YYYY-MM-DD'});
    }

    //due_date อยู่หลังวันนี้ และไม่เกิน 14 วัน
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(due_date + 'T00:00:00');
    const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24));

    if (diffDays < 1 || diffDays > MAX_BORROWS_DAYS) {
        return res.status(400).json({ error: `due_date ต้องอยู่หลังวันนี้ และไม่เกิน ${MAX_BORROWS_DAYS} วัน` });
    }

});