const prisma = require("../config/prisma");
const { parseId } = require("../utils/parseId");
const { serializeAnnouncement } = require("../utils/serialize");

// Admin can target anything; an instructor can only post to a course they
// themselves teach. Students never author announcements — they only ever
// see getFeed() below.
const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];
const ALLOWED_TARGET_TYPES = ["global", "program", "course", "cohort"];
const ALLOWED_STATUSES = ["draft", "published", "archived"];

const targetExists = async (target_type, target_id) => {
    if (target_type === "program") return Boolean(await prisma.programs.findUnique({ where: { id: target_id } }));
    if (target_type === "course") return Boolean(await prisma.courses.findUnique({ where: { id: target_id } }));
    if (target_type === "cohort") return Boolean(await prisma.cohorts.findUnique({ where: { id: target_id } }));
    return true;
};

// POST /api/announcements
const createAnnouncement = async (req, res) => {
    try {
        const { title, body, target_type, target_id, status, published_at, expires_at } = req.body;

        if (!title || !body) return res.status(400).json({ status: "error", message: "title and body are required" });
        if (!ALLOWED_TARGET_TYPES.includes(target_type)) {
            return res.status(400).json({ status: "error", message: `target_type must be one of: ${ALLOWED_TARGET_TYPES.join(", ")}` });
        }
        if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
        }

        let parsedTargetId = null;
        if (target_type !== "global") {
            if (!target_id) return res.status(400).json({ status: "error", message: "target_id is required for a non-global announcement" });
            parsedTargetId = parseId(target_id);
            if (parsedTargetId === null) return res.status(400).json({ status: "error", message: "Invalid target_id" });
            if (!(await targetExists(target_type, parsedTargetId))) {
                return res.status(400).json({ status: "error", message: `That ${target_type} does not exist` });
            }
        }

        if (!ADMIN_ROLES.includes(req.user.role)) {
            if (req.user.role !== "INSTRUCTOR" || target_type !== "course") {
                return res.status(403).json({ status: "error", message: "You can only post announcements to a course you teach" });
            }
            const course = await prisma.courses.findUnique({ where: { id: parsedTargetId }, select: { instructor_id: true } });
            if (!course?.instructor_id || course.instructor_id.toString() !== req.user.id) {
                return res.status(403).json({ status: "error", message: "You can only post announcements to a course you teach" });
            }
        }

        const finalStatus = status || "draft";
        const announcement = await prisma.announcements.create({
            data: {
                title,
                body,
                target_type,
                target_id: parsedTargetId,
                status: finalStatus,
                published_at: published_at ? new Date(published_at) : finalStatus === "published" ? new Date() : null,
                expires_at: expires_at ? new Date(expires_at) : null,
                created_by: BigInt(req.user.id)
            }
        });

        res.status(201).json({ status: "success", announcement: serializeAnnouncement(announcement) });
    } catch (error) {
        console.error("Create announcement error:", error);
        res.status(500).json({ status: "error", message: "Server error while creating announcement" });
    }
};

const canManageAnnouncement = (req, announcement) =>
    ADMIN_ROLES.includes(req.user.role) || announcement.created_by?.toString() === req.user.id;

// PATCH /api/announcements/:id
const updateAnnouncement = async (req, res) => {
    try {
        const id = parseId(req.params.id);
        if (id === null) return res.status(400).json({ status: "error", message: "Invalid announcement id" });

        const existing = await prisma.announcements.findUnique({ where: { id } });
        if (!existing) return res.status(404).json({ status: "error", message: "Announcement not found" });
        if (!canManageAnnouncement(req, existing)) {
            return res.status(403).json({ status: "error", message: "You can only manage announcements you created" });
        }

        const { title, body, status, published_at, expires_at } = req.body;
        const data = {};
        if (title !== undefined) data.title = title;
        if (body !== undefined) data.body = body;
        if (status !== undefined) {
            if (!ALLOWED_STATUSES.includes(status)) {
                return res.status(400).json({ status: "error", message: `status must be one of: ${ALLOWED_STATUSES.join(", ")}` });
            }
            data.status = status;
            if (status === "published" && !existing.published_at && published_at === undefined) {
                data.published_at = new Date();
            }
        }
        if (published_at !== undefined) data.published_at = published_at ? new Date(published_at) : null;
        if (expires_at !== undefined) data.expires_at = expires_at ? new Date(expires_at) : null;

        if (Object.keys(data).length === 0) return res.status(400).json({ status: "error", message: "No valid fields to update" });

        const announcement = await prisma.announcements.update({ where: { id }, data });
        res.json({ status: "success", announcement: serializeAnnouncement(announcement) });
    } catch (error) {
        console.error("Update announcement error:", error);
        res.status(500).json({ status: "error", message: "Server error while updating announcement" });
    }
};

// DELETE /api/announcements/:id
const deleteAnnouncement = async (req, res) => {
    try {
        const id = parseId(req.params.id);
        if (id === null) return res.status(400).json({ status: "error", message: "Invalid announcement id" });

        const existing = await prisma.announcements.findUnique({ where: { id } });
        if (!existing) return res.status(404).json({ status: "error", message: "Announcement not found" });
        if (!canManageAnnouncement(req, existing)) {
            return res.status(403).json({ status: "error", message: "You can only manage announcements you created" });
        }

        await prisma.announcements.delete({ where: { id } });
        res.json({ status: "success", message: "Announcement deleted" });
    } catch (error) {
        console.error("Delete announcement error:", error);
        res.status(500).json({ status: "error", message: "Server error while deleting announcement" });
    }
};

// GET /api/announcements/mine — announcements the caller authored
// (instructors use this to manage their own course announcements).
const listMyAnnouncements = async (req, res) => {
    try {
        const announcements = await prisma.announcements.findMany({
            where: { created_by: BigInt(req.user.id) },
            orderBy: { created_at: "desc" }
        });
        res.json({ status: "success", announcements: announcements.map(serializeAnnouncement) });
    } catch (error) {
        console.error("List my announcements error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing announcements" });
    }
};

// GET /api/announcements/feed — published, not-yet-expired announcements
// relevant to the caller: every "global" one, plus "program"/"course"/
// "cohort" ones scoped to what they're actually enrolled in or a member of.
const getFeed = async (req, res) => {
    try {
        const now = new Date();
        const userId = BigInt(req.user.id);

        const [announcements, enrollments, cohortMemberships] = await Promise.all([
            prisma.announcements.findMany({
                where: {
                    status: "published",
                    published_at: { lte: now },
                    OR: [{ expires_at: null }, { expires_at: { gt: now } }]
                },
                orderBy: { published_at: "desc" }
            }),
            prisma.enrollments.findMany({
                where: { user_id: userId, status: { in: ["active", "completed"] } },
                select: { course_id: true, courses: { select: { program_id: true } } }
            }),
            prisma.cohort_members.findMany({ where: { user_id: userId, status: "active" }, select: { cohort_id: true } })
        ]);

        const courseIds = new Set(enrollments.map((e) => e.course_id.toString()));
        const programIds = new Set(enrollments.map((e) => e.courses.program_id.toString()));
        const cohortIds = new Set(cohortMemberships.map((m) => m.cohort_id.toString()));

        const relevant = announcements.filter((a) => {
            if (a.target_type === "global") return true;
            if (!a.target_id) return false;
            const targetId = a.target_id.toString();
            if (a.target_type === "program") return programIds.has(targetId);
            if (a.target_type === "course") return courseIds.has(targetId);
            if (a.target_type === "cohort") return cohortIds.has(targetId);
            return false;
        });

        res.json({ status: "success", announcements: relevant.map(serializeAnnouncement) });
    } catch (error) {
        console.error("Get announcement feed error:", error);
        res.status(500).json({ status: "error", message: "Server error while fetching announcements" });
    }
};

module.exports = { createAnnouncement, updateAnnouncement, deleteAnnouncement, listMyAnnouncements, getFeed };
