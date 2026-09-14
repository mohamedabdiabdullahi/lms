const prisma = require("../config/prisma");
const { serializeAnnouncement } = require("../utils/serialize");

// GET /api/admin/announcements?target_type=&status= — every announcement,
// regardless of who created it (admin oversight of what instructors post,
// same reasoning as adminCourseController.js seeing every course status).
const listAllAnnouncements = async (req, res) => {
    try {
        const { target_type, status } = req.query;
        const where = {};
        if (target_type) where.target_type = target_type;
        if (status) where.status = status;

        const announcements = await prisma.announcements.findMany({
            where,
            include: { users: { select: { first_name: true, last_name: true } } },
            orderBy: { created_at: "desc" }
        });

        res.json({ status: "success", announcements: announcements.map(serializeAnnouncement) });
    } catch (error) {
        console.error("Admin list announcements error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing announcements" });
    }
};

module.exports = { listAllAnnouncements };
