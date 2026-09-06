const prisma = require("../config/prisma");
const { serializeCourse } = require("../utils/serialize");

// Public endpoints — only ever expose status: "published" courses, same
// reasoning as programController.js.

// GET /api/courses?program=&search=&page=&limit=  (program = a program slug)
const listCourses = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const { search, program } = req.query;

        const where = { status: "published" };

        if (program) {
            where.programs = { slug: program };
        }

        if (search) {
            where.OR = [
                { title: { contains: search } },
                { description: { contains: search } }
            ];
        }

        const [courses, total] = await Promise.all([
            prisma.courses.findMany({
                where,
                include: {
                    programs: { select: { name: true, slug: true } },
                    users: { select: { first_name: true, last_name: true } }
                },
                orderBy: { created_at: "desc" },
                skip: (page - 1) * limit,
                take: limit
            }),
            prisma.courses.count({ where })
        ]);

        res.json({
            status: "success",
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            courses: courses.map(serializeCourse)
        });
    } catch (error) {
        console.error("List courses error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing courses" });
    }
};

// GET /api/courses/:slug
const getCourse = async (req, res) => {
    try {
        const course = await prisma.courses.findFirst({
            where: { slug: req.params.slug, status: "published" },
            include: {
                programs: { select: { name: true, slug: true } },
                users: { select: { first_name: true, last_name: true } },
                _count: { select: { course_units: true } }
            }
        });

        if (!course) {
            return res.status(404).json({ status: "error", message: "Course not found" });
        }

        res.json({ status: "success", course: serializeCourse(course) });
    } catch (error) {
        console.error("Get course error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching course" });
    }
};

module.exports = { listCourses, getCourse };
