// POST /api/uploads (multipart/form-data, field name "file") — any
// authenticated user, since both instructors (lesson files) and students
// (assignment submissions) need to attach files.
const handleUpload = (req, res) => {
    if (!req.file) {
        return res.status(400).json({ status: "error", message: "No file was uploaded" });
    }

    res.status(201).json({
        status: "success",
        url: `/uploads/${req.file.filename}`,
        original_name: req.file.originalname,
        size: req.file.size,
        mime_type: req.file.mimetype
    });
};

module.exports = { handleUpload };
