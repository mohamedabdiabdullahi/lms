const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

// Files land in backend/uploads/ under a random name — never the original
// filename, so a crafted name can't traverse paths or collide with another
// upload. The extension is kept (lowercased, alnum only) so browsers and
// video/PDF viewers still recognize the file type from its URL.
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, "..", "uploads")),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, "");
        cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`);
    }
});

// Allowlist rather than blocklist — anything not recognized as course
// content (images, video, audio, PDFs, common office docs) is rejected,
// so this can't become a generic file drop / executable host.
const ALLOWED_MIME_TYPES = new Set([
    "image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml",
    "video/mp4", "video/webm", "video/quicktime",
    "audio/mpeg", "audio/wav", "audio/ogg",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "text/plain"
]);

const fileFilter = (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
        return cb(new Error("That file type isn't supported"));
    }
    cb(null, true);
};

const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 25 * 1024 * 1024 } // 25MB
});

module.exports = upload;
