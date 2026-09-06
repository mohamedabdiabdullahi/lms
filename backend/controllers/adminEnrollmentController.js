const prisma = require("../config/prisma");
const { serializeEnrollment } = require("../utils/serialize");
const { parseId } = require("../utils/parseId");

const ALLOWED_ENROLLMENT_STATUSES = ["active", "completed", "withdrawn"];

const enrollmentInclude = {
    courses: { select: { title: true, slug: true, programs: { select: { name: true, slug: true } } } },
    cohorts: { select: { name: true, code: true } },
    users: { select: { first_name: true, last_name: true, email: true } }
};

// GET /api/admin/enrollments?user_id=&course_id=&cohort_id=&status=&page=&limit=
const listEnrollments = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const { status, user_id, course_id, cohort_id } = req.query;

        const where = {};
        if (status) where.status = status;

        for (const [param, field] of [["user_id", "user_id"], ["course_id", "course_id"], ["cohort_id", "cohort_id"]]) {
            const raw = { user_id, course_id, cohort_id }[param];
            if (raw !== undefined) {
                const parsed = parseId(raw);
                if (parsed === null) {
                    return res.status(400).json({ status: "error", message: `Invalid ${param}` });
                }
                where[field] = parsed;
            }
        }

        const [enrollments, total] = await Promise.all([
            prisma.enrollments.findMany({
                where,
                include: enrollmentInclude,
                orderBy: { enrolled_at: "desc" },
                skip: (page - 1) * limit,
                take: limit
            }),
            prisma.enrollments.count({ where })
        ]);

        res.json({
            status: "success",
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            enrollments: enrollments.map(serializeEnrollment)
        });
    } catch (error) {
        console.error("Admin list enrollments error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing enrollments" });
    }
};

// GET /api/admin/enrollments/:id
const getEnrollment = async (req, res) => {
    try {
        const enrollmentId = parseId(req.params.id);
        if (enrollmentId === null) {
            return res.status(400).json({ status: "error", message: "Invalid enrollment id" });
        }

        const enrollment = await prisma.enrollments.findUnique({
            where: { id: enrollmentId },
            include: enrollmentInclude
        });

        if (!enrollment) {
            return res.status(404).json({ status: "error", message: "Enrollment not found" });
        }

        res.json({ status: "success", enrollment: serializeEnrollment(enrollment) });
    } catch (error) {
        console.error("Admin get enrollment error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching enrollment" });
    }
};

// POST /api/admin/enrollments — admin can enroll any user in any course,
// optionally tied to a cohort. Unlike the self-service version, this does
// not require the course to be "published" (an admin may want to enroll
// someone into a course that's still in draft, e.g. for review).
const createEnrollment = async (req, res) => {
    try {
        const { user_id, course_id, cohort_id } = req.body;

        if (!user_id || !course_id) {
            return res.status(400).json({ status: "error", message: "user_id and course_id are required" });
        }

        const parsedUserId = parseId(user_id);
        const parsedCourseId = parseId(course_id);
        if (parsedUserId === null || parsedCourseId === null) {
            return res.status(400).json({ status: "error", message: "Invalid user_id or course_id" });
        }

        const [user, course] = await Promise.all([
            prisma.users.findUnique({ where: { id: parsedUserId } }),
            prisma.courses.findUnique({ where: { id: parsedCourseId } })
        ]);
        if (!user) return res.status(400).json({ status: "error", message: "That user does not exist" });
        if (!course) return res.status(400).json({ status: "error", message: "That course does not exist" });

        let parsedCohortId = null;
        if (cohort_id !== undefined && cohort_id !== null) {
            parsedCohortId = parseId(cohort_id);
            if (parsedCohortId === null) {
                return res.status(400).json({ status: "error", message: "Invalid cohort_id" });
            }
            const cohort = await prisma.cohorts.findUnique({ where: { id: parsedCohortId } });
            if (!cohort) {
                return res.status(400).json({ status: "error", message: "That cohort does not exist" });
            }
        }

        const existing = await prisma.enrollments.findUnique({
            where: { user_id_course_id: { user_id: parsedUserId, course_id: parsedCourseId } }
        });
        if (existing) {
            return res.status(409).json({ status: "error", message: "That user is already enrolled in this course" });
        }

        const enrollment = await prisma.enrollments.create({
            data: { user_id: parsedUserId, course_id: parsedCourseId, cohort_id: parsedCohortId, status: "active" },
            include: enrollmentInclude
        });

        res.status(201).json({ status: "success", enrollment: serializeEnrollment(enrollment) });
    } catch (error) {
        console.error("Create enrollment error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating enrollment" });
    }
};

// PATCH /api/admin/enrollments/:id — status and/or cohort reassignment.
const updateEnrollment = async (req, res) => {
    try {
        const enrollmentId = parseId(req.params.id);
        if (enrollmentId === null) {
            return res.status(400).json({ status: "error", message: "Invalid enrollment id" });
        }

        const existing = await prisma.enrollments.findUnique({ where: { id: enrollmentId } });
        if (!existing) {
            return res.status(404).json({ status: "error", message: "Enrollment not found" });
        }

        const { status, cohort_id } = req.body;
        const data = {};

        if (status !== undefined) {
            if (!ALLOWED_ENROLLMENT_STATUSES.includes(status)) {
                return res.status(400).json({
                    status: "error",
                    message: `status must be one of: ${ALLOWED_ENROLLMENT_STATUSES.join(", ")}`
                });
            }
            data.status = status;
            data.completed_at = status === "completed" ? new Date() : existing.completed_at;
        }

        if (cohort_id !== undefined) {
            if (cohort_id === null) {
                data.cohort_id = null;
            } else {
                const parsedCohortId = parseId(cohort_id);
                if (parsedCohortId === null) {
                    return res.status(400).json({ status: "error", message: "Invalid cohort_id" });
                }
                const cohort = await prisma.cohorts.findUnique({ where: { id: parsedCohortId } });
                if (!cohort) {
                    return res.status(400).json({ status: "error", message: "That cohort does not exist" });
                }
                data.cohort_id = parsedCohortId;
            }
        }

        if (Object.keys(data).length === 0) {
            return res.status(400).json({ status: "error", message: "No valid fields to update" });
        }

        const updated = await prisma.enrollments.update({
            where: { id: enrollmentId },
            data,
            include: enrollmentInclude
        });

        res.json({ status: "success", enrollment: serializeEnrollment(updated) });
    } catch (error) {
        console.error("Update enrollment error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating enrollment" });
    }
};

module.exports = { listEnrollments, getEnrollment, createEnrollment, updateEnrollment, ALLOWED_ENROLLMENT_STATUSES };
