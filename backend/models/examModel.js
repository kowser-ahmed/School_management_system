const db = require("../config/db");

const getAllExams = async () => {
    const [rows] = await db.query(
        `SELECT e.*, GROUP_CONCAT(DISTINCT ec.class_id ORDER BY ec.class_id) AS class_ids,
                GROUP_CONCAT(DISTINCT c.class_name ORDER BY c.class_id SEPARATOR ', ') AS class_names,
                GROUP_CONCAT(CONCAT(ec.class_id, '~', ec.result_status, '~', COALESCE(DATE_FORMAT(ec.published_at, '%Y-%m-%d %H:%i:%s'), ''), '~', c.class_name) ORDER BY ec.class_id SEPARATOR '|') AS class_publication
         FROM exams e
         LEFT JOIN exam_classes ec ON ec.exam_id = e.exam_id
         LEFT JOIN classes c ON c.class_id = ec.class_id
         WHERE e.is_archived = 0 GROUP BY e.exam_id ORDER BY e.exam_id DESC`
    );
    return rows.map(row => ({ ...row, class_ids: row.class_ids ? row.class_ids.split(",").map(Number) : [], class_details: row.class_publication ? row.class_publication.split('|').map(value => { const [class_id, result_status, published_at, class_name] = value.split('~'); return { class_id: Number(class_id), result_status, published_at: published_at || null, class_name }; }) : [] }));
};

const getExamById = async examId => {
    const [rows] = await db.query(
        `SELECT e.*, GROUP_CONCAT(ec.class_id ORDER BY ec.class_id) AS class_ids
         FROM exams e LEFT JOIN exam_classes ec ON ec.exam_id = e.exam_id
         WHERE e.exam_id = ? AND e.is_archived = 0 GROUP BY e.exam_id`, [examId]
    );
    return rows[0] ? { ...rows[0], class_ids: rows[0].class_ids ? rows[0].class_ids.split(",").map(Number) : [] } : undefined;
};

const createExam = async examData => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const classIds = [...new Set((examData.class_ids || [examData.class_id]).map(Number))];
        if (!classIds.length || classIds.some(id => !Number.isInteger(id) || id <= 0)) throw new Error("Select at least one valid class.");
        const [valid] = await connection.query("SELECT class_id FROM classes WHERE class_id IN (?)", [classIds]);
        if (valid.length !== classIds.length) throw new Error("One or more selected classes do not exist.");
        const [result] = await connection.query(
            `INSERT INTO exams (exam_name, class_id, academic_year, start_date, end_date, status)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [examData.exam_name, classIds[0], examData.academic_year, examData.start_date, examData.end_date, examData.status]
        );
        for (const classId of classIds) {
            await connection.query("INSERT INTO exam_classes (exam_id, class_id) VALUES (?, ?)", [result.insertId, classId]);
        }
        await connection.commit();
        return result.insertId;
    } catch (error) { await connection.rollback(); throw error; }
    finally { connection.release(); }
};

const updateExam = async (examId, examData) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [current] = await connection.query("SELECT exam_id FROM exams WHERE exam_id = ? AND is_archived = 0", [examId]);
        if (!current.length) { await connection.rollback(); return 0; }
        await connection.query(
            `UPDATE exams SET exam_name = ?, academic_year = ?, start_date = ?, end_date = ?, status = ? WHERE exam_id = ?`,
            [examData.exam_name, examData.academic_year, examData.start_date, examData.end_date, examData.status, examId]
        );
        if (Array.isArray(examData.class_ids) && examData.class_ids.length) {
            const classIds = [...new Set(examData.class_ids.map(Number))];
            const [valid] = await connection.query("SELECT class_id FROM classes WHERE class_id IN (?)", [classIds]);
            if (valid.length !== classIds.length) throw new Error("One or more selected classes do not exist.");
            const [existing] = await connection.query("SELECT class_id FROM exam_classes WHERE exam_id = ?", [examId]);
            const next = new Set(classIds);
            for (const row of existing) {
                if (!next.has(Number(row.class_id))) {
                    const [usage] = await connection.query(
                        `SELECT
                          (SELECT COUNT(*) FROM results WHERE exam_id = ? AND class_id = ?) +
                          (SELECT COUNT(*) FROM exam_schedule WHERE exam_id = ? AND class_id = ?) +
                          (SELECT COUNT(*) FROM exam_subject_settings WHERE exam_id = ? AND class_id = ?) +
                          (SELECT COUNT(*) FROM exam_mark_components WHERE exam_id = ? AND class_id = ?) +
                          (SELECT COUNT(*) FROM exam_grade_scales WHERE exam_id = ? AND class_id = ?) AS used_count`,
                        [examId,row.class_id,examId,row.class_id,examId,row.class_id,examId,row.class_id,examId,row.class_id]
                    );
                    if (Number(usage[0].used_count)) throw new Error("Cannot remove a class that already has schedules, settings or results.");
                    await connection.query("DELETE FROM exam_classes WHERE exam_id = ? AND class_id = ?", [examId,row.class_id]);
                }
            }
            for (const classId of classIds) {
                await connection.query("INSERT IGNORE INTO exam_classes (exam_id, class_id) VALUES (?, ?)", [examId,classId]);
            }
            await connection.query("UPDATE exams SET class_id = ? WHERE exam_id = ?", [classIds[0], examId]);
        }
        await connection.commit();
        return 1;
    } catch (error) { await connection.rollback(); throw error; }
    finally { connection.release(); }
};

const deleteExam = async examId => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [usage] = await connection.query(
            `SELECT
              (SELECT COUNT(*) FROM results WHERE exam_id = ?) +
              (SELECT COUNT(*) FROM exam_schedule WHERE exam_id = ?) +
              (SELECT COUNT(*) FROM exam_subject_settings WHERE exam_id = ?) +
              (SELECT COUNT(*) FROM exam_mark_components WHERE exam_id = ?) +
              (SELECT COUNT(*) FROM exam_grade_scales WHERE exam_id = ?) AS used_count`,
            [examId, examId, examId, examId, examId]
        );
        if (Number(usage[0].used_count) > 0) throw new Error("Cannot delete an examination that already has schedules, settings or results.");
        await connection.query("DELETE FROM exam_classes WHERE exam_id = ?", [examId]);
        const [result] = await connection.query("DELETE FROM exams WHERE exam_id = ?", [examId]);
        await connection.commit();
        return result.affectedRows;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

const setClassPublication = async (examId, classId, status) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [rows] = await connection.query(
            "SELECT exam_class_id FROM exam_classes WHERE exam_id = ? AND class_id = ?",
            [examId, classId]
        );
        if (!rows.length) { await connection.rollback(); return 0; }
        if (status === "published") {
            const [counts] = await connection.query(
                "SELECT COUNT(*) AS result_count FROM results WHERE exam_id = ? AND class_id = ?",
                [examId, classId]
            );
            if (!Number(counts[0].result_count)) throw new Error("Cannot publish results before marks have been entered for this class.");
        }
        await connection.query(
            "UPDATE exam_classes SET result_status = ?, published_at = ? WHERE exam_class_id = ?",
            [status, status === "published" ? new Date() : null, rows[0].exam_class_id]
        );
        await connection.commit();
        return 1;
    } catch (error) { await connection.rollback(); throw error; }
    finally { connection.release(); }
};

module.exports = {
    getAllExams, getExamById, createExam, updateExam, deleteExam,
    setClassPublication
};
