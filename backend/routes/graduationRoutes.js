const express = require("express");
const { authenticateToken } = require("../middlewares/authMiddleware");
const { getMyProgramGraduation, listMyCertificates } = require("../controllers/graduationController");

const router = express.Router();

router.use(authenticateToken);

router.get("/programs/:slug/graduation", getMyProgramGraduation);
router.get("/certificates/me", listMyCertificates);

module.exports = router;
