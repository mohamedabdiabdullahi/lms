const prisma = require("../config/prisma");
const { parseId } = require("../utils/parseId");
const { serializeQuiz, serializeQuestion, serializeAttempt } = require("../utils/serialize");

// Quizzes are auto-graded (multiple_choice / true_false only), so unlike
// assignments there is no manual grading queue here — submitting an attempt
// grades it immediately against each question's marked-correct option.

const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];
const ALLOWED_STATUSES = ["active", "archived"];
const ALLOWED_QUESTION_TYPES = ["multiple_choice", "true_false"];

const canManageCourse = async (req, courseId) => {
    if (ADMIN_ROLES.includes(req.user.role)) return true;
    const course = await prisma.courses.findUnique({ where: { id: courseId }, select: { instructor_id: true } });
    return Boolean(course?.instructor_id && course.instructor_id.toString() === req.user.id);
};

const courseIdOfTopic = async (topicId) => {
    const topic = await prisma.topics.findUnique({
        where: { id: topicId },
        select: { course_units: { select: { course_id: true } } }
    });
    return topic?.course_units?.course_id ?? null;
};

const courseIdOfQuiz = async (quizId) => {
    const quiz = await prisma.quizzes.findUnique({
        where: { id: quizId },
        select: { topics: { select: { course_units: { select: { course_id: true } } } } }
    });
    return quiz?.topics?.course_units?.course_id ?? null;
};

const courseIdOfQuestion = async (questionId) => {
    const question = await prisma.quiz_questions.findUnique({
        where: { id: questionId },
        select: { quizzes: { select: { topics: { select: { course_units: { select: { course_id: true } } } } } } }
    });
    return question?.quizzes?.topics?.course_units?.course_id ?? null;
};

const forbidden = (res) => res.status(403).json({ status: "error", message: "You do not have permission to manage this course" });

const validateOptions = (question_type, options) => {
    if (!Array.isArray(options) || options.length < 2) {
        return "At least two options are required";
    }
    const correctCount = options.filter((o) => o.is_correct).length;
    if (correctCount !== 1) {
        return "Exactly one option must be marked as correct";
    }
    if (question_type === "true_false" && options.length !== 2) {
        return "true_false questions must have exactly two options";
    }
    if (options.some((o) => !o.option_text || !o.option_text.trim())) {
        return "Every option needs text";
    }
    return null;
};

// POST /api/topics/:id/quizzes
const createQuiz = async (req, res) => {
    try {
        const topicId = parseId(req.params.id);
        if (topicId === null) return res.status(400).json({ status: "error", message: "Invalid topic id" });

        const courseId = await courseIdOfTopic(topicId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Topic not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { title, description, passing_score, max_attempts, time_limit_minutes, status } = req.body;
        if (!title) return res.status(400).json({ status: "error", message: "title is required" });
        if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
        }

        const quiz = await prisma.quizzes.create({
            data: {
                topic_id: topicId,
                title,
                description: description || null,
                passing_score: passing_score ?? 70,
                max_attempts: max_attempts ?? null,
                time_limit_minutes: time_limit_minutes ?? null,
                status: status || "active"
            }
        });

        res.status(201).json({ status: "success", quiz: serializeQuiz(quiz) });
    } catch (error) {
        console.error("Create quiz error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating quiz" });
    }
};

// PATCH /api/quizzes/:id
const updateQuiz = async (req, res) => {
    try {
        const quizId = parseId(req.params.id);
        if (quizId === null) return res.status(400).json({ status: "error", message: "Invalid quiz id" });

        const courseId = await courseIdOfQuiz(quizId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Quiz not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { title, description, passing_score, max_attempts, time_limit_minutes, status } = req.body;
        const data = {};
        if (title !== undefined) data.title = title;
        if (description !== undefined) data.description = description;
        if (passing_score !== undefined) data.passing_score = passing_score;
        if (max_attempts !== undefined) data.max_attempts = max_attempts;
        if (time_limit_minutes !== undefined) data.time_limit_minutes = time_limit_minutes;
        if (status !== undefined) {
            if (!ALLOWED_STATUSES.includes(status)) {
                return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
            }
            data.status = status;
        }
        if (Object.keys(data).length === 0) return res.status(400).json({ status: "error", message: "No valid fields to update" });

        const quiz = await prisma.quizzes.update({ where: { id: quizId }, data });
        res.json({ status: "success", quiz: serializeQuiz(quiz) });
    } catch (error) {
        console.error("Update quiz error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating quiz" });
    }
};

// DELETE /api/quizzes/:id
const deleteQuiz = async (req, res) => {
    try {
        const quizId = parseId(req.params.id);
        if (quizId === null) return res.status(400).json({ status: "error", message: "Invalid quiz id" });

        const courseId = await courseIdOfQuiz(quizId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Quiz not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        await prisma.quizzes.delete({ where: { id: quizId } });
        res.json({ status: "success", message: "Quiz deleted" });
    } catch (error) {
        console.error("Delete quiz error:", error);
        res.status(500).json({ status: "error", message: "Server error while deleting quiz" });
    }
};

// POST /api/quizzes/:id/questions — creates the question and its options
// together, since a question without options isn't answerable.
const createQuestion = async (req, res) => {
    try {
        const quizId = parseId(req.params.id);
        if (quizId === null) return res.status(400).json({ status: "error", message: "Invalid quiz id" });

        const courseId = await courseIdOfQuiz(quizId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Quiz not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { question_text, question_type, points, sort_order, options } = req.body;
        if (!question_text) return res.status(400).json({ status: "error", message: "question_text is required" });

        const type = question_type || "multiple_choice";
        if (!ALLOWED_QUESTION_TYPES.includes(type)) {
            return res.status(400).json({ status: "error", message: `question_type must be one of: ${ALLOWED_QUESTION_TYPES.join(", ")}` });
        }

        const optionError = validateOptions(type, options);
        if (optionError) return res.status(400).json({ status: "error", message: optionError });

        const question = await prisma.quiz_questions.create({
            data: {
                quiz_id: quizId,
                question_text,
                question_type: type,
                points: points ?? 1,
                sort_order: sort_order ?? 0,
                quiz_options: {
                    create: options.map((o, i) => ({
                        option_text: o.option_text,
                        is_correct: Boolean(o.is_correct),
                        sort_order: i
                    }))
                }
            },
            include: { quiz_options: { orderBy: { sort_order: "asc" } } }
        });

        res.status(201).json({ status: "success", question: serializeQuestion(question) });
    } catch (error) {
        console.error("Create question error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating question" });
    }
};

// PATCH /api/questions/:id — passing `options` replaces the full option set.
const updateQuestion = async (req, res) => {
    try {
        const questionId = parseId(req.params.id);
        if (questionId === null) return res.status(400).json({ status: "error", message: "Invalid question id" });

        const courseId = await courseIdOfQuestion(questionId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Question not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        const { question_text, points, sort_order, options } = req.body;

        if (options !== undefined) {
            const existing = await prisma.quiz_questions.findUnique({ where: { id: questionId }, select: { question_type: true } });
            const optionError = validateOptions(existing.question_type, options);
            if (optionError) return res.status(400).json({ status: "error", message: optionError });
        }

        const data = {};
        if (question_text !== undefined) data.question_text = question_text;
        if (points !== undefined) data.points = points;
        if (sort_order !== undefined) data.sort_order = sort_order;

        const question = await prisma.$transaction(async (tx) => {
            if (Object.keys(data).length > 0) {
                await tx.quiz_questions.update({ where: { id: questionId }, data });
            }
            if (options !== undefined) {
                await tx.quiz_options.deleteMany({ where: { question_id: questionId } });
                await tx.quiz_options.createMany({
                    data: options.map((o, i) => ({
                        question_id: questionId,
                        option_text: o.option_text,
                        is_correct: Boolean(o.is_correct),
                        sort_order: i
                    }))
                });
            }
            return tx.quiz_questions.findUnique({ where: { id: questionId }, include: { quiz_options: { orderBy: { sort_order: "asc" } } } });
        });

        res.json({ status: "success", question: serializeQuestion(question) });
    } catch (error) {
        console.error("Update question error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating question" });
    }
};

// DELETE /api/questions/:id
const deleteQuestion = async (req, res) => {
    try {
        const questionId = parseId(req.params.id);
        if (questionId === null) return res.status(400).json({ status: "error", message: "Invalid question id" });

        const courseId = await courseIdOfQuestion(questionId);
        if (courseId === null) return res.status(404).json({ status: "error", message: "Question not found" });
        if (!(await canManageCourse(req, courseId))) return forbidden(res);

        await prisma.quiz_questions.delete({ where: { id: questionId } });
        res.json({ status: "success", message: "Question deleted" });
    } catch (error) {
        console.error("Delete question error:", error);
        res.status(500).json({ status: "error", message: "Server error while deleting question" });
    }
};

const canViewCourse = async (req, course) => {
    if (ADMIN_ROLES.includes(req.user.role)) return true;
    if (course.instructor_id && course.instructor_id.toString() === req.user.id) return true;
    const enrollment = await prisma.enrollments.findUnique({
        where: { user_id_course_id: { user_id: BigInt(req.user.id), course_id: course.id } }
    });
    return Boolean(enrollment && ["active", "completed"].includes(enrollment.status));
};

// POST /api/quizzes/:id/attempts — grades immediately against the answer key.
// body: { answers: [{ question_id, selected_option_id }] }
const submitAttempt = async (req, res) => {
    try {
        const quizId = parseId(req.params.id);
        if (quizId === null) return res.status(400).json({ status: "error", message: "Invalid quiz id" });

        const quiz = await prisma.quizzes.findUnique({
            where: { id: quizId },
            include: {
                topics: { select: { course_units: { select: { courses: true } } } },
                quiz_questions: { include: { quiz_options: true } }
            }
        });
        const course = quiz?.topics?.course_units?.courses;
        if (!course) return res.status(404).json({ status: "error", message: "Quiz not found" });
        if (!(await canViewCourse(req, course))) {
            return res.status(403).json({ status: "error", message: "Enroll in this course to take this quiz" });
        }

        const userId = BigInt(req.user.id);

        const previousAttempts = await prisma.quiz_attempts.count({ where: { quiz_id: quizId, user_id: userId } });
        if (quiz.max_attempts && previousAttempts >= quiz.max_attempts) {
            return res.status(400).json({ status: "error", message: `You've used all ${quiz.max_attempts} attempt(s) for this quiz` });
        }

        const { answers } = req.body;
        if (!Array.isArray(answers)) {
            return res.status(400).json({ status: "error", message: "answers must be an array" });
        }
        const answerByQuestion = new Map(answers.map((a) => [String(a.question_id), a.selected_option_id]));

        let totalPoints = 0;
        let earnedPoints = 0;
        const gradedAnswers = [];

        for (const question of quiz.quiz_questions) {
            const points = Number(question.points);
            totalPoints += points;

            const selectedOptionId = answerByQuestion.get(question.id.toString());
            const selectedOption = question.quiz_options.find((o) => o.id.toString() === String(selectedOptionId));
            const correctOption = question.quiz_options.find((o) => o.is_correct);
            const isCorrect = Boolean(selectedOption && correctOption && selectedOption.id === correctOption.id);
            const pointsAwarded = isCorrect ? points : 0;
            earnedPoints += pointsAwarded;

            gradedAnswers.push({
                question_id: question.id,
                selected_option_id: selectedOption ? selectedOption.id : null,
                is_correct: isCorrect,
                points_awarded: pointsAwarded
            });
        }

        const score = totalPoints > 0 ? Number(((earnedPoints / totalPoints) * 100).toFixed(2)) : 0;
        const passed = score >= Number(quiz.passing_score);

        const attempt = await prisma.quiz_attempts.create({
            data: {
                quiz_id: quizId,
                user_id: userId,
                attempt_number: previousAttempts + 1,
                score,
                passed,
                completed_at: new Date(),
                quiz_answers: { create: gradedAnswers }
            },
            include: { quiz_answers: true }
        });

        res.status(201).json({ status: "success", attempt: serializeAttempt(attempt) });
    } catch (error) {
        console.error("Submit quiz attempt error:", error);
        res.status(500).json({ status: "error", message: "Server error while submitting quiz attempt" });
    }
};

// GET /api/quizzes/:id/attempts — the caller's own attempt history.
const listMyAttempts = async (req, res) => {
    try {
        const quizId = parseId(req.params.id);
        if (quizId === null) return res.status(400).json({ status: "error", message: "Invalid quiz id" });

        const attempts = await prisma.quiz_attempts.findMany({
            where: { quiz_id: quizId, user_id: BigInt(req.user.id) },
            orderBy: { attempt_number: "desc" }
        });

        res.json({ status: "success", attempts: attempts.map(serializeAttempt) });
    } catch (error) {
        console.error("List my quiz attempts error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing attempts" });
    }
};

module.exports = {
    createQuiz,
    updateQuiz,
    deleteQuiz,
    createQuestion,
    updateQuestion,
    deleteQuestion,
    submitAttempt,
    listMyAttempts
};
