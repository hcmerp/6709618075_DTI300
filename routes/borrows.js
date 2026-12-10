//ยืม คืน อุปกรณ์ และ ดูรายการยืม

const express = require('express');
const pool = require('../src/db');
const requireAuth = require('../middleware/auth');
const {
    isPositiveInt,
    isValidDateString,
    parseIdParam,
    todayString,
    daysBetween,
} = require('../src/utils/validators');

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
    const days = daysBetween(todayString(), due_date);
    if (days < 1 || days > MAX_BORROWS_DAYS) {
        return res.status(400).json({ error: `due_date must be 1- ${MAX_BORROWS_DAYS} days after today`});
    }

    const client = await pool.connect();
    try{
        await client.query('BEGIN');
        await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [req.user.id]);

        const equipmentResult = await client.query(
            'SELECT * FROM equipment WHERE id = $1 FOR UPDATE',[equipment_id]
        );
        const equipment = equipmentResult.rows[0];

        //404 ไม่มีอุปกรณ์ในตาราง
        if (!equipment) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'ไม่เจออุปกรณ์นี้'});
        }

        //409 ยืมค้างครบ 3 รายการแล้ว
        const countResult = await client.query(
            `SELECT COUNT(*)::int AS count FROM borrow_records WHERE user_id = $1 AND status = 'borrowed'`,
            [req.user.id]
        );
        if (countResult.rows[0].count >= MAX_ACTIVE_BORROWS) {
            await client.query('ROLLBACK');
            return res.status(409).json({ error: `คุณได้ทำการยืมไป ${MAX_ACTIVE_BORROWS} รายการแล้ว`,
            });
        }

        //409 ของหมด stock
        if (equipment.available_qty <= 0) {
            await client.query('ROLLBACK');
            return res.status(409).json({ error: 'อุปกรณ์หมดแล้ว'});
        }

        //ลดจำนวนคงเหลือลง 1
        await client.query(
            'UPDATE equipment SET available_qty = available_qty - 1 WHERE id = $1',[equipment_id]
        );

        //สร้างรายการยืม
        const borrowResult = await client.query(
            `INSERT INTO borrow_records (user_id, equipment_id, due_date) VALUES ($1, $2, $3) RETURNING *`,[req.user.id, equipment_id, due_date]
        );

        await client.query('COMMIT');
        const borrow = borrowResult.rows[0];
        return res.status(201).json({ id: borrow.id, borrow});
    } catch (err) {
        await client.query('ROLLBACK'); //ถ้ามีอะไรพัง ยกเลิกทั้งหมด
        throw err;
    } finally {
        client.release(); //คืน clinet กับเข้า pool
    }
});

//PATH คืนอุปกรณ์
router.patch('/:id/return', requireAuth, async (req, res) => {
    const borrowId = parseIdParam(req.params.id);
    //check id url ต้องเป็นตัวเลข
    if (borrowId == null) {
        return res.status(400).json({ error: 'id must be a positive integer'});
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const borrowResult = await client.query(
            'SELECT * FROM borrow_records WHERE id = $1 FOR UPDATE',[borrowId]
        );
        const borrow = borrowResult.rows[0];

        //404 ไม่มีรายการนี้
        if (!borrow) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'ไม่มีรายการยืม'});
        }

        //403 ไม่ใช้เจ้าของและไม่ใช่ admin
        const isOwner = borrow.user_id === req.user.id;
        const isAdmin = req.user.role == 'admin';
        if (!isOwner && !isAdmin) {
            await client.query('ROLLBACK');
            return res.status(403).json({ error: 'You can only return your own borrows'});
        }

        //409 คืนไปแล้วห้ามคืนซ้ำ
        if (borrow.status == 'returned') {
            await client.query('ROLLBACK');
            return res.status(409).json({ error: 'This borrow has already been returned'});
        }

        //save การคืน
        const updatedResult = await client.query(
            `UPDATE borrow_records
            SET status = 'returned', returned_at = NOW()
            WHERE id = $1
            RETURNING *`,[borrowId]
        );

        //เพิ่มจำนวนคงเหลือกลับ 1
        await client.query(
            'UPDATE equipment SET available_qty = available_qty + 1 WHERE id = $1',[borrow.equipment_id]
        );

        await client.query('COMMIT');
        return res.status(200).json(updatedResult.rows[0]);
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
});

//GET /borrows/me

router.get('/me', requireAuth, async (req, res) => {
    const result = await pool.query(
        `SELECT b.*, e.name AS equipment_name
        FROM borrow_records b
        JOIN equipment e ON e.id = b.equipment_id
        WHERE b.user_id = $1
        ORDER BY b.id DESC`,
        [req.user.id]
    );
    return res.status(200).json(result.rows);
});

module.exports = router;