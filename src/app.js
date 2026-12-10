const express = require('express');
const authRoutes = require('../routes/auth');
const euqipmentRoutes = require('../routes/equipment');
const borrowRoutes = require('../routes/borrows');

const app = express();

app.use(express.json());
app.use('/auth', authRoutes);
app.use('/equipment', euqipmentRoutes);
app.use('/borrows', borrowRoutes);

app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
    if (err.type == 'entitiy.parse.failed') {
        return res.status(400).json({ error: 'Invalid JSON body'});
    }

    console.error(err);
    return res.status(500).json({ error: 'Internal Server Error'});
});

module.exports = app;
