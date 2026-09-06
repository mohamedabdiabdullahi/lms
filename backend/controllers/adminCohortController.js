const prisma = require("../config/prisma");
const { serializeCohort, serializeCohortCourse, serializeCohortMember } = require("../utils/serialize");
const { parseId } = require("../utils/parseId");

const ALLOWED_COHORT_STATUSES = ["planned", "active", "completed", "archived"];
const ALLOWED_LINK_STATUSES = ["active", "inactive"]; // shared by cohort_courses and cohort_members

const cohortInclude = {
    programs: { select: { name: true, slug: true } },
    _count: { select: { cohort_courses: true, cohort_members: true } }
};

const parseOptionalDate = (value, label, errors) => {
    if (value === undefined || value === null) return undefined;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        errors.push(`${label} must be a valid date`);
        return undefined;
    }
    return date;
};

// GET /api/admin/cohorts?program_id=&status=&search=&page=&limit=
const listCohorts = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const { search, status, program_id } = req.query;

        const where = {};

        if (status) where.status = status;

        if (program_id) {
            const parsedProgramId = parseId(program_id);
            if (parsedProgramId === null) {
                return res.status(400).json({ status: "error", message: "Invalid program_id" });
            }
            where.program_id = parsedProgramId;
        }

        if (search) {
            where.OR = [
                { name: { contains: search } },
                { code: { contains: search } }
            ];
        }

        const [cohorts, total] = await Promise.all([
            prisma.cohorts.findMany({
                where,
                include: cohortInclude,
                orderBy: { created_at: "desc" },
                skip: (page - 1) * limit,
                take: limit
            }),
            prisma.cohorts.count({ where })
        ]);

        res.json({
            status: "success",
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            cohorts: cohorts.map(serializeCohort)
        });
    } catch (error) {
        console.error("Admin list cohorts error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing cohorts" });
    }
};

// GET /api/admin/cohorts/:id — full detail: attached courses + members.
const getCohort = async (req, res) => {
    try {
        const cohortId = parseId(req.params.id);
        if (cohortId === null) {
            return res.status(400).json({ status: "error", message: "Invalid cohort id" });
        }

        const cohort = await prisma.cohorts.findUnique({
            where: { id: cohortId },
            include: {
                programs: { select: { name: true, slug: true } },
                cohort_courses: { include: { courses: { select: { title: true, slug: true } } } },
                cohort_members: {
                    include: { users: { select: { first_name: true, last_name: true, email: true } } }
                }
            }
        });

        if (!cohort) {
            return res.status(404).json({ status: "error", message: "Cohort not found" });
        }

        res.json({ status: "success", cohort: serializeCohort(cohort) });
    } catch (error) {
        console.error("Admin get cohort error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching cohort" });
    }
};

// POST /api/admin/cohorts
const createCohort = async (req, res) => {
    try {
        const { program_id, name, code, description, start_date, end_date, status } = req.body;

        if (!program_id || !name || !code) {
            return res.status(400).json({ status: "error", message: "program_id, name and code are required" });
        }

        if (status !== undefined && !ALLOWED_COHORT_STATUSES.includes(status)) {
            return res.status(400).json({
                status: "error",
                message: `status must be one of: ${ALLOWED_COHORT_STATUSES.join(", ")}`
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

        const existingCode = await prisma.cohorts.findUnique({ where: { code } });
        if (existingCode) {
            return res.status(409).json({ status: "error", message: "That cohort code is already in use" });
        }

        const dateErrors = [];
        const parsedStartDate = parseOptionalDate(start_date, "start_date", dateErrors);
        const parsedEndDate = parseOptionalDate(end_date, "end_date", dateErrors);
        if (dateErrors.length > 0) {
            return res.status(400).json({ status: "error", message: dateErrors.join("; ") });
        }

        const cohort = await prisma.cohorts.create({
            data: {
                program_id: parsedProgramId,
                name,
                code,
                description: description || null,
                start_date: parsedStartDate ?? null,
                end_date: parsedEndDate ?? null,
                status: status || "planned"
            },
            include: cohortInclude
        });

        res.status(201).json({ status: "success", cohort: serializeCohort(cohort) });
    } catch (error) {
        console.error("Create cohort error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating cohort" });
    }
};

// PATCH /api/admin/cohorts/:id
const updateCohort = async (req, res) => {
    try {
        const cohortId = parseId(req.params.id);
        if (cohortId === null) {
            return res.status(400).json({ status: "error", message: "Invalid cohort id" });
        }

        const existing = await prisma.cohorts.findUnique({ where: { id: cohortId } });
        if (!existing) {
            return res.status(404).json({ status: "error", message: "Cohort not found" });
        }

        const { program_id, name, code, description, start_date, end_date, status } = req.body;
        const data = {};

        if (name !== undefined) data.name = name;
        if (description !== undefined) data.description = description;

        if (status !== undefined) {
            if (!ALLOWED_COHORT_STATUSES.includes(status)) {
                return res.status(400).json({
                    status: "error",
                    message: `status must be one of: ${ALLOWED_COHORT_STATUSES.join(", ")}`
                });
            }
            data.status = status;
        }

        if (code !== undefined && code !== existing.code) {
            const codeTaken = await prisma.cohorts.findUnique({ where: { code } });
            if (codeTaken) {
                return res.status(409).json({ status: "error", message: "That cohort code is already in use" });
            }
            data.code = code;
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

        const dateErrors = [];
        if (start_date !== undefined) data.start_date = start_date === null ? null : parseOptionalDate(start_date, "start_date", dateErrors);
        if (end_date !== undefined) data.end_date = end_date === null ? null : parseOptionalDate(end_date, "end_date", dateErrors);
        if (dateErrors.length > 0) {
            return res.status(400).json({ status: "error", message: dateErrors.join("; ") });
        }

        if (Object.keys(data).length === 0) {
            return res.status(400).json({ status: "error", message: "No valid fields to update" });
        }

        const updated = await prisma.cohorts.update({ where: { id: cohortId }, data, include: cohortInclude });
        res.json({ status: "success", cohort: serializeCohort(updated) });
    } catch (error) {
        console.error("Update cohort error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating cohort" });
    }
};

// POST /api/admin/cohorts/:id/courses — attaches a course to the cohort.
const addCourseToCohort = async (req, res) => {
    try {
        const cohortId = parseId(req.params.id);
        if (cohortId === null) {
            return res.status(400).json({ status: "error", message: "Invalid cohort id" });
        }

        const cohort = await prisma.cohorts.findUnique({ where: { id: cohortId } });
        if (!cohort) {
            return res.status(404).json({ status: "error", message: "Cohort not found" });
        }

        const { course_id, available_from, available_until, status } = req.body;
        if (!course_id) {
            return res.status(400).json({ status: "error", message: "course_id is required" });
        }

        if (status !== undefined && !ALLOWED_LINK_STATUSES.includes(status)) {
            return res.status(400).json({
                status: "error",
                message: `status must be one of: ${ALLOWED_LINK_STATUSES.join(", ")}`
            });
        }

        const parsedCourseId = parseId(course_id);
        if (parsedCourseId === null) {
            return res.status(400).json({ status: "error", message: "Invalid course_id" });
        }
        const course = await prisma.courses.findUnique({ where: { id: parsedCourseId } });
        if (!course) {
            return res.status(400).json({ status: "error", message: "That course does not exist" });
        }

        const existingLink = await prisma.cohort_courses.findUnique({
            where: { cohort_id_course_id: { cohort_id: cohortId, course_id: parsedCourseId } }
        });
        if (existingLink) {
            return res.status(409).json({ status: "error", message: "That course is already attached to this cohort" });
        }

        const dateErrors = [];
        const parsedFrom = parseOptionalDate(available_from, "available_from", dateErrors);
        const parsedUntil = parseOptionalDate(available_until, "available_until", dateErrors);
        if (dateErrors.length > 0) {
            return res.status(400).json({ status: "error", message: dateErrors.join("; ") });
        }

        const link = await prisma.cohort_courses.create({
            data: {
                cohort_id: cohortId,
                course_id: parsedCourseId,
                available_from: parsedFrom ?? null,
                available_until: parsedUntil ?? null,
                status: status || "active"
            },
            include: { courses: { select: { title: true, slug: true } } }
        });

        res.status(201).json({ status: "success", cohort_course: serializeCohortCourse(link) });
    } catch (error) {
        console.error("Add course to cohort error:", error);
        res.status(500).json({ status: "error", message: "Server error while attaching course to cohort" });
    }
};

// PATCH /api/admin/cohorts/:id/courses/:courseId
const updateCohortCourse = async (req, res) => {
    try {
        const cohortId = parseId(req.params.id);
        const courseId = parseId(req.params.courseId);
        if (cohortId === null || courseId === null) {
            return res.status(400).json({ status: "error", message: "Invalid cohort id or course id" });
        }

        const existingLink = await prisma.cohort_courses.findUnique({
            where: { cohort_id_course_id: { cohort_id: cohortId, course_id: courseId } }
        });
        if (!existingLink) {
            return res.status(404).json({ status: "error", message: "That course is not attached to this cohort" });
        }

        const { available_from, available_until, status } = req.body;
        const data = {};

        if (status !== undefined) {
            if (!ALLOWED_LINK_STATUSES.includes(status)) {
                return res.status(400).json({
                    status: "error",
                    message: `status must be one of: ${ALLOWED_LINK_STATUSES.join(", ")}`
                });
            }
            data.status = status;
        }

        const dateErrors = [];
        if (available_from !== undefined) data.available_from = available_from === null ? null : parseOptionalDate(available_from, "available_from", dateErrors);
        if (available_until !== undefined) data.available_until = available_until === null ? null : parseOptionalDate(available_until, "available_until", dateErrors);
        if (dateErrors.length > 0) {
            return res.status(400).json({ status: "error", message: dateErrors.join("; ") });
        }

        if (Object.keys(data).length === 0) {
            return res.status(400).json({ status: "error", message: "No valid fields to update" });
        }

        const updated = await prisma.cohort_courses.update({
            where: { cohort_id_course_id: { cohort_id: cohortId, course_id: courseId } },
            data,
            include: { courses: { select: { title: true, slug: true } } }
        });

        res.json({ status: "success", cohort_course: serializeCohortCourse(updated) });
    } catch (error) {
        console.error("Update cohort course error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating cohort course" });
    }
};

// POST /api/admin/cohorts/:id/members — enrolls a user into the cohort.
const addMemberToCohort = async (req, res) => {
    try {
        const cohortId = parseId(req.params.id);
        if (cohortId === null) {
            return res.status(400).json({ status: "error", message: "Invalid cohort id" });
        }

        const cohort = await prisma.cohorts.findUnique({ where: { id: cohortId } });
        if (!cohort) {
            return res.status(404).json({ status: "error", message: "Cohort not found" });
        }

        const { user_id } = req.body;
        if (!user_id) {
            return res.status(400).json({ status: "error", message: "user_id is required" });
        }

        const parsedUserId = parseId(user_id);
        if (parsedUserId === null) {
            return res.status(400).json({ status: "error", message: "Invalid user_id" });
        }
        const user = await prisma.users.findUnique({ where: { id: parsedUserId } });
        if (!user) {
            return res.status(400).json({ status: "error", message: "That user does not exist" });
        }

        const existingMember = await prisma.cohort_members.findUnique({
            where: { cohort_id_user_id: { cohort_id: cohortId, user_id: parsedUserId } }
        });
        if (existingMember) {
            return res.status(409).json({ status: "error", message: "That user is already a member of this cohort" });
        }

        const member = await prisma.cohort_members.create({
            data: { cohort_id: cohortId, user_id: parsedUserId, status: "active" },
            include: { users: { select: { first_name: true, last_name: true, email: true } } }
        });

        res.status(201).json({ status: "success", member: serializeCohortMember(member) });
    } catch (error) {
        console.error("Add member to cohort error:", error);
        res.status(500).json({ status: "error", message: "Server error while adding member to cohort" });
    }
};

// PATCH /api/admin/cohorts/:id/members/:userId
const updateCohortMember = async (req, res) => {
    try {
        const cohortId = parseId(req.params.id);
        const userId = parseId(req.params.userId);
        if (cohortId === null || userId === null) {
            return res.status(400).json({ status: "error", message: "Invalid cohort id or user id" });
        }

        const { status } = req.body;
        if (status === undefined) {
            return res.status(400).json({ status: "error", message: "status is required" });
        }
        if (!ALLOWED_LINK_STATUSES.includes(status)) {
            return res.status(400).json({
                status: "error",
                message: `status must be one of: ${ALLOWED_LINK_STATUSES.join(", ")}`
            });
        }

        const existingMember = await prisma.cohort_members.findUnique({
            where: { cohort_id_user_id: { cohort_id: cohortId, user_id: userId } }
        });
        if (!existingMember) {
            return res.status(404).json({ status: "error", message: "That user is not a member of this cohort" });
        }

        const updated = await prisma.cohort_members.update({
            where: { cohort_id_user_id: { cohort_id: cohortId, user_id: userId } },
            data: { status },
            include: { users: { select: { first_name: true, last_name: true, email: true } } }
        });

        res.json({ status: "success", member: serializeCohortMember(updated) });
    } catch (error) {
        console.error("Update cohort member error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating cohort member" });
    }
};

module.exports = {
    listCohorts,
    getCohort,
    createCohort,
    updateCohort,
    addCourseToCohort,
    updateCohortCourse,
    addMemberToCohort,
    updateCohortMember,
    ALLOWED_COHORT_STATUSES,
    ALLOWED_LINK_STATUSES
};
