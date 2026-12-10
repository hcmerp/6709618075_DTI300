
const app = require('./app')
const PORT = 5001; //specify the port

const server = app.listen(PORT, () => {
    console.log(`Server running on PORT ${PORT}`);
});

// Common Endpoints : GET, POST, PUT, DELETE

