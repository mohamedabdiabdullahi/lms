const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1d";

// Fields safe to send back to the client (never the password hash).
const publicUserFields = {
    id: true,
    first_name: true,
    last_name: true,
    email: true,
    phone: true,
    status: true,
    role_id: true,
    roles: { select: { name: true } }
};

const signToken = (user) => {
    return jwt.sign(
        { id: user.id.toString(), role: user.roles?.name },
        process.env.JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
};

const register = async (req, res) => {
    try {
        const { first_name, last_name, email, password, phone } = req.body;

        if (!first_name || !last_name || !email || !password) {
            return res.status(400).json({
                message: "First name, last name, email and password are required"
            });
        }

        const existingUser = await prisma.users.findUnique({ where: { email } });

        if (existingUser) {
            return res.status(409).json({ message: "Email is already registered" });
        }

        const participantRole = await prisma.roles.findFirst({
            where: { name: "PARTICIPANT" }
        });

        if (!participantRole) {
            return res.status(500).json({ message: "PARTICIPANT role does not exist" });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const user = await prisma.users.create({
            data: {
                role_id: participantRole.id,
                first_name,
                last_name,
                email,
                password_hash: passwordHash,
                phone: phone || null,
                status: "active"
            },
            select: publicUserFields
        });

        res.status(201).json({
            message: "Registration successful",
            user: {
                ...user,
                id: user.id.toString(),
                role_id: user.role_id.toString(),
                role: user.roles?.name
            }
        });
    } catch (error) {
        console.error("Registration error:", error);
        res.status(500).json({ message: "Server error during registration" });
    }
};

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const user = await prisma.users.findUnique({
            where: { email },
            include: { roles: true }
        });

        if (!user) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        if (user.status !== "active") {
            return res.status(403).json({ message: `Account is ${user.status}` });
        }

        const passwordMatches = await bcrypt.compare(password, user.password_hash);

        if (!passwordMatches) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const token = signToken(user);

        await prisma.users.update({
            where: { id: user.id },
            data: { last_login_at: new Date() }
        });

        res.json({
            message: "Login successful",
            token,
            user: {
                id: user.id.toString(),
                first_name: user.first_name,
                last_name: user.last_name,
                email: user.email,
                role: user.roles?.name
            }
        });
    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ message: "Server error during login" });
    }
};

// GET /api/auth/me — requires authenticateToken middleware to have run first.
const me = async (req, res) => {
    try {
        const user = await prisma.users.findUnique({
            where: { id: BigInt(req.user.id) },
            select: publicUserFields
        });

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        res.json({
            user: {
                ...user,
                id: user.id.toString(),
                role_id: user.role_id.toString(),
                role: user.roles?.name
            }
        });
    } catch (error) {
        console.error("Fetch profile error:", error);
        res.status(500).json({ message: "Server error while fetching profile" });
    }
};

// Stateless JWT: there is no server-side session to invalidate. This endpoint
// exists so the frontend has a consistent call to make; the client should
// discard its token on receiving this response.
const logout = (req, res) => {
    res.json({ message: "Logged out successfully" });
};

module.exports = { register, login, me, logout };
