require('dotenv').config();
const app = require('./app');

if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET หาย');
    process.exit(1);
}

const PORT = process.env.PORT || 5002;
app.listen(PORT, () => {
    console.log(` Server running at PORT ${PORT}`)
});

