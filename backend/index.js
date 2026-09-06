require('dotenv').config();
const app = require("./app");
const pool = require("./db");

const PORT = process.env.PORT || 5000;

// Database test endpoint using async/await
app.get('/api/db-test', async (req, res) => {
    try {
        const [rows] = await pool.query("SELECT 1");
        res.json({ status: "success", message: "Database connected successfully!" });
    } catch (err) {
        res.status(500).json({
            status: "error",
            code: err.code,
            message: err.message
        });
    }
});

app.listen(PORT, () => {
    console.log(`Backend Listening on http://localhost:${PORT}`);
});