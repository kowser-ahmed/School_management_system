const jwt = require("jsonwebtoken");
const db = require("../config/db");
const permissions = require("../config/permissions");

// Verify the JWT and re-check account status/role on every protected request.
const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    const parts = authHeader ? authHeader.split(" ") : [];
    const token = parts.length === 2 && /^Bearer$/i.test(parts[0]) ? parts[1] : null;

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Access denied. Please login first."
        });
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token."
        });
    }

    try {
        const [users] = await db.query(
            "SELECT user_id, role, status FROM users WHERE user_id = ? LIMIT 1",
            [decoded.user_id]
        );
        const user = users[0];

        if (!user || user.status !== "active" || user.role !== decoded.role) {
            return res.status(403).json({
                success: false,
                message: "Account inactive or permissions changed. Please login again."
            });
        }

        req.user = {
            ...decoded,
            user_id: user.user_id,
            role: user.role
        };
        return next();
    } catch (error) {
        console.error("Authentication account check failed:", error.message);
        return res.status(503).json({
            success: false,
            message: "Unable to verify account status. Please try again."
        });
    }
};

const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to access this resource."
            });
        }
        return next();
    };
};

const authorizePermission = (requiredPermission) => {
    return (req, res, next) => {
        if (!req.user || !req.user.role) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        const userPermissions = permissions[req.user.role] || [];
        if (!userPermissions.includes("*") && !userPermissions.includes(requiredPermission)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to perform this action."
            });
        }
        return next();
    };
};

module.exports = {
    authenticateToken,
    authorizeRoles,
    authorizePermission
};
