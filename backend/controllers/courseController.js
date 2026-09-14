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

// A syllabus-style outline for public course pages: titles and content
// *types* only — never a lesson's body/file_url/external_url, an
// assignment's instructions/model_answer, or a quiz's questions. Actually
// watching a video or reading a lesson still requires enrolling (see
// learningController.js's getCourseForLearning); this just lets a visitor
// see what's inside before committing.
const publicContentIcon = { video: "🎥", document: "📄", link: "🔗", text: "📝" };

const buildPublicCurriculum = (units) =>
    units.map((unit) => ({
        id: unit.id.toString(),
        title: unit.title,
        topics: unit.topics.map((topic) => ({
            id: topic.id.toString(),
            title: topic.title,
            items: [
                ...topic.learning_contents.map((c) => ({ title: c.title, type: c.content_type, icon: publicContentIcon[c.content_type] || "📄" })),
                ...topic.assignments.map((a) => ({ title: a.title, type: "assignment", icon: "✍️" })),
                ...topic.quizzes.map((q) => ({ title: q.title, type: "quiz", icon: "❓" }))
            ]
        }))
    }));

// GET /api/courses/:slug
const getCourse = async (req, res) => {
    try {
        const course = await prisma.courses.findFirst({
            where: { slug: req.params.slug, status: "published" },
            include: {
                programs: { select: { name: true, slug: true } },
                users: { select: { first_name: true, last_name: true } },
                _count: { select: { course_units: true } },
                course_units: {
                    where: { status: "active" },
                    orderBy: { sort_order: "asc" },
                    include: {
                        topics: {
                            where: { status: "active" },
                            orderBy: { sort_order: "asc" },
                            include: {
                                learning_contents: { where: { status: "active" }, orderBy: { sort_order: "asc" }, select: { title: true, content_type: true } },
                                assignments: { where: { status: "active" }, select: { title: true } },
                                quizzes: { where: { status: "active" }, select: { title: true } }
                            }
                        }
                    }
                }
            }
        });

        if (!course) {
            return res.status(404).json({ status: "error", message: "Course not found" });
        }

        const { course_units, ...courseWithoutUnits } = course;
        const serialized = serializeCourse(courseWithoutUnits);
        serialized.curriculum = buildPublicCurriculum(course_units);

        res.json({ status: "success", course: serialized });
    } catch (error) {
        console.error("Get course error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching course" });
    }
};

// GET /api/courses/mine — any authenticated user; returns courses where
// they are the instructor, every status (draft/published/archived), since
// this powers the instructor's own dashboard rather than public browsing.
const listMyCourses = async (req, res) => {
    try {
        const courses = await prisma.courses.findMany({
            where: { instructor_id: BigInt(req.user.id) },
            include: {
                programs: { select: { name: true, slug: true } },
                _count: { select: { enrollments: true } }
            },
            orderBy: { created_at: "desc" }
        });

        res.json({
            status: "success",
            courses: courses.map((c) => {
                const serialized = serializeCourse(c);
                serialized.enrollment_count = c._count?.enrollments ?? 0;
                return serialized;
            })
        });
    } catch (error) {
        console.error("List my courses error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing your courses" });
    }
};

module.exports = { listCourses, getCourse, listMyCourses };
