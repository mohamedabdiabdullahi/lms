const express = require("express");
const { listUsers, getUser, createUser, updateUser, listRoles } = require("../controllers/adminController");
const {
    listPrograms: listProgramsAdmin,
    getProgram: getProgramAdmin,
    createProgram,
    updateProgram
} = require("../controllers/adminProgramController");
const {
    listCourses: listCoursesAdmin,
    getCourse: getCourseAdmin,
    createCourse,
    updateCourse
} = require("../controllers/adminCourseController");
const {
    listCohorts,
    getCohort,
    createCohort,
    updateCohort,
    addCourseToCohort,
    updateCohortCourse,
    addMemberToCohort,
    updateCohortMember
} = require("../controllers/adminCohortController");
const {
    listEnrollments,
    getEnrollment,
    createEnrollment,
    updateEnrollment
} = require("../controllers/adminEnrollmentController");
const { listProgramGraduation, approveGraduation } = require("../controllers/adminGraduationController");
const { listAllAnnouncements } = require("../controllers/adminAnnouncementController");
const { authenticateToken, requireRole } = require("../middlewares/authMiddleware");

const router = express.Router();

// Every route below requires a valid token AND an ADMIN or SUPER_ADMIN role.
router.use(authenticateToken, requireRole("ADMIN", "SUPER_ADMIN"));

router.get("/roles", listRoles);

router.get("/users", listUsers);
router.post("/users", createUser);
router.get("/users/:id", getUser);
router.patch("/users/:id", updateUser);

// Programs — admin-side sees every status (draft/published/archived);
// the public /api/programs only ever shows "published".
router.get("/programs", listProgramsAdmin);
router.post("/programs", createProgram);
router.get("/programs/:id", getProgramAdmin);
router.patch("/programs/:id", updateProgram);

// Courses — same draft/published/archived visibility as programs above.
router.get("/courses", listCoursesAdmin);
router.post("/courses", createCourse);
router.get("/courses/:id", getCourseAdmin);
router.patch("/courses/:id", updateCourse);

// Cohorts — plus attaching courses to a cohort and enrolling members into it.
router.get("/cohorts", listCohorts);
router.post("/cohorts", createCohort);
router.get("/cohorts/:id", getCohort);
router.patch("/cohorts/:id", updateCohort);
router.post("/cohorts/:id/courses", addCourseToCohort);
router.patch("/cohorts/:id/courses/:courseId", updateCohortCourse);
router.post("/cohorts/:id/members", addMemberToCohort);
router.patch("/cohorts/:id/members/:userId", updateCohortMember);

// Enrollments — admin can enroll/reassign/complete any user in any course.
// Self-service enrollment (a user managing their own) is /api/enrollments.
router.get("/enrollments", listEnrollments);
router.post("/enrollments", createEnrollment);
router.get("/enrollments/:id", getEnrollment);
router.patch("/enrollments/:id", updateEnrollment);

// Graduation — see utils/graduation.js for how completion is computed.
router.get("/programs/:id/graduation", listProgramGraduation);
router.post("/graduation/:userId/:programId/approve", approveGraduation);

router.get("/announcements", listAllAnnouncements);

module.exports = router;
