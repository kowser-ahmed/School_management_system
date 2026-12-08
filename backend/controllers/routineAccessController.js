const db = require("../config/db");

const selectSql = `
    SELECT DISTINCT r.routine_id, r.class_id, c.class_name, r.section_id,
           r.subject_id, s.subject_name, r.teacher_id,
           t.full_name AS teacher_name, r.day_of_week,
           r.start_time, r.end_time, r.room
    FROM routines r
    LEFT JOIN classes c ON c.class_id = r.class_id
    LEFT JOIN subjects s ON s.subject_id = r.subject_id
    LEFT JOIN teachers t ON t.teacher_id = r.teacher_id
`;

function scopeForRole(role, userId) {
    if (role === "admin") return { join: "", where: "", params: [] };
    if (role === "student") return {
        join: " INNER JOIN students st ON st.class_id = r.class_id AND (st.section_id = r.section_id OR r.section_id IS NULL)",
        where: " AND st.user_id = ? AND st.status = 'active'",
        params: [userId]
    };
    if (role === "parent") return {
        join: " INNER JOIN students st ON st.class_id = r.class_id AND (st.section_id = r.section_id OR r.section_id IS NULL) INNER JOIN parent_students ps ON ps.student_id = st.student_id",
        where: " AND ps.parent_user_id = ? AND st.status = 'active'",
        params: [userId]
    };
    if (role === "teacher") return {
        join: " INNER JOIN teachers own_t ON own_t.teacher_id = r.teacher_id INNER JOIN teacher_subjects ts ON ts.teacher_id = own_t.teacher_id AND ts.class_id = r.class_id AND ts.section_id = r.section_id AND ts.subject_id = r.subject_id",
        where: " AND own_t.user_id = ? AND own_t.status = 'active'",
        params: [userId]
    };
    return null;
}

const getVisibleRoutines = async (req, res) => {
    try {
        const role = String(req.user?.role || "").toLowerCase();
        const scope = scopeForRole(role, Number(req.user?.user_id));
        if (!scope) return res.status(403).json({ success: false, message: "You cannot view school routines." });
        const [rows] = await db.query(selectSql + scope.join + (scope.where ? " WHERE 1=1 " + scope.where : "") + " ORDER BY r.routine_id DESC", scope.params);
        return res.json({ success: true, message: "Routines retrieved successfully.", data: rows });
    } catch (error) {
        if (error.code === "ER_NO_SUCH_TABLE") return res.status(503).json({ success: false, message: "Parent-child access is not configured. Ask the administrator to link parent accounts." });
        console.error("Get visible routines error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve permitted routines." });
    }
};

const getVisibleRoutineById = async (req, res) => {
    try {
        if (!/^\\d+$/.test(String(req.params.id)) || Number(req.params.id) <= 0) {
            return res.status(400).json({ success: false, message: "Invalid routine ID." });
        }
        const role = String(req.user?.role || "").toLowerCase();
        const scope = scopeForRole(role, Number(req.user?.user_id));
        if (!scope) return res.status(403).json({ success: false, message: "You cannot view this routine." });
        const [rows] = await db.query(selectSql + scope.join + " WHERE r.routine_id = ?" + scope.where + " LIMIT 1", [Number(req.params.id), ...scope.params]);
        if (!rows.length) return res.status(404).json({ success: false, message: "Routine not found or not available to your account." });
        return res.json({ success: true, message: "Routine retrieved successfully.", data: rows[0] });
    } catch (error) {
        if (error.code === "ER_NO_SUCH_TABLE") return res.status(503).json({ success: false, message: "Parent-child access is not configured. Ask the administrator to link parent accounts." });
        console.error("Get visible routine error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve permitted routine." });
    }
};

module.exports = { getVisibleRoutines, getVisibleRoutineById };
