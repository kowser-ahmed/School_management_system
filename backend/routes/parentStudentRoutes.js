const express = require("express");
const db = require("../config/db");
const { authenticateToken, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();
router.use(authenticateToken, authorizeRoles("admin"));

router.get("/", async (req, res) => {
    try {
        const [[parents], [students], [links]] = await Promise.all([
            db.query("SELECT user_id, full_name, email FROM users WHERE role = 'parent' AND status = 'active' ORDER BY full_name"),
            db.query("SELECT student_id, student_code, full_name, class_id, section_id, roll_number FROM students WHERE status = 'active' ORDER BY full_name"),
            db.query("SELECT ps.id, ps.parent_user_id, ps.student_id, u.full_name AS parent_name, s.full_name AS student_name, s.student_code FROM parent_students ps INNER JOIN users u ON u.user_id = ps.parent_user_id INNER JOIN students s ON s.student_id = ps.student_id ORDER BY u.full_name, s.full_name")
        ]);
        return res.json({ success: true, data: { parents, students, links } });
    } catch (error) {
        if (error.code === "ER_NO_SUCH_TABLE") {
            return res.status(503).json({ success: false, message: "Run the parent-student database migration before managing links." });
        }
        console.error("Parent-student list error:", error);
        return res.status(500).json({ success: false, message: "Unable to load parent-student links." });
    }
});

router.post("/", async (req, res) => {
    const parentUserId = Number(req.body?.parent_user_id);
    const studentId = Number(req.body?.student_id);
    if (!Number.isInteger(parentUserId) || parentUserId <= 0 || !Number.isInteger(studentId) || studentId <= 0) {
        return res.status(400).json({ success: false, message: "Select a valid parent and student." });
    }
    try {
        const [[parents], [students]] = await Promise.all([
            db.query("SELECT user_id FROM users WHERE user_id = ? AND role = 'parent' AND status = 'active' LIMIT 1", [parentUserId]),
            db.query("SELECT student_id FROM students WHERE student_id = ? AND status = 'active' LIMIT 1", [studentId])
        ]);
        if (!parents.length || !students.length) {
            return res.status(404).json({ success: false, message: "Active parent account or student profile not found." });
        }
        await db.query("INSERT INTO parent_students (parent_user_id, student_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE parent_user_id = VALUES(parent_user_id)", [parentUserId, studentId]);
        return res.status(201).json({ success: true, message: "Parent linked to student successfully." });
    } catch (error) {
        if (error.code === "ER_NO_SUCH_TABLE") {
            return res.status(503).json({ success: false, message: "Run the parent-student database migration first." });
        }
        console.error("Parent-student link error:", error);
        return res.status(500).json({ success: false, message: "Unable to create parent-student link." });
    }
});

router.delete("/:id", async (req, res) => {
    const linkId = Number(req.params.id);
    if (!Number.isInteger(linkId) || linkId <= 0) return res.status(400).json({ success: false, message: "Invalid link ID." });
    try {
        const [result] = await db.query("DELETE FROM parent_students WHERE id = ?", [linkId]);
        if (!result.affectedRows) return res.status(404).json({ success: false, message: "Parent-student link not found." });
        return res.json({ success: true, message: "Parent-student link removed." });
    } catch (error) {
        if (error.code === "ER_NO_SUCH_TABLE") return res.status(503).json({ success: false, message: "Run the parent-student database migration first." });
        console.error("Parent-student unlink error:", error);
        return res.status(500).json({ success: false, message: "Unable to remove parent-student link." });
    }
});

module.exports = router;
