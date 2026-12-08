// Class-scoped settings: one shared exam can carry independent configurations per assigned class.
const db = require("../config/db");
const { calculateExamGrade } = require("../utils/examGradeCalculator");

const resolveClassId = async (connection, examId, requestedClassId) => {
    const [rows] = await connection.query(
        "SELECT class_id FROM exam_classes WHERE exam_id = ? ORDER BY class_id",
        [examId]
    );
    if (!rows.length) throw new Error("Exam has no assigned classes.");
    const classId = requestedClassId ? Number(requestedClassId) : Number(rows[0].class_id);
    if (!rows.some(row => Number(row.class_id) === classId)) {
        throw new Error("Selected class is not assigned to this examination.");
    }
    return classId;
};

const getExamSettings = async (examId, subjectId, requestedClassId) => {
    const connection = await db.getConnection();
    try {
        const classId = await resolveClassId(connection, examId, requestedClassId);
        const [subjectRows] = await connection.query(
            "SELECT * FROM exam_subject_settings WHERE exam_id = ? AND class_id = ? AND subject_id = ?",
            [examId, classId, subjectId]
        );
        const [componentRows] = await connection.query(
            "SELECT * FROM exam_mark_components WHERE exam_id = ? AND class_id = ? AND subject_id = ? ORDER BY sort_order, component_id",
            [examId, classId, subjectId]
        );
        const [gradeRows] = await connection.query(
            "SELECT * FROM exam_grade_scales WHERE exam_id = ? AND class_id = ? ORDER BY min_percentage DESC",
            [examId, classId]
        );
        return { class_id: classId, subject: subjectRows[0] || null, components: componentRows, grade_scales: gradeRows };
    } finally {
        connection.release();
    }
};

const saveExamSettings = async (examId, settings) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const classId = await resolveClassId(connection, examId, settings.class_id);
        const [validRows] = await connection.query(
            `SELECT sub.class_id AS subject_class_id
             FROM subjects sub WHERE sub.subject_id = ?`,
            [settings.subject_id]
        );
        if (!validRows.length) throw new Error("Subject not found.");
        if (validRows[0].subject_class_id !== null &&
            Number(validRows[0].subject_class_id) !== classId) {
            throw new Error("Selected subject does not belong to the selected class.");
        }
        await connection.query(
            `INSERT INTO exam_subject_settings (exam_id, class_id, subject_id, max_marks, pass_marks)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE max_marks = VALUES(max_marks), pass_marks = VALUES(pass_marks)`,
            [examId, classId, settings.subject_id, settings.max_marks, settings.pass_marks]
        );
        for (const [index, component] of settings.components.entries()) {
            await connection.query(
                `INSERT INTO exam_mark_components
                 (exam_id, class_id, subject_id, component_name, max_marks, sort_order)
                 VALUES (?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE max_marks = VALUES(max_marks), sort_order = VALUES(sort_order)`,
                [examId, classId, settings.subject_id, component.component_name.trim(), component.max_marks, component.sort_order ?? index]
            );
        }
        const [existingComponents] = await connection.query(
            "SELECT component_id, component_name FROM exam_mark_components WHERE exam_id = ? AND class_id = ? AND subject_id = ?",
            [examId, classId, settings.subject_id]
        );
        const submittedNames = new Set(settings.components.map(item => item.component_name.trim().toLowerCase()));
        for (const existing of existingComponents) {
            if (!submittedNames.has(existing.component_name.toLowerCase())) {
                const [usedRows] = await connection.query(
                    "SELECT COUNT(*) AS used_count FROM result_component_marks WHERE component_id = ?",
                    [existing.component_id]
                );
                if (Number(usedRows[0].used_count) > 0) {
                    throw new Error(`Cannot remove ${existing.component_name}: marks have already been recorded. Keep the component to preserve existing results.`);
                }
                await connection.query("DELETE FROM exam_mark_components WHERE component_id = ?", [existing.component_id]);
            }
        }
        for (const [index, grade] of (settings.grade_scales || []).entries()) {
            await connection.query(
                `INSERT INTO exam_grade_scales
                 (exam_id, class_id, grade_label, min_percentage, max_percentage, grade_point, remarks, sort_order)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE min_percentage = VALUES(min_percentage),
                 max_percentage = VALUES(max_percentage), grade_point = VALUES(grade_point),
                 remarks = VALUES(remarks), sort_order = VALUES(sort_order)`,
                [examId, classId, grade.grade_label.trim(), grade.min_percentage, grade.max_percentage,
                    grade.grade_point, grade.remarks || null, grade.sort_order ?? index]
            );
        }
        const submittedGrades = new Set((settings.grade_scales || []).map(item => item.grade_label.trim()));
        const [existingGrades] = await connection.query(
            "SELECT grade_label FROM exam_grade_scales WHERE exam_id = ? AND class_id = ?",
            [examId, classId]
        );
        for (const existing of existingGrades) {
            if (!submittedGrades.has(existing.grade_label)) {
                await connection.query(
                    "DELETE FROM exam_grade_scales WHERE exam_id = ? AND class_id = ? AND grade_label = ?",
                    [examId, classId, existing.grade_label]
                );
            }
        }
        await connection.commit();
        return getExamSettings(examId, settings.subject_id, classId);
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

const saveMarksBatch = async ({ examId, classId: requestedClassId, subjectId, sectionId, entries }) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const classId = await resolveClassId(connection, examId, requestedClassId);
        const [subjectRows] = await connection.query(
            "SELECT class_id FROM subjects WHERE subject_id = ?",
            [subjectId]
        );
        if (!subjectRows.length) throw new Error("Subject not found.");
        if (subjectRows[0].class_id !== null && Number(subjectRows[0].class_id) !== classId) {
            throw new Error("Selected subject does not belong to the selected class.");
        }
        const [settingsRows] = await connection.query(
            "SELECT max_marks, pass_marks FROM exam_subject_settings WHERE exam_id = ? AND class_id = ? AND subject_id = ?",
            [examId, classId, subjectId]
        );
        if (!settingsRows.length) throw new Error("Configure maximum and pass marks before entering marks.");
        const setting = settingsRows[0];
        const [components] = await connection.query(
            "SELECT component_id, component_name, max_marks FROM exam_mark_components WHERE exam_id = ? AND class_id = ? AND subject_id = ? ORDER BY sort_order, component_id",
            [examId, classId, subjectId]
        );
        if (!components.length) throw new Error("Configure at least one mark component before entering marks.");
        const [grades] = await connection.query(
            "SELECT grade_label, min_percentage, max_percentage, grade_point FROM exam_grade_scales WHERE exam_id = ? AND class_id = ? ORDER BY min_percentage DESC",
            [examId, classId]
        );
        const componentMap = new Map(components.map(item => [Number(item.component_id), item]));
        for (const entry of entries) {
            if (!Number.isInteger(Number(entry.student_id)) || Number(entry.student_id) <= 0) throw new Error("Invalid student ID in marks payload.");
            if (!Array.isArray(entry.components) || entry.components.length !== components.length) throw new Error("Enter marks for every configured component. Blank marks are not allowed.");
            let total = 0;
            const seen = new Set();
            for (const mark of entry.components) {
                const componentId = Number(mark.component_id);
                const component = componentMap.get(componentId);
                if (!component || seen.has(componentId)) throw new Error("Invalid or duplicate mark component.");
                if (mark.marks === "" || mark.marks === null || mark.marks === undefined || !Number.isFinite(Number(mark.marks)) || Number(mark.marks) < 0) throw new Error("Every component mark must be a valid non-negative number.");
                if (Number(mark.marks) > Number(component.max_marks)) throw new Error(`${component.component_name} marks exceed its maximum of ${component.max_marks}.`);
                seen.add(componentId);
                total += Number(mark.marks);
            }
            if (total > Number(setting.max_marks)) throw new Error("Total marks exceed the configured subject maximum.");
            const [studentRows] = await connection.query(
                `SELECT st.student_id FROM students st
                 JOIN sections sec ON sec.section_id = st.section_id
                 WHERE st.student_id = ? AND st.class_id = ? AND st.section_id = ? AND sec.class_id = ?`,
                [entry.student_id, classId, sectionId, classId]
            );
            if (!studentRows.length) throw new Error(`Student ${entry.student_id} does not belong to the selected exam class and section.`);
            const calculated = calculateExamGrade(total, setting.max_marks, setting.pass_marks, grades);
            await connection.query(
                `INSERT INTO results (exam_id, class_id, student_id, subject_id, marks, grade, grade_point, remarks)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE marks = VALUES(marks), grade = VALUES(grade),
                 grade_point = VALUES(grade_point), remarks = VALUES(remarks)`,
                [examId, classId, entry.student_id, subjectId, total, calculated.grade, calculated.gradePoint,
                    total < Number(setting.pass_marks) ? "Fail" : "Pass"]
            );
            const [resultRows] = await connection.query(
                "SELECT result_id FROM results WHERE exam_id = ? AND class_id = ? AND student_id = ? AND subject_id = ?",
                [examId, classId, entry.student_id, subjectId]
            );
            for (const mark of entry.components) {
                await connection.query(
                    `INSERT INTO result_component_marks (result_id, component_id, marks)
                     VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE marks = VALUES(marks)`,
                    [resultRows[0].result_id, Number(mark.component_id), Number(mark.marks)]
                );
            }
        }
        await connection.commit();
        return { class_id: classId, saved: entries.length };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

module.exports = { getExamSettings, saveExamSettings, saveMarksBatch };
