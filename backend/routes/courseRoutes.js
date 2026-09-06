const express = require("express");
const { listCourses, getCourse } = require("../controllers/courseController");

const router = express.Router();

// Public — no auth. Only ever returns status: "published" courses.
router.get("/", listCourses);
router.get("/:slug", getCourse);

module.exports = router;
