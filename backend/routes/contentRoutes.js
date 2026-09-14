const express = require("express");
const { authenticateToken } = require("../middlewares/authMiddleware");
const content = require("../controllers/contentController");
const learning = require("../controllers/learningController");
const quiz = require("../controllers/quizController");

const router = express.Router();

// Every route here requires a logged-in user; fine-grained checks (admin,
// owning instructor, or enrolled participant) happen inside each handler
// since who's allowed depends on which course a resource belongs to.
router.use(authenticateToken);

// Authoring — admin or the course's own instructor.
router.get("/courses/:courseId/units", content.listCourseContent);
router.post("/courses/:courseId/units", content.createUnit);
router.patch("/units/:id", content.updateUnit);
router.delete("/units/:id", content.deleteUnit);

router.post("/units/:id/topics", content.createTopic);
router.patch("/topics/:id", content.updateTopic);
router.delete("/topics/:id", content.deleteTopic);

router.post("/topics/:id/contents", content.createContent);
router.patch("/contents/:id", content.updateContent);
router.delete("/contents/:id", content.deleteContent);

router.post("/topics/:id/assignments", content.createAssignment);
router.patch("/assignments/:id", content.updateAssignment);
router.delete("/assignments/:id", content.deleteAssignment);

router.get("/assignments/:id/submissions", content.listSubmissions);
router.patch("/submissions/:id", content.gradeSubmission);

router.post("/topics/:id/quizzes", quiz.createQuiz);
router.patch("/quizzes/:id", quiz.updateQuiz);
router.delete("/quizzes/:id", quiz.deleteQuiz);
router.post("/quizzes/:id/questions", quiz.createQuestion);
router.patch("/questions/:id", quiz.updateQuestion);
router.delete("/questions/:id", quiz.deleteQuestion);

// Learner-facing — enrolled participant (or admin/owning instructor previewing).
router.get("/courses/:slug/learn", learning.getCourseForLearning);
router.post("/topics/:id/progress", learning.updateProgress);
router.post("/assignments/:id/submissions", learning.submitAssignment);
router.post("/quizzes/:id/attempts", quiz.submitAttempt);
router.get("/quizzes/:id/attempts", quiz.listMyAttempts);

module.exports = router;
