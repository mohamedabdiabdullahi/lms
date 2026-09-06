const express = require("express");
const { listPrograms, getProgram } = require("../controllers/programController");

const router = express.Router();

// Public — no auth. Only ever returns status: "published" programs.
router.get("/", listPrograms);
router.get("/:slug", getProgram);

module.exports = router;
