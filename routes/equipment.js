// ดูรายการอุปกรณ์ และ เพิ่ม อุปกรณ์

const express = require('express');
const pool = require('../src/db');
const requireAuth = require('../middleware/auth');
const { isNonEmptyString, isPositiveInt } = require('../src/utils/validators');

const router = express.Router();

// GET /equipment (login needed)

router.get('/', requireAuth, async (req, res) => {
    const {category, available } = req.query;

    // 400 ตรวจค่าใน query
    if (category !== undefined && !isNonEmptyString(category)) {
    return res.status(400).json({ error: 'category must be a non-empty string' });
  }
    if (available !== undefined && available !== 'true' && available !== 'false') {
        return res.status(400).json({ error: 'available must be "true" or "false"' });
    }

    const conditions = [];
    const params = [];

    if(category !== undefined) {
        params.push(category);
        conditions.push(`category = $${params.length}`);
    }
    if(available == 'true'){
        conditions.push('available_qty > 0');
    }
    //if(available == 'false') {
     //   conditions.push('available_qtv = 0');
    //}

    let sql = 'SELECT * FROM equipment';
    if (conditions.length > 0) {
        sql += ' WHERE ' + conditions.join(' AND ');
    }
    sql += ' ORDER BY id';

    const result = await pool.query(sql, params);
    return res.status(200).json(result.rows);
});

// POST /equipment เพิ่มอุปกรณ์

router.post('/', requireAuth, async (req, res) => {
    const { name, category, total_qty } = req.body || {};

    if(!isNonEmptyString(name)) {
        return res.status(400).json({ error: 'name is required'});
    }
    if(!isNonEmptyString(category)) {
        return res.status(400).json({ error: 'category is required'});
    }
    if(!isPositiveInt(total_qty)) {
        return res.status(400).json({ error: 'total_qty must be a postive integer'});
    }

    //403 Check admin
    if(req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin Only'});
    }

    const result = await pool.query(
        `INSERT INTO equipment (name, category, total_qty, available_qty) VALUES ($1, $2, $3, $3)
        RETURNING *`, [name.trim(), category.trim(), total_qty]
    );
    return res.status(201).json(result.rows[0]);
});

module.exports = router;