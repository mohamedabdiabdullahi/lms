const express = require("express");
const { authenticateToken } = require("../middlewares/authMiddleware");
const upload = require("../middlewares/upload");
const { handleUpload } = require("../controllers/uploadController");

const router = express.Router();

router.post("/", authenticateToken, (req, res, next) => {
    upload.single("file")(req, res, (err) => {
        if (err) {
            const message = err.code === "LIMIT_FILE_SIZE" ? "File is too large (25MB max)" : err.message;
            return res.status(400).json({ status: "error", message });
        }
        next();
    });
}, handleUpload);

module.exports = router;
