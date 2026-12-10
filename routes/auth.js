//สมัครสมาชิกและเข้าสู่ระบบ

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../src/db')
const { isNonEmptyString, isValidEmail } = require('../src/utils/validators');

const router = express.Router();

// POST /auth/register
router.post('/register', async (req, res) => {
    const { email, password, name } = req.body || {};

    //ตรวจข้อมูล req
    if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'โปรดใส่อีเมลให้ถูกต้อง'});
    }
    if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({ error: 'รหัสผ่านควรยาว 8 ตัวขึ้นไป'});
    }
    if (!isNonEmptyString(name)) {
        return res.status(400).json({ error: 'ต้องการชื่อผู้ใช้'});
    }

    //hash password before store
    const passwordHash = await bcrypt.hash(password, 10);

    try {
        const result = await pool.query(
            `INSERT INTO users (email, password_hash, name, role)
            VALUES ($1, $2, $3, 'member')
            RETURNING id, email, name, role, created_at`, //ไม่คืน password_hash ออกไป
            [email.toLowerCase(), passwordHash, name.trim()]
        );
        return res.status(201).json(result.rows[0]);
    }catch (err) {
        if (err.code == '23505') { //23505 คือรหัส postgres error เวลาชนกับ UNIQUE หรือก็คือซ้ำ
            return res.status(409).json({ error: 'อีเมลถูกใช้งานแล้ว'});
        }
        throw err; //error อย่างอื่นส่งให้ middleware ตอบ
    }
});

//POST /auth/login
router.post('/login', async (req, res) => {
    const { email, password } = req.body || {};

    //check ข้อมูลไม่ครบ
    if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
        return res.status(400).json({ error: 'โปรดใส่ email กับ password'});
    }

    //หา user จาก email
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    const user = result.rows[0];

    //เทียบรหัสผ่าน กับ hash ที่เก็บไว้
    const passwordOk = user ? await bcrypt.compare(password, user.password_hash) : false;

    //check password/email ผิด
    if (!passwordOk) {
        return res.status(401).json({ error: 'password หรือ email ผิด'});
    }

    //สร้าง JWT TOKEN
    const token = jwt.sign(
        { id: user.id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
    );

    return res.status(200).json({
        token,
        user: { id: user.id, email: user.email, name:user.name, role : user.role },
    });
});

module.exports = router;