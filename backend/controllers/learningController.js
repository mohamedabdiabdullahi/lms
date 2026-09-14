const prisma = require("../config/prisma");
const { parseId } = require("../utils/parseId");
const { serializeUnit, serializeProgress, serializeSubmission } = require("../utils/serialize");

// Learner-facing content: read-only, enrollment-gated, and only ever shows
// "active" units/topics/contents — the authoring-side draft/archived states
// stay invisible here (contentController.js is where those are managed).

const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];

const canViewCourse = async (req, course) => {
    if (ADMIN_ROLES.includes(req.user.role)) return true;
    if (course.instructor_id && course.instructor_id.toString() === req.user.id) return true;
    const enrollment = await prisma.enrollments.findUnique({
        where: { user_id_course_id: { user_id: BigInt(req.user.id), course_id: course.id } }
    });
    return Boolean(enrollment && ["active", "completed"].includes(enrollment.status));
};

// GET /api/courses/:slug/learn
const getCourseForLearning = async (req, res) => {
    try {
        const course = await prisma.courses.findUnique({ where: { slug: req.params.slug } });
        if (!course) return res.status(404).json({ status: "error", message: "Course not found" });

        if (!(await canViewCourse(req, course))) {
            return res.status(403).json({ status: "error", message: "Enroll in this course to access its content" });
        }

        const userId = BigInt(req.user.id);

        const units = await prisma.course_units.findMany({
            where: { course_id: course.id, status: "active" },
            orderBy: { sort_order: "asc" },
            include: {
                topics: {
                    where: { status: "active" },
                    orderBy: { sort_order: "asc" },
                    include: {
                        learning_contents: { where: { status: "active" }, orderBy: { sort_order: "asc" } },
                        assignments: {
                            where: { status: "active" },
                            include: { assignment_submissions: { where: { user_id: userId } } }
                        },
                        quizzes: {
                            where: { status: "active" },
                            include: {
                                quiz_questions: { include: { quiz_options: { orderBy: { sort_order: "asc" } } }, orderBy: { sort_order: "asc" } },
                                quiz_attempts: { where: { user_id: userId }, orderBy: { attempt_number: "desc" } }
                            }
                        },
                        topic_progress: { where: { user_id: userId } }
                    }
                }
            }
        });

        const serialized = units.map(serializeUnit).map((unit) => ({
            ...unit,
            topics: unit.topics.map((topic) => ({
                ...topic,
                assignments: topic.assignments.map((a) => {
                    const { model_answer, ...rest } = a;
                    return rest;
                }),
                // serializeUnit already ran serializeQuiz/serializeQuestion with the
                // authoring default (is_correct visible) — strip it here instead of
                // re-serializing, since the raw quiz_options -> options shape has
                // already been transformed by that point.
                quizzes: topic.quizzes.map((quiz) => ({
                    ...quiz,
                    questions: quiz.questions.map((question) => ({
                        ...question,
                        options: question.options.map(({ is_correct, ...option }) => option)
                    }))
                }))
            }))
        }));

        res.json({ status: "success", course_id: course.id.toString(), course_title: course.title, units: serialized });
    } catch (error) {
        console.error("Get course for learning error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching course content" });
    }
};

// POST /api/topics/:id/progress — body: { completed: boolean }
const updateProgress = async (req, res) => {
    try {
        const topicId = parseId(req.params.id);
        if (topicId === null) return res.status(400).json({ status: "error", message: "Invalid topic id" });

        const topic = await prisma.topics.findUnique({
            where: { id: topicId },
            select: { course_units: { select: { courses: true } } }
        });
        const course = topic?.course_units?.courses;
        if (!course) return res.status(404).json({ status: "error", message: "Topic not found" });
        if (!(await canViewCourse(req, course))) {
            return res.status(403).json({ status: "error", message: "Enroll in this course to track progress" });
        }

        const { completed } = req.body;
        const userId = BigInt(req.user.id);
        const now = new Date();

        const progress = await prisma.topic_progress.upsert({
            where: { user_id_topic_id: { user_id: userId, topic_id: topicId } },
            update: {
                progress_percent: completed ? 100 : 0,
                completed_at: completed ? now : null,
                last_accessed_at: now
            },
            create: {
                user_id: userId,
                topic_id: topicId,
                progress_percent: completed ? 100 : 0,
                started_at: now,
                completed_at: completed ? now : null,
                last_accessed_at: now
            }
        });

        res.json({ status: "success", progress: serializeProgress(progress) });
    } catch (error) {
        console.error("Update progress error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating progress" });
    }
};

// POST /api/assignments/:id/submissions — upsert the caller's own submission.
const submitAssignment = async (req, res) => {
    try {
        const assignmentId = parseId(req.params.id);
        if (assignmentId === null) return res.status(400).json({ status: "error", message: "Invalid assignment id" });

        const assignment = await prisma.assignments.findUnique({
            where: { id: assignmentId },
            select: { topics: { select: { course_units: { select: { courses: true } } } } }
        });
        const course = assignment?.topics?.course_units?.courses;
        if (!course) return res.status(404).json({ status: "error", message: "Assignment not found" });
        if (!(await canViewCourse(req, course))) {
            return res.status(403).json({ status: "error", message: "Enroll in this course to submit this assignment" });
        }

        const { submission_text, file_url } = req.body;
        if (!submission_text && !file_url) {
            return res.status(400).json({ status: "error", message: "submission_text or file_url is required" });
        }

        const userId = BigInt(req.user.id);
        const now = new Date();

        const submission = await prisma.assignment_submissions.upsert({
            where: { assignment_id_user_id: { assignment_id: assignmentId, user_id: userId } },
            update: {
                submission_text: submission_text || null,
                file_url: file_url || null,
                submitted_at: now,
                status: "submitted",
                score: null,
                feedback: null,
                reviewed_by: null,
                reviewed_at: null
            },
            create: {
                assignment_id: assignmentId,
                user_id: userId,
                submission_text: submission_text || null,
                file_url: file_url || null,
                submitted_at: now,
                status: "submitted"
            }
        });

        res.status(201).json({ status: "success", submission: serializeSubmission(submission) });
    } catch (error) {
        console.error("Submit assignment error:", error);
        res.status(500).json({ status: "error", message: "Server error while submitting assignment" });
    }
};

module.exports = { getCourseForLearning, updateProgress, submitAssignment };
