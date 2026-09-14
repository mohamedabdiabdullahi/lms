const express = require("express");
const { listCourses, getCourse, listMyCourses } = require("../controllers/courseController");
const { authenticateToken } = require("../middlewares/authMiddleware");

const router = express.Router();

// Public — no auth. Only ever returns status: "published" courses.
router.get("/", listCourses);

// Self-service — must come before "/:slug" or "mine" would be read as a slug.
router.get("/mine", authenticateToken, listMyCourses);

router.get("/:slug", getCourse);

module.exports = router;
