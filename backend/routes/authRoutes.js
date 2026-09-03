const express = require("express");
const { register, login, me, logout } = require("../controllers/authController");
const { authenticateToken } = require("../middlewares/authMiddleware");

const router = express.Router();

router.get("/test", (req, res) => {
    res.json({ message: "Auth route is working" });
});

router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", authenticateToken, me);

module.exports = router;
