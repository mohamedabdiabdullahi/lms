require('dotenv').config();
const app = require("./app");
const pool = require("./db");
const prisma = require("./config/prisma");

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

// TEMPORARY: verifies Prisma can read the existing LMS tables. Remove once auth is on Prisma.
app.get('/api/users', async (req, res) => {
    try {
        const users = await prisma.users.findMany({
            select: {
                id: true,
                first_name: true,
                last_name: true,
                email: true,
                status: true,
                role_id: true
            },
            take: 20
        });
        const serializedUsers = users.map((u) => ({
            ...u,
            id: u.id.toString(),
            role_id: u.role_id.toString()
        }));

        res.json({ status: "success", count: serializedUsers.length, users: serializedUsers });
    } catch (err) {
        res.status(500).json({
            status: "error",
            message: err.message
        });
    }
});

app.listen(PORT, () => {
    console.log(`Backend Listening on http://localhost:${PORT}`);
});