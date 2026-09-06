const prisma = require("../config/prisma");
const { serializeEnrollment } = require("../utils/serialize");
const { parseId } = require("../utils/parseId");

// Self-service enrollment — any authenticated user manages only their own
// enrollments here. Admin-created/managed enrollments (any user, any course
// status, cohort reassignment) live in adminEnrollmentController.js instead.

const enrollmentInclude = {
    courses: { select: { title: true, slug: true, programs: { select: { name: true, slug: true } } } },
    cohorts: { select: { name: true, code: true } }
};

// GET /api/enrollments/me — powers the dashboard's "My programs" page.
const listMyEnrollments = async (req, res) => {
    try {
        const enrollments = await prisma.enrollments.findMany({
            where: { user_id: BigInt(req.user.id) },
            include: enrollmentInclude,
            orderBy: { enrolled_at: "desc" }
        });

        res.json({ status: "success", enrollments: enrollments.map(serializeEnrollment) });
    } catch (error) {
        console.error("List my enrollments error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching your enrollments" });
    }
};

// POST /api/enrollments — self-enroll into a published course. If cohort_id
// is given, that cohort must actually offer the course (a real
// cohort_courses link) — otherwise the request is rejected rather than
// silently creating an enrollment the cohort knows nothing about.
const enroll = async (req, res) => {
    try {
        const { course_id, cohort_id } = req.body;
        if (!course_id) {
            return res.status(400).json({ status: "error", message: "course_id is required" });
        }

        const parsedCourseId = parseId(course_id);
        if (parsedCourseId === null) {
            return res.status(400).json({ status: "error", message: "Invalid course_id" });
        }

        const course = await prisma.courses.findUnique({ where: { id: parsedCourseId } });
        if (!course || course.status !== "published") {
            return res.status(404).json({ status: "error", message: "Course not found" });
        }

        const userId = BigInt(req.user.id);

        let parsedCohortId = null;
        if (cohort_id !== undefined && cohort_id !== null) {
            parsedCohortId = parseId(cohort_id);
            if (parsedCohortId === null) {
                return res.status(400).json({ status: "error", message: "Invalid cohort_id" });
            }
            const offeredInCohort = await prisma.cohort_courses.findUnique({
                where: { cohort_id_course_id: { cohort_id: parsedCohortId, course_id: parsedCourseId } }
            });
            if (!offeredInCohort) {
                return res.status(400).json({ status: "error", message: "That cohort does not offer this course" });
            }
        }

        const existing = await prisma.enrollments.findUnique({
            where: { user_id_course_id: { user_id: userId, course_id: parsedCourseId } }
        });
        if (existing) {
            return res.status(409).json({ status: "error", message: "You are already enrolled in this course" });
        }

        const enrollment = await prisma.enrollments.create({
            data: { user_id: userId, course_id: parsedCourseId, cohort_id: parsedCohortId, status: "active" },
            include: enrollmentInclude
        });

        res.status(201).json({ status: "success", enrollment: serializeEnrollment(enrollment) });
    } catch (error) {
        console.error("Self-enroll error:", error);
        res.status(500).json({ status: "error", message: "Server error while enrolling" });
    }
};

// PATCH /api/enrollments/:id — the only self-service change allowed is
// withdrawing from an active enrollment. Anything else (marking complete,
// reassigning a cohort) is admin-only, via adminEnrollmentController.js.
const withdraw = async (req, res) => {
    try {
        const enrollmentId = parseId(req.params.id);
        if (enrollmentId === null) {
            return res.status(400).json({ status: "error", message: "Invalid enrollment id" });
        }

        const userId = BigInt(req.user.id);

        const existing = await prisma.enrollments.findFirst({
            where: { id: enrollmentId, user_id: userId }
        });
        if (!existing) {
            return res.status(404).json({ status: "error", message: "Enrollment not found" });
        }

        if (existing.status !== "active") {
            return res.status(400).json({ status: "error", message: "Only an active enrollment can be withdrawn" });
        }

        const updated = await prisma.enrollments.update({
            where: { id: enrollmentId },
            data: { status: "withdrawn" },
            include: enrollmentInclude
        });

        res.json({ status: "success", enrollment: serializeEnrollment(updated) });
    } catch (error) {
        console.error("Withdraw enrollment error:", error);
        res.status(500).json({ status: "error", message: "Server error while withdrawing" });
    }
};

module.exports = { listMyEnrollments, enroll, withdraw };
