const prisma = require("../config/prisma");
const { parseId } = require("../utils/parseId");
const {
    serializeUnit,
    serializeTopic,
    serializeContent,
    serializeAssignment,
    serializeSubmission
} = require("../utils/serialize");

// Course content authoring — units > topics > (learning contents + assignments).
// Every write here is gated to ADMIN/SUPER_ADMIN or the course's own
// instructor; nothing here is reachable by a PARTICIPANT (see
// learningController.js for the read-only, enrollment-gated learner view).

const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];
const ALLOWED_STATUSES = ["active", "archived"];
const ALLOWED_CONTENT_TYPES = ["video", "document", "link", "text"];
const ALLOWED_SUBMISSION_TYPES = ["text", "file", "link"];

const canManageCourse = async (req, courseId) => {
    if (ADMIN_ROLES.includes(req.user.role)) return true;
    const course = await prisma.courses.findUnique({ where: { id: courseId }, select: { instructor_id: true } });
    return Boolean(course?.instructor_id && course.instructor_id.toString() === req.user.id);
};

const courseIdOfUnit = async (unitId) => {
    const unit = await prisma.course_units.findUnique({ where: { id: unitId }, select: { course_id: true } });
    return unit?.course_id ?? null;
};

const courseIdOfTopic = async (topicId) => {
    const topic = await prisma.topics.findUnique({
        where: { id: topicId },
        select: { course_units: { select: { course_id: true } } }
    });
    return topic?.course_units?.course_id ?? null;
};

const courseIdOfContent = async (contentId) => {
    const content = await prisma.learning_contents.findUnique({
        where: { id: contentId },
        select: { topics: { select: { course_units: { select: { course_id: true } } } } }
    });
    return content?.topics?.course_units?.course_id ?? null;
};

const courseIdOfAssignment = async (assignmentId) => {
    const assignment = await prisma.assignments.findUnique({
        where: { id: assignmentId },
        select: { topics: { select: { course_units: { select: { course_id: true } } } } }
    });
    return assignment?.topics?.course_units?.course_id ?? null;
};

const courseIdOfSubmission = async (submissionId) => {
    const submission = await prisma.assignment_submissions.findUnique({
        where: { id: submissionId },
        select: { assignments: { select: { topics: { select: { course_units: { select: { course_id: true } } } } } } }
    });
    return submission?.assignments?.topics?.course_units?.course_id ?? null;
};

const forbidden = (res) => res.status(403).json({ status: "error", message: "You do not have permission to manage this course" });

// GET /api/courses/:courseId/units — full authoring tree, every status.
const listCourseContent = async (req, res) => {
    try {
        const courseId = parseId(req.params.courseId);
        if (courseId === null) return res.status(400).json({ status: "error", message: "Invalid course id" });

        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const units = await prisma.course_units.findMany({
            where: { course_id: courseId },
            orderBy: { sort_order: "asc" },
            include: {
                topics: {
                    orderBy: { sort_order: "asc" },
                    include: {
                        learning_contents: { orderBy: { sort_order: "asc" } },
                        assignments: true,
                        quizzes: {
                            include: { quiz_questions: { include: { quiz_options: { orderBy: { sort_order: "asc" } } }, orderBy: { sort_order: "asc" } } }
                        }
                    }
                }
            }
        });

        res.json({ status: "success", units: units.map(serializeUnit) });
    } catch (error) {
        console.error("List course content error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching course content" });
    }
};

// POST /api/courses/:courseId/units
const createUnit = async (req, res) => {
    try {
        const courseId = parseId(req.params.courseId);
        if (courseId === null) return res.status(400).json({ status: "error", message: "Invalid course id" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { title, description, sort_order, status } = req.body;
        if (!title) return res.status(400).json({ status: "error", message: "title is required" });
        if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
        }

        const unit = await prisma.course_units.create({
            data: { course_id: courseId, title, description: description || null, sort_order: sort_order ?? 0, status: status || "active" }
        });

        res.status(201).json({ status: "success", unit: serializeUnit(unit) });
    } catch (error) {
        console.error("Create unit error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating unit" });
    }
};

// PATCH /api/units/:id
const updateUnit = async (req, res) => {
    try {
        const unitId = parseId(req.params.id);
        if (unitId === null) return res.status(400).json({ status: "error", message: "Invalid unit id" });

        const courseId = await courseIdOfUnit(unitId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Unit not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { title, description, sort_order, status } = req.body;
        const data = {};
        if (title !== undefined) data.title = title;
        if (description !== undefined) data.description = description;
        if (sort_order !== undefined) data.sort_order = sort_order;
        if (status !== undefined) {
            if (!ALLOWED_STATUSES.includes(status)) {
                return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
            }
            data.status = status;
        }
        if (Object.keys(data).length === 0) return res.status(400).json({ status: "error", message: "No valid fields to update" });

        const unit = await prisma.course_units.update({ where: { id: unitId }, data });
        res.json({ status: "success", unit: serializeUnit(unit) });
    } catch (error) {
        console.error("Update unit error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating unit" });
    }
};

// DELETE /api/units/:id — cascades to its topics/contents/assignments.
const deleteUnit = async (req, res) => {
    try {
        const unitId = parseId(req.params.id);
        if (unitId === null) return res.status(400).json({ status: "error", message: "Invalid unit id" });

        const courseId = await courseIdOfUnit(unitId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Unit not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        await prisma.course_units.delete({ where: { id: unitId } });
        res.json({ status: "success", message: "Unit deleted" });
    } catch (error) {
        console.error("Delete unit error:", error);
        res.status(500).json({ status: "error", message: "Server error while deleting unit" });
    }
};

// POST /api/units/:id/topics
const createTopic = async (req, res) => {
    try {
        const unitId = parseId(req.params.id);
        if (unitId === null) return res.status(400).json({ status: "error", message: "Invalid unit id" });

        const courseId = await courseIdOfUnit(unitId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Unit not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { title, description, sort_order, is_required, status } = req.body;
        if (!title) return res.status(400).json({ status: "error", message: "title is required" });
        if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
        }

        const topic = await prisma.topics.create({
            data: {
                unit_id: unitId,
                title,
                description: description || null,
                sort_order: sort_order ?? 0,
                is_required: is_required ?? true,
                status: status || "active"
            }
        });

        res.status(201).json({ status: "success", topic: serializeTopic(topic) });
    } catch (error) {
        console.error("Create topic error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating topic" });
    }
};

// PATCH /api/topics/:id
const updateTopic = async (req, res) => {
    try {
        const topicId = parseId(req.params.id);
        if (topicId === null) return res.status(400).json({ status: "error", message: "Invalid topic id" });

        const courseId = await courseIdOfTopic(topicId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Topic not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { title, description, sort_order, is_required, status } = req.body;
        const data = {};
        if (title !== undefined) data.title = title;
        if (description !== undefined) data.description = description;
        if (sort_order !== undefined) data.sort_order = sort_order;
        if (is_required !== undefined) data.is_required = is_required;
        if (status !== undefined) {
            if (!ALLOWED_STATUSES.includes(status)) {
                return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
            }
            data.status = status;
        }
        if (Object.keys(data).length === 0) return res.status(400).json({ status: "error", message: "No valid fields to update" });

        const topic = await prisma.topics.update({ where: { id: topicId }, data });
        res.json({ status: "success", topic: serializeTopic(topic) });
    } catch (error) {
        console.error("Update topic error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating topic" });
    }
};

// DELETE /api/topics/:id
const deleteTopic = async (req, res) => {
    try {
        const topicId = parseId(req.params.id);
        if (topicId === null) return res.status(400).json({ status: "error", message: "Invalid topic id" });

        const courseId = await courseIdOfTopic(topicId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Topic not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        await prisma.topics.delete({ where: { id: topicId } });
        res.json({ status: "success", message: "Topic deleted" });
    } catch (error) {
        console.error("Delete topic error:", error);
        res.status(500).json({ status: "error", message: "Server error while deleting topic" });
    }
};

// POST /api/topics/:id/contents — a lesson (video/document/link/text) inside a topic.
const createContent = async (req, res) => {
    try {
        const topicId = parseId(req.params.id);
        if (topicId === null) return res.status(400).json({ status: "error", message: "Invalid topic id" });

        const courseId = await courseIdOfTopic(topicId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Topic not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { title, content_type, body, file_url, external_url, duration_seconds, sort_order, is_required, status } = req.body;
        if (!title || !content_type) return res.status(400).json({ status: "error", message: "title and content_type are required" });
        if (!ALLOWED_CONTENT_TYPES.includes(content_type)) {
            return res.status(400).json({ status: "error", message: `content_type must be one of: ${ALLOWED_CONTENT_TYPES.join(", ")}` });
        }
        if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
        }

        const content = await prisma.learning_contents.create({
            data: {
                topic_id: topicId,
                title,
                content_type,
                body: body || null,
                file_url: file_url || null,
                external_url: external_url || null,
                duration_seconds: duration_seconds ?? null,
                sort_order: sort_order ?? 0,
                is_required: is_required ?? true,
                status: status || "active"
            }
        });

        res.status(201).json({ status: "success", content: serializeContent(content) });
    } catch (error) {
        console.error("Create content error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating content" });
    }
};

// PATCH /api/contents/:id
const updateContent = async (req, res) => {
    try {
        const contentId = parseId(req.params.id);
        if (contentId === null) return res.status(400).json({ status: "error", message: "Invalid content id" });

        const courseId = await courseIdOfContent(contentId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Content not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { title, content_type, body, file_url, external_url, duration_seconds, sort_order, is_required, status } = req.body;
        const data = {};
        if (title !== undefined) data.title = title;
        if (body !== undefined) data.body = body;
        if (file_url !== undefined) data.file_url = file_url;
        if (external_url !== undefined) data.external_url = external_url;
        if (duration_seconds !== undefined) data.duration_seconds = duration_seconds;
        if (sort_order !== undefined) data.sort_order = sort_order;
        if (is_required !== undefined) data.is_required = is_required;
        if (content_type !== undefined) {
            if (!ALLOWED_CONTENT_TYPES.includes(content_type)) {
                return res.status(400).json({ status: "error", message: `content_type must be one of: ${ALLOWED_CONTENT_TYPES.join(", ")}` });
            }
            data.content_type = content_type;
        }
        if (status !== undefined) {
            if (!ALLOWED_STATUSES.includes(status)) {
                return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
            }
            data.status = status;
        }
        if (Object.keys(data).length === 0) return res.status(400).json({ status: "error", message: "No valid fields to update" });

        const content = await prisma.learning_contents.update({ where: { id: contentId }, data });
        res.json({ status: "success", content: serializeContent(content) });
    } catch (error) {
        console.error("Update content error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating content" });
    }
};

// DELETE /api/contents/:id
const deleteContent = async (req, res) => {
    try {
        const contentId = parseId(req.params.id);
        if (contentId === null) return res.status(400).json({ status: "error", message: "Invalid content id" });

        const courseId = await courseIdOfContent(contentId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Content not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        await prisma.learning_contents.delete({ where: { id: contentId } });
        res.json({ status: "success", message: "Content deleted" });
    } catch (error) {
        console.error("Delete content error:", error);
        res.status(500).json({ status: "error", message: "Server error while deleting content" });
    }
};

// POST /api/topics/:id/assignments
const createAssignment = async (req, res) => {
    try {
        const topicId = parseId(req.params.id);
        if (topicId === null) return res.status(400).json({ status: "error", message: "Invalid topic id" });

        const courseId = await courseIdOfTopic(topicId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Topic not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { title, instructions, submission_type, model_answer, max_score, due_date, allow_late_submission, status } = req.body;
        if (!title) return res.status(400).json({ status: "error", message: "title is required" });
        if (submission_type !== undefined && !ALLOWED_SUBMISSION_TYPES.includes(submission_type)) {
            return res.status(400).json({ status: "error", message: `submission_type must be one of: ${ALLOWED_SUBMISSION_TYPES.join(", ")}` });
        }
        if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
        }

        const assignment = await prisma.assignments.create({
            data: {
                topic_id: topicId,
                title,
                instructions: instructions || null,
                submission_type: submission_type || "text",
                model_answer: model_answer || null,
                max_score: max_score ?? null,
                due_date: due_date ? new Date(due_date) : null,
                allow_late_submission: allow_late_submission ?? false,
                status: status || "active"
            }
        });

        res.status(201).json({ status: "success", assignment: serializeAssignment(assignment) });
    } catch (error) {
        console.error("Create assignment error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating assignment" });
    }
};

// PATCH /api/assignments/:id
const updateAssignment = async (req, res) => {
    try {
        const assignmentId = parseId(req.params.id);
        if (assignmentId === null) return res.status(400).json({ status: "error", message: "Invalid assignment id" });

        const courseId = await courseIdOfAssignment(assignmentId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Assignment not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { title, instructions, submission_type, model_answer, max_score, due_date, allow_late_submission, status } = req.body;
        const data = {};
        if (title !== undefined) data.title = title;
        if (instructions !== undefined) data.instructions = instructions;
        if (model_answer !== undefined) data.model_answer = model_answer;
        if (max_score !== undefined) data.max_score = max_score;
        if (due_date !== undefined) data.due_date = due_date ? new Date(due_date) : null;
        if (allow_late_submission !== undefined) data.allow_late_submission = allow_late_submission;
        if (submission_type !== undefined) {
            if (!ALLOWED_SUBMISSION_TYPES.includes(submission_type)) {
                return res.status(400).json({ status: "error", message: `submission_type must be one of: ${ALLOWED_SUBMISSION_TYPES.join(", ")}` });
            }
            data.submission_type = submission_type;
        }
        if (status !== undefined) {
            if (!ALLOWED_STATUSES.includes(status)) {
                return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
            }
            data.status = status;
        }
        if (Object.keys(data).length === 0) return res.status(400).json({ status: "error", message: "No valid fields to update" });

        const assignment = await prisma.assignments.update({ where: { id: assignmentId }, data });
        res.json({ status: "success", assignment: serializeAssignment(assignment) });
    } catch (error) {
        console.error("Update assignment error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating assignment" });
    }
};

// DELETE /api/assignments/:id
const deleteAssignment = async (req, res) => {
    try {
        const assignmentId = parseId(req.params.id);
        if (assignmentId === null) return res.status(400).json({ status: "error", message: "Invalid assignment id" });

        const courseId = await courseIdOfAssignment(assignmentId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Assignment not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        await prisma.assignments.delete({ where: { id: assignmentId } });
        res.json({ status: "success", message: "Assignment deleted" });
    } catch (error) {
        console.error("Delete assignment error:", error);
        res.status(500).json({ status: "error", message: "Server error while deleting assignment" });
    }
};

// GET /api/assignments/:id/submissions — grading queue for the course owner.
const listSubmissions = async (req, res) => {
    try {
        const assignmentId = parseId(req.params.id);
        if (assignmentId === null) return res.status(400).json({ status: "error", message: "Invalid assignment id" });

        const courseId = await courseIdOfAssignment(assignmentId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Assignment not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const submissions = await prisma.assignment_submissions.findMany({
            where: { assignment_id: assignmentId },
            include: {
                users_assignment_submissions_user_idTousers: { select: { first_name: true, last_name: true, email: true } }
            },
            orderBy: { submitted_at: "desc" }
        });

        res.json({ status: "success", submissions: submissions.map(serializeSubmission) });
    } catch (error) {
        console.error("List submissions error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing submissions" });
    }
};

// PATCH /api/submissions/:id — grade a submission (score, feedback, status).
const gradeSubmission = async (req, res) => {
    try {
        const submissionId = parseId(req.params.id);
        if (submissionId === null) return res.status(400).json({ status: "error", message: "Invalid submission id" });

        const courseId = await courseIdOfSubmission(submissionId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Submission not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { score, feedback, status } = req.body;
        if (score === undefined && feedback === undefined && status === undefined) {
            return res.status(400).json({ status: "error", message: "No valid fields to update" });
        }
        if (status !== undefined && !["submitted", "reviewed"].includes(status)) {
            return res.status(400).json({ status: "error", message: "status must be one of: submitted, reviewed" });
        }

        const data = { reviewed_by: BigInt(req.user.id), reviewed_at: new Date() };
        if (score !== undefined) data.score = score;
        if (feedback !== undefined) data.feedback = feedback;
        if (status !== undefined) data.status = status;

        const submission = await prisma.assignment_submissions.update({
            where: { id: submissionId },
            data,
            include: {
                users_assignment_submissions_user_idTousers: { select: { first_name: true, last_name: true, email: true } }
            }
        });

        res.json({ status: "success", submission: serializeSubmission(submission) });
    } catch (error) {
        console.error("Grade submission error:", error);
        res.status(500).json({ status: "error", message: "Server error while grading submission" });
    }
};

module.exports = {
    listCourseContent,
    createUnit,
    updateUnit,
    deleteUnit,
    createTopic,
    updateTopic,
    deleteTopic,
    createContent,
    updateContent,
    deleteContent,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    listSubmissions,
    gradeSubmission
};
