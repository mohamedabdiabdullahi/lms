const prisma = require("../config/prisma");
const { serializeProgram } = require("../utils/serialize");

// Public endpoints — only ever expose status: "published" programs. Draft
// and archived programs stay invisible to anyone hitting these without an
// admin token; managing every status is what the /api/admin/programs
// endpoints (adminProgramController.js) are for.

// GET /api/programs?search=&page=&limit=
const listPrograms = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const { search } = req.query;

        const where = { status: "published" };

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
        console.error("List programs error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing programs" });
    }
};

// GET /api/programs/:slug — includes its published courses.
const getProgram = async (req, res) => {
    try {
        const program = await prisma.programs.findFirst({
            where: { slug: req.params.slug, status: "published" },
            include: {
                courses: {
                    where: { status: "published" },
                    orderBy: { title: "asc" },
                    select: {
                        id: true,
                        title: true,
                        slug: true,
                        description: true,
                        thumbnail: true,
                        estimated_hours: true
                    }
                }
            }
        });

        if (!program) {
            return res.status(404).json({ status: "error", message: "Program not found" });
        }

        res.json({ status: "success", program: serializeProgram(program) });
    } catch (error) {
        console.error("Get program error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching program" });
    }
};

module.exports = { listPrograms, getProgram };
