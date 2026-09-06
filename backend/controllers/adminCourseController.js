const prisma = require("../config/prisma");
const { serializeCourse } = require("../utils/serialize");
const { parseId } = require("../utils/parseId");
const { uniqueSlug } = require("../utils/slugify");

const ALLOWED_COURSE_STATUSES = ["draft", "published", "archived"];

const slugExists = async (slug, excludeId = null) => {
    const where = excludeId ? { slug, NOT: { id: excludeId } } : { slug };
    const found = await prisma.courses.findFirst({ where, select: { id: true } });
    return Boolean(found);
};

const includeForList = {
    programs: { select: { name: true, slug: true } },
    users: { select: { first_name: true, last_name: true } },
    _count: { select: { course_units: true } }
};

// GET /api/admin/courses?program_id=&instructor_id=&status=&search=&page=&limit=
const listCourses = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const { search, status, program_id, instructor_id } = req.query;

        const where = {};

        if (status) where.status = status;

        if (program_id) {
            const parsedProgramId = parseId(program_id);
            if (parsedProgramId === null) {
                return res.status(400).json({ status: "error", message: "Invalid program_id" });
            }
            where.program_id = parsedProgramId;
        }

        if (instructor_id) {
            const parsedInstructorId = parseId(instructor_id);
            if (parsedInstructorId === null) {
                return res.status(400).json({ status: "error", message: "Invalid instructor_id" });
            }
            where.instructor_id = parsedInstructorId;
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
                include: includeForList,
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
        console.error("Admin list courses error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing courses" });
    }
};

// GET /api/admin/courses/:id
const getCourse = async (req, res) => {
    try {
        const courseId = parseId(req.params.id);
        if (courseId === null) {
            return res.status(400).json({ status: "error", message: "Invalid course id" });
        }

        const course = await prisma.courses.findUnique({
            where: { id: courseId },
            include: includeForList
        });

        if (!course) {
            return res.status(404).json({ status: "error", message: "Course not found" });
        }

        res.json({ status: "success", course: serializeCourse(course) });
    } catch (error) {
        console.error("Admin get course error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching course" });
    }
};

// POST /api/admin/courses — slug is optional; auto-generated from `title`
// (and de-duplicated) when omitted. instructor_id is optional (a course can
// be unassigned) but must reference a real user when given.
const createCourse = async (req, res) => {
    try {
        const { title, description, thumbnail, status, estimated_hours, program_id, instructor_id } = req.body;
        let { slug } = req.body;

        if (!title || !program_id) {
            return res.status(400).json({ status: "error", message: "title and program_id are required" });
        }

        if (status !== undefined && !ALLOWED_COURSE_STATUSES.includes(status)) {
            return res.status(400).json({
                status: "error",
                message: `status must be one of: ${ALLOWED_COURSE_STATUSES.join(", ")}`
            });
        }

        const parsedProgramId = parseId(program_id);
        if (parsedProgramId === null) {
            return res.status(400).json({ status: "error", message: "Invalid program_id" });
        }
        const program = await prisma.programs.findUnique({ where: { id: parsedProgramId } });
        if (!program) {
            return res.status(400).json({ status: "error", message: "That program does not exist" });
        }

        let parsedInstructorId = null;
        if (instructor_id !== undefined && instructor_id !== null) {
            parsedInstructorId = parseId(instructor_id);
            if (parsedInstructorId === null) {
                return res.status(400).json({ status: "error", message: "Invalid instructor_id" });
            }
            const instructor = await prisma.users.findUnique({ where: { id: parsedInstructorId } });
            if (!instructor) {
                return res.status(400).json({ status: "error", message: "That instructor does not exist" });
            }
        }

        if (slug) {
            if (await slugExists(slug)) {
                return res.status(409).json({ status: "error", message: "That slug is already in use" });
            }
        } else {
            slug = await uniqueSlug(title, slugExists);
        }

        const course = await prisma.courses.create({
            data: {
                program_id: parsedProgramId,
                instructor_id: parsedInstructorId,
                title,
                slug,
                description: description || null,
                thumbnail: thumbnail || null,
                status: status || "draft",
                estimated_hours: estimated_hours !== undefined ? estimated_hours : null
            },
            include: includeForList
        });

        res.status(201).json({ status: "success", course: serializeCourse(course) });
    } catch (error) {
        console.error("Create course error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating course" });
    }
};

// PATCH /api/admin/courses/:id
const updateCourse = async (req, res) => {
    try {
        const courseId = parseId(req.params.id);
        if (courseId === null) {
            return res.status(400).json({ status: "error", message: "Invalid course id" });
        }

        const existing = await prisma.courses.findUnique({ where: { id: courseId } });
        if (!existing) {
            return res.status(404).json({ status: "error", message: "Course not found" });
        }

        const { title, description, thumbnail, status, estimated_hours, program_id, instructor_id, slug } = req.body;
        const data = {};

        if (title !== undefined) data.title = title;
        if (description !== undefined) data.description = description;
        if (thumbnail !== undefined) data.thumbnail = thumbnail;
        if (estimated_hours !== undefined) data.estimated_hours = estimated_hours;

        if (status !== undefined) {
            if (!ALLOWED_COURSE_STATUSES.includes(status)) {
                return res.status(400).json({
                    status: "error",
                    message: `status must be one of: ${ALLOWED_COURSE_STATUSES.join(", ")}`
                });
            }
            data.status = status;
        }

        if (program_id !== undefined) {
            const parsedProgramId = parseId(program_id);
            if (parsedProgramId === null) {
                return res.status(400).json({ status: "error", message: "Invalid program_id" });
            }
            const program = await prisma.programs.findUnique({ where: { id: parsedProgramId } });
            if (!program) {
                return res.status(400).json({ status: "error", message: "That program does not exist" });
            }
            data.program_id = parsedProgramId;
        }

        if (instructor_id !== undefined) {
            if (instructor_id === null) {
                data.instructor_id = null;
            } else {
                const parsedInstructorId = parseId(instructor_id);
                if (parsedInstructorId === null) {
                    return res.status(400).json({ status: "error", message: "Invalid instructor_id" });
                }
                const instructor = await prisma.users.findUnique({ where: { id: parsedInstructorId } });
                if (!instructor) {
                    return res.status(400).json({ status: "error", message: "That instructor does not exist" });
                }
                data.instructor_id = parsedInstructorId;
            }
        }

        if (slug !== undefined && slug !== existing.slug) {
            if (await slugExists(slug, courseId)) {
                return res.status(409).json({ status: "error", message: "That slug is already in use" });
            }
            data.slug = slug;
        }

        if (Object.keys(data).length === 0) {
            return res.status(400).json({ status: "error", message: "No valid fields to update" });
        }

        const updated = await prisma.courses.update({
            where: { id: courseId },
            data,
            include: includeForList
        });

        res.json({ status: "success", course: serializeCourse(updated) });
    } catch (error) {
        console.error("Update course error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating course" });
    }
};

module.exports = { listCourses, getCourse, createCourse, updateCourse, ALLOWED_COURSE_STATUSES };
