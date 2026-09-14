const express = require("express");
const { authenticateToken } = require("../middlewares/authMiddleware");
const {
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    listMyAnnouncements,
    getFeed
} = require("../controllers/announcementController");

const router = express.Router();

router.use(authenticateToken);

router.post("/", createAnnouncement);
router.get("/mine", listMyAnnouncements);
router.get("/feed", getFeed);
router.patch("/:id", updateAnnouncement);
router.delete("/:id", deleteAnnouncement);

module.exports = router;
