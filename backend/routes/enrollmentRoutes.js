const express = require("express");
const { listMyEnrollments, enroll, withdraw } = require("../controllers/enrollmentController");
const { authenticateToken } = require("../middlewares/authMiddleware");

const router = express.Router();

// Self-service — any authenticated role, scoped to the caller's own
// enrollments only. Full admin control (any user, any status, cohort
// reassignment) lives under /api/admin/enrollments instead.
router.use(authenticateToken);

router.get("/me", listMyEnrollments);
router.post("/", enroll);
router.patch("/:id", withdraw);

module.exports = router;
