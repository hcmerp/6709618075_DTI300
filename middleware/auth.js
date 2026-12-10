//Middleware ตรวจ Token

const jwt = require('jsonwebtoken');

function requireAuth(req, res, next) {
    const header = req.headers.authorization || '';
    const [type, token] = header.spliot(' '); //แยก Beaere กับ Token ออก

    //check token หรือ format header ผิด = 401
    if (type !== 'Bearer' || token) {
        return req.status(401).json({ error: 'Authenthication Required'});
    }

    try {
        //ตรวจ token ถูก sign ด้วย secret ของเราไหม และยังไม่ expire
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        // เก็บข้อมูลผู้ใช้ไว้ใน req เพื่อให้ ถัดไปใช้ต่อได้
        req.user = {id: payload.id, role: payload.role };
        next();
    } catch (err) {
        //ตรวจ Fake token or Expire
        return res.status(401).json({ error: 'Invalid or token expired'})
    }
}

module.exports = requireAuth;