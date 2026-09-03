const jwt = require("jsonwebtoken");

// Verifies the Authorization: Bearer <token> header and attaches the decoded
// payload (user id + role) to req.user. Does not touch the database.
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.startsWith("Bearer ")
        ? authHeader.split(" ")[1]
        : null;

    if (!token) {
        return res.status(401).json({ message: "Access token is required" });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) {
            return res.status(403).json({ message: "Invalid or expired token" });
        }

        req.user = decoded;
        next();
    });
};

// Usage: router.get("/admin-only", authenticateToken, requireRole("ADMIN", "SUPER_ADMIN"), handler)
const requireRole = (...allowedRoles) => (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
        return res.status(403).json({ message: "You do not have permission to perform this action" });
    }
    next();
};

module.exports = { authenticateToken, requireRole };
