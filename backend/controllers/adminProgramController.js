const prisma = require("../config/prisma");
const { serializeProgram } = require("../utils/serialize");
const { parseId } = require("../utils/parseId");
const { uniqueSlug } = require("../utils/slugify");

const ALLOWED_PROGRAM_STATUSES = ["draft", "published", "archived"];

const slugExists = async (slug, excludeId = null) => {
    const where = excludeId ? { slug, NOT: { id: excludeId } } : { slug };
    const found = await prisma.programs.findFirst({ where, select: { id: true } });
    return Boolean(found);
};

// GET /api/admin/programs?search=&status=&page=&limit= — every status,
// unlike the public /api/programs which only ever shows "published".
const listPrograms = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const { search, status } = req.query;

        const where = {};

        if (status) {
            where.status = status;
        }

        if (search) {
            where.OR = [
                { name: { contains: search } },
                { description: { contains: search } }
            ];
        }

        const [programs, total] = await Promise.all([
            prisma.programs.findMany({
                where,
                include: { _count: { select: { courses: true } } },
                orderBy: { created_at: "desc" },
                skip: (page - 1) * limit,
                take: limit
            }),
            prisma.programs.count({ where })
        ]);

        res.json({
            status: "success",
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            programs: programs.map(serializeProgram)
        });
    } catch (error) {
        console.error("Admin list programs error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing programs" });
    }
};

// GET /api/admin/programs/:id
const getProgram = async (req, res) => {
    try {
        const programId = parseId(req.params.id);
        if (programId === null) {
            return res.status(400).json({ status: "error", message: "Invalid program id" });
        }

        const program = await prisma.programs.findUnique({
            where: { id: programId },
            include: {
                users: { select: { first_name: true, last_name: true } },
                courses: {
                    orderBy: { title: "asc" },
                    select: { id: true, title: true, slug: true, status: true }
                }
            }
        });

        if (!program) {
            return res.status(404).json({ status: "error", message: "Program not found" });
        }

        res.json({ status: "success", program: serializeProgram(program) });
    } catch (error) {
        console.error("Admin get program error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching program" });
    }
};

// POST /api/admin/programs — slug is optional; auto-generated from `name`
// (and de-duplicated) when omitted.
const createProgram = async (req, res) => {
    try {
        const { name, description, status } = req.body;
        let { slug } = req.body;

        if (!name) {
            return res.status(400).json({ status: "error", message: "name is required" });
        }

        if (status !== undefined && !ALLOWED_PROGRAM_STATUSES.includes(status)) {
            return res.status(400).json({
                status: "error",
                message: `status must be one of: ${ALLOWED_PROGRAM_STATUSES.join(", ")}`
            });
        }

        if (slug) {
            if (await slugExists(slug)) {
                return res.status(409).json({ status: "error", message: "That slug is already in use" });
            }
        } else {
            slug = await uniqueSlug(name, slugExists);
        }

        const program = await prisma.programs.create({
            data: {
                name,
                slug,
                description: description || null,
                status: status || "draft",
                created_by: req.user.id
            }
        });

        res.status(201).json({ status: "success", program: serializeProgram(program) });
    } catch (error) {
        console.error("Create program error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating program" });
    }
};

// PATCH /api/admin/programs/:id
const updateProgram = async (req, res) => {
    try {
        const programId = parseId(req.params.id);
        if (programId === null) {
            return res.status(400).json({ status: "error", message: "Invalid program id" });
        }

        const existing = await prisma.programs.findUnique({ where: { id: programId } });
        if (!existing) {
            return res.status(404).json({ status: "error", message: "Program not found" });
        }

        const { name, description, status, slug } = req.body;
        const data = {};

        if (name !== undefined) data.name = name;
        if (description !== undefined) data.description = description;

        if (status !== undefined) {
            if (!ALLOWED_PROGRAM_STATUSES.includes(status)) {
                return res.status(400).json({
                    status: "error",
                    message: `status must be one of: ${ALLOWED_PROGRAM_STATUSES.join(", ")}`
                });
            }
            data.status = status;
        }

        if (slug !== undefined && slug !== existing.slug) {
            if (await slugExists(slug, programId)) {
                return res.status(409).json({ status: "error", message: "That slug is already in use" });
            }
            data.slug = slug;
        }

        if (Object.keys(data).length === 0) {
            return res.status(400).json({ status: "error", message: "No valid fields to update" });
        }

        const updated = await prisma.programs.update({ where: { id: programId }, data });
        res.json({ status: "success", program: serializeProgram(updated) });
    } catch (error) {
        console.error("Update program error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating program" });
    }
};

module.exports = { listPrograms, getProgram, createProgram, updateProgram, ALLOWED_PROGRAM_STATUSES };
