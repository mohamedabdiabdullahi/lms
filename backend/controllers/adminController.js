const bcrypt = require("bcryptjs");
const prisma = require("../config/prisma");
const { serializeUser, serializeRole } = require("../utils/serialize");
const { parseId } = require("../utils/parseId");

const ALLOWED_STATUSES = ["active", "inactive", "suspended"];

// GET /api/admin/users?search=&role=&status=&page=&limit=
const listUsers = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const { search, role, status } = req.query;

        const where = {};

        if (search) {
            where.OR = [
                { first_name: { contains: search } },
                { last_name: { contains: search } },
                { email: { contains: search } }
            ];
        }

        if (status) {
            where.status = status;
        }

        if (role) {
            where.roles = { name: role };
        }

        const [users, total] = await Promise.all([
            prisma.users.findMany({
                where,
                include: { roles: { select: { name: true } } },
                orderBy: { created_at: "desc" },
                skip: (page - 1) * limit,
                take: limit
            }),
            prisma.users.count({ where })
        ]);

        res.json({
            status: "success",
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            users: users.map(serializeUser)
        });
    } catch (error) {
        console.error("List users error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing users" });
    }
};

// GET /api/admin/users/:id
const getUser = async (req, res) => {
    try {
        const userId = parseId(req.params.id);
        if (userId === null) {
            return res.status(400).json({ status: "error", message: "Invalid user id" });
        }

        const user = await prisma.users.findUnique({
            where: { id: userId },
            include: { roles: { select: { name: true } } }
        });

        if (!user) {
            return res.status(404).json({ status: "error", message: "User not found" });
        }

        res.json({ status: "success", user: serializeUser(user) });
    } catch (error) {
        console.error("Get user error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching user" });
    }
};

// POST /api/admin/users — admin-created accounts, unlike public /api/auth/register,
// can be given any role (e.g. INSTRUCTOR, ADMIN), not just PARTICIPANT.
const createUser = async (req, res) => {
    try {
        const { first_name, last_name, email, password, phone, role_id, role } = req.body;

        if (!first_name || !last_name || !email || !password) {
            return res.status(400).json({
                status: "error",
                message: "First name, last name, email and password are required"
            });
        }

        if (!role_id && !role) {
            return res.status(400).json({ status: "error", message: "role_id or role is required" });
        }

        const existingUser = await prisma.users.findUnique({ where: { email } });
        if (existingUser) {
            return res.status(409).json({ status: "error", message: "Email is already registered" });
        }

        let targetRole = null;
        if (role_id) {
            const parsedRoleId = parseId(role_id);
            if (parsedRoleId === null) {
                return res.status(400).json({ status: "error", message: "Invalid role_id" });
            }
            targetRole = await prisma.roles.findUnique({ where: { id: parsedRoleId } });
        } else {
            targetRole = await prisma.roles.findFirst({ where: { name: role } });
        }

        if (!targetRole) {
            return res.status(400).json({ status: "error", message: "That role does not exist" });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const user = await prisma.users.create({
            data: {
                role_id: targetRole.id,
                first_name,
                last_name,
                email,
                password_hash: passwordHash,
                phone: phone || null,
                status: "active"
            },
            include: { roles: { select: { name: true } } }
        });

        res.status(201).json({ status: "success", user: serializeUser(user) });
    } catch (error) {
        console.error("Create user error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating user" });
    }
};

// PATCH /api/admin/users/:id — partial update: name, email, phone, status, role.
const updateUser = async (req, res) => {
    try {
        const userId = parseId(req.params.id);
        if (userId === null) {
            return res.status(400).json({ status: "error", message: "Invalid user id" });
        }

        const existingUser = await prisma.users.findUnique({ where: { id: userId } });

        if (!existingUser) {
            return res.status(404).json({ status: "error", message: "User not found" });
        }

        const { first_name, last_name, email, phone, status, role_id } = req.body;
        const data = {};

        if (first_name !== undefined) data.first_name = first_name;
        if (last_name !== undefined) data.last_name = last_name;
        if (phone !== undefined) data.phone = phone;

        if (email !== undefined && email !== existingUser.email) {
            const emailTaken = await prisma.users.findUnique({ where: { email } });
            if (emailTaken) {
                return res.status(409).json({ status: "error", message: "Email is already in use" });
            }
            data.email = email;
        }

        if (status !== undefined) {
            if (!ALLOWED_STATUSES.includes(status)) {
                return res.status(400).json({
                    status: "error",
                    message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}`
                });
            }
            data.status = status;
        }

        if (role_id !== undefined) {
            const parsedRoleId = parseId(role_id);
            if (parsedRoleId === null) {
                return res.status(400).json({ status: "error", message: "Invalid role_id" });
            }
            const role = await prisma.roles.findUnique({ where: { id: parsedRoleId } });
            if (!role) {
                return res.status(400).json({ status: "error", message: "That role does not exist" });
            }
            data.role_id = role.id;
        }

        if (Object.keys(data).length === 0) {
            return res.status(400).json({ status: "error", message: "No valid fields to update" });
        }

        const updated = await prisma.users.update({
            where: { id: userId },
            data,
            include: { roles: { select: { name: true } } }
        });

        res.json({ status: "success", user: serializeUser(updated) });
    } catch (error) {
        console.error("Update user error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating user" });
    }
};

// GET /api/admin/roles — for populating a role dropdown in an admin UI.
const listRoles = async (req, res) => {
    try {
        const roles = await prisma.roles.findMany({ orderBy: { name: "asc" } });
        res.json({ status: "success", roles: roles.map(serializeRole) });
    } catch (error) {
        console.error("List roles error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing roles" });
    }
};

module.exports = { listUsers, getUser, createUser, updateUser, listRoles };
