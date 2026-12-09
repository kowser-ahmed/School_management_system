const db = require("../config/db");

const validId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;

const studentColumns = `
    s.student_id, s.student_code, s.full_name, s.gender, s.date_of_birth,
    s.blood_group, s.phone, s.email, s.address, s.admission_date,
    s.class_id, s.section_id, s.roll_number, s.guardian_name,
    s.guardian_phone, s.status
`;

// Teachers need classroom identity only, not private contact or guardian details.
const teacherStudentColumns = `
    s.student_id, s.student_code, s.full_name,
    s.class_id, s.section_id, s.roll_number, s.status
`;

const getVisibleStudents = async (req, res) => {
    try {
        const role = String(req.user?.role || "").toLowerCase();
        const userId = Number(req.user?.user_id);
        let sql;
        let params = [];

        if (role === "admin") {
            sql = `SELECT ${studentColumns} FROM students s ORDER BY s.student_id DESC`;
        } else if (role === "teacher") {
            sql = `SELECT DISTINCT ${teacherStudentColumns}
                   FROM students s
                   INNER JOIN teachers t ON t.user_id = ? AND t.status = 'active'
                   INNER JOIN teacher_subjects ts
                     ON ts.teacher_id = t.teacher_id
                    AND ts.class_id = s.class_id
                    AND ts.section_id = s.section_id
                   WHERE s.status = 'active'
                   ORDER BY s.student_id DESC`;
            params = [userId];
        } else if (role === "student") {
            sql = `SELECT ${studentColumns} FROM students s
                   WHERE s.user_id = ? AND s.status = 'active'`;
            params = [userId];
        } else if (role === "parent") {
            sql = `SELECT ${studentColumns} FROM parent_students ps
                   INNER JOIN students s ON s.student_id = ps.student_id
                   WHERE ps.parent_user_id = ? AND s.status = 'active'
                   ORDER BY s.student_id DESC`;
            params = [userId];
        } else {
            return res.status(403).json({ success: false, message: "You cannot view student records." });
        }

        const [rows] = await db.query(sql, params);
        return res.json({ success: true, data: rows });
    } catch (error) {
        if (error.code === "ER_NO_SUCH_TABLE") {
            return res.status(503).json({
                success: false,
                message: "Parent-child access is not configured. Ask the administrator to link parent accounts."
            });
        }
        console.error("Get visible students error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch permitted student records." });
    }
};

const getVisibleStudentById = async (req, res) => {
    try {
        const studentId = req.params.id;
        if (!validId(studentId)) {
            return res.status(400).json({ success: false, message: "Invalid student ID." });
        }

        const role = String(req.user?.role || "").toLowerCase();
        const userId = Number(req.user?.user_id);
        let sql = `SELECT ${studentColumns} FROM students s WHERE s.student_id = ?`;
        let params = [Number(studentId)];

        if (role === "student") {
            sql += " AND s.user_id = ? AND s.status = 'active'";
            params.push(userId);
        } else if (role === "parent") {
            sql = `SELECT ${studentColumns} FROM parent_students ps
                   INNER JOIN students s ON s.student_id = ps.student_id
                   WHERE s.student_id = ? AND ps.parent_user_id = ? AND s.status = 'active'`;
            params = [Number(studentId), userId];
        } else if (role === "teacher") {
            sql = `SELECT DISTINCT ${teacherStudentColumns}
                   FROM students s
                   INNER JOIN teachers t ON t.user_id = ? AND t.status = 'active'
                   INNER JOIN teacher_subjects ts
                     ON ts.teacher_id = t.teacher_id
                    AND ts.class_id = s.class_id
                    AND ts.section_id = s.section_id
                   WHERE s.student_id = ? AND s.status = 'active'`;
            params = [userId, Number(studentId)];
        } else if (role !== "admin") {
            return res.status(403).json({ success: false, message: "You cannot view this student record." });
        }

        const [rows] = await db.query(sql, params);
        if (!rows.length) {
            return res.status(404).json({ success: false, message: "Student not found or you are not authorized to view this record." });
        }
        return res.json({ success: true, data: rows[0] });
    } catch (error) {
        if (error.code === "ER_NO_SUCH_TABLE") {
            return res.status(503).json({
                success: false,
                message: "Parent-child access is not configured. Ask the administrator to link parent accounts."
            });
        }
        console.error("Get visible student error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch permitted student record." });
    }
};

module.exports = { getVisibleStudents, getVisibleStudentById };
