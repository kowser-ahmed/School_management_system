const express = require("express");
const router = express.Router();

const {
    createStudent,
    updateStudent,
    deleteStudent
} = require("../controllers/studentController");
const {
    getVisibleStudents,
    getVisibleStudentById
} = require("../controllers/studentAccessController");

const {
    authenticateToken,
    authorizePermission
} = require("../middleware/authMiddleware");

// Reads are filtered in the controller by the authenticated user's relationship.
router.get("/", authenticateToken, getVisibleStudents);
router.get("/:id", authenticateToken, getVisibleStudentById);

// Student records can only be administered by users with explicit permissions.
router.post("/", authenticateToken, authorizePermission("students:create"), createStudent);
router.put("/:id", authenticateToken, authorizePermission("students:update"), updateStudent);
router.delete("/:id", authenticateToken, authorizePermission("students:delete"), deleteStudent);

module.exports = router;
