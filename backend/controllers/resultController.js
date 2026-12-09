const Result = require("../models/resultModel");
const db = require("../config/db");


async function canManageStudentSubject(req, examId, studentId, subjectId) {
    const role = String(req.user?.role || "").toLowerCase();

    // Every role must first pass the same exam/class/subject consistency check.
    const [eligible] = await db.query(
        `SELECT s.class_id, s.section_id
           FROM students s
           INNER JOIN exam_classes ec
                   ON ec.exam_id = ? AND ec.class_id = s.class_id
           INNER JOIN subjects sub
                   ON sub.subject_id = ?
                  AND (sub.class_id IS NULL OR sub.class_id = s.class_id)
          WHERE s.student_id = ? AND s.status = 'active'
          LIMIT 1`,
        [Number(examId), Number(subjectId), Number(studentId)]
    );

    if (!eligible.length) return false;
    if (role === "admin") return true;
    if (role !== "teacher") return false;

    const [assignments] = await db.query(
        `SELECT 1
           FROM teachers t
           INNER JOIN teacher_subjects ts
                   ON ts.teacher_id = t.teacher_id
                  AND ts.class_id = ?
                  AND ts.section_id = ?
                  AND ts.subject_id = ?
          WHERE t.user_id = ? AND t.status = 'active'
          LIMIT 1`,
        [
            Number(eligible[0].class_id),
            Number(eligible[0].section_id),
            Number(subjectId),
            Number(req.user.user_id)
        ]
    );

    return assignments.length > 0;
}

async function canViewStudentResults(req, studentId) {
    const role = String(req.user?.role || "").toLowerCase();
    const userId = Number(req.user?.user_id);
    if (role === "admin") return true;
    const [students] = await db.query("SELECT student_id, user_id, class_id, section_id, status FROM students WHERE student_id = ? LIMIT 1", [studentId]);
    const student = students[0];
    if (!student || student.status !== "active") return false;
    if (role === "student") return Number(student.user_id) === userId;
    if (role === "parent") {
        const [links] = await db.query("SELECT 1 FROM parent_students WHERE parent_user_id = ? AND student_id = ? LIMIT 1", [userId, studentId]);
        return links.length > 0;
    }
    if (role === "teacher") {
        const [assignments] = await db.query("SELECT 1 FROM teachers t INNER JOIN teacher_subjects ts ON ts.teacher_id = t.teacher_id WHERE t.user_id = ? AND t.status = 'active' AND ts.class_id = ? AND ts.section_id = ? LIMIT 1", [userId, student.class_id, student.section_id]);
        return assignments.length > 0;
    }
    return false;
}


// Get all results
const getAllResults = async (req, res) => {
    try {
        const results = await Result.getAllResults();

        res.status(200).json({
            success: true,
            message: "Results retrieved successfully.",
            data: results
        });
    } catch (error) {
        console.error("Get all results error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve results."
        });
    }
};

// Get result by ID
const getResultById = async (req, res) => {
    try {
        const resultId = Number(req.params.id);

        if (!Number.isInteger(resultId) || resultId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid result ID."
            });
        }

        const result = await Result.getResultById(resultId);

        if (!result) {
            return res.status(404).json({
                success: false,
                message: "Result not found."
            });
        }

        res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        console.error("Get result error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve result."
        });
    }
};

// Get results by student ID

const getResultsByStudentId = async (req, res) => {
    try {
        const studentId = Number(req.params.studentId);

        if (!Number.isInteger(studentId) || studentId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID."
            });
        }

        if (!(await canViewStudentResults(req, studentId))) {
            return res.status(403).json({ success: false, message: "You are not authorized to view this student's results." });
        }

        const results = await Result.getResultsByStudentId(studentId);

        let publishedResults = results.filter(
            result => result.result_status === 'published'
        );

        if (String(req.user?.role || '').toLowerCase() === 'teacher') {
            const [assignments] = await db.query(
                "SELECT ts.subject_id FROM teachers t INNER JOIN teacher_subjects ts ON ts.teacher_id = t.teacher_id INNER JOIN students s ON s.class_id = ts.class_id AND s.section_id = ts.section_id WHERE t.user_id = ? AND t.status = 'active' AND s.student_id = ?",
                [Number(req.user.user_id), studentId]
            );
            const allowedSubjects = new Set(assignments.map(row => Number(row.subject_id)));
            publishedResults = publishedResults.filter(
                result => allowedSubjects.has(Number(result.subject_id))
            );
        }

        return res.status(200).json({
            success: true,
            data: publishedResults
        });
    } catch (error) {
        console.error("Get student results error:", error);
        if (error.code === "ER_NO_SUCH_TABLE") {
            return res.status(503).json({
                success: false,
                message: "Parent-child access is not configured. Ask the administrator to link parent accounts."
            });
        }
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve student results."
        });
    }
};


// Get results by exam ID
const getResultsByExamId = async (req, res) => {
    try {
        const examId = Number(req.params.examId);

        if (!Number.isInteger(examId) || examId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid exam ID."
            });
        }

        const classId = req.query.class_id ? Number(req.query.class_id) : null;
        if (classId !== null && (!Number.isInteger(classId) || classId <= 0)) {
            return res.status(400).json({ success: false, message: "Invalid class ID." });
        }
        const results = await Result.getResultsByExamId(examId, classId);

        res.status(200).json({
            success: true,
            data: results
        });
    } catch (error) {
        console.error("Get exam results error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve exam results."
        });
    }
};

// Create result
const createResult = async (req, res) => {
    try {
        const {
            exam_id,
            student_id,
            subject_id,
            marks,
            grade,
            grade_point,
            remarks
        } = req.body;

        if (
            !Number.isInteger(Number(exam_id)) || Number(exam_id) <= 0 ||
            !Number.isInteger(Number(student_id)) || Number(student_id) <= 0 ||
            !Number.isInteger(Number(subject_id)) || Number(subject_id) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid exam, student and subject IDs are required."
            });
        }

        if (
            marks === undefined ||
            marks === null ||
            marks === "" ||
            !Number.isFinite(Number(marks)) ||
            Number(marks) < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Marks must be a valid non-negative number."
            });
        }

        if (grade_point !== undefined && grade_point !== null &&
            grade_point !== "" &&
            (!Number.isFinite(Number(grade_point)) ||
                Number(grade_point) < 0)) {
            return res.status(400).json({
                success: false,
                message: "Grade point must be a valid non-negative number."
            });
        }

        if (!(await canManageStudentSubject(req, Number(exam_id), Number(student_id), Number(subject_id)))) {
            return res.status(403).json({ success: false, message: "You are not assigned to this student's class and subject." });
        }

        const resultId = await Result.createResult({
            exam_id: Number(exam_id),
            student_id: Number(student_id),
            subject_id: Number(subject_id),
            marks: Number(marks),
            grade: grade || null,
            grade_point: grade_point === "" || grade_point == null
                ? null
                : Number(grade_point),
            remarks: remarks || null
        });

        res.status(201).json({
            success: true,
            message: "Result created successfully.",
            data: { result_id: resultId }
        });
    } catch (error) {
        console.error("Create result error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "A result already exists for this student, exam and subject."
            });
        }

        res.status(500).json({
            success: false,
            message: "Failed to create result."
        });
    }
};

// Update result
const updateResult = async (req, res) => {
    try {
        const resultId = Number(req.params.id);

        if (!Number.isInteger(resultId) || resultId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid result ID."
            });
        }

        const {
            exam_id,
            student_id,
            subject_id,
            marks,
            grade,
            grade_point,
            remarks
        } = req.body;

        if (
            !Number.isInteger(Number(exam_id)) || Number(exam_id) <= 0 ||
            !Number.isInteger(Number(student_id)) || Number(student_id) <= 0 ||
            !Number.isInteger(Number(subject_id)) || Number(subject_id) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid exam, student and subject IDs are required."
            });
        }

        if (
            marks === undefined ||
            marks === null ||
            marks === "" ||
            !Number.isFinite(Number(marks)) ||
            Number(marks) < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Marks must be a valid non-negative number."
            });
        }

        if (grade_point !== undefined && grade_point !== null &&
            grade_point !== "" &&
            (!Number.isFinite(Number(grade_point)) ||
                Number(grade_point) < 0)) {
            return res.status(400).json({
                success: false,
                message: "Grade point must be a valid non-negative number."
            });
        }

        if (!(await canManageStudentSubject(req, Number(exam_id), Number(student_id), Number(subject_id)))) {
            return res.status(403).json({ success: false, message: "You are not assigned to this student's class and subject." });
        }

        const affectedRows = await Result.updateResult(resultId, {
            exam_id: Number(exam_id),
            student_id: Number(student_id),
            subject_id: Number(subject_id),
            marks: Number(marks),
            grade: grade || null,
            grade_point: grade_point === "" || grade_point == null
                ? null
                : Number(grade_point),
            remarks: remarks || null
        });

        if (affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Result not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "Result updated successfully."
        });
    } catch (error) {
        console.error("Update result error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "A result already exists for this student, exam and subject."
            });
        }

        res.status(500).json({
            success: false,
            message: "Failed to update result."
        });
    }
};

// Delete result
const deleteResult = async (req, res) => {
    try {
        const resultId = Number(req.params.id);

        if (!Number.isInteger(resultId) || resultId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid result ID."
            });
        }

        const affectedRows = await Result.deleteResult(resultId);

        if (affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Result not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "Result deleted successfully."
        });
    } catch (error) {
        console.error("Delete result error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to delete result."
        });
    }
};

const deleteClassResults = async (req, res) => {
    const examId = Number(req.params.examId);
    const classId = Number(req.body?.class_id);
    if (!Number.isInteger(examId) || examId <= 0 || !Number.isInteger(classId) || classId <= 0) {
        return res.status(400).json({ success: false, message: "Valid exam and class IDs are required." });
    }
    try {
        const [assignment] = await db.query("SELECT 1 FROM exam_classes WHERE exam_id=? AND class_id=? LIMIT 1", [examId, classId]);
        if (!assignment.length) return res.status(404).json({ success: false, message: "This class is not assigned to the selected exam." });
        const deleted = await Result.deleteClassResults(examId, classId);
        return res.status(200).json({ success: true, message: deleted ? "Class results deleted successfully." : "No results found for this exam and class.", data: { deleted } });
    } catch (error) {
        console.error("Delete class results error:", error);
        return res.status(500).json({ success: false, message: "Failed to delete class results." });
    }
};

module.exports = {
    getAllResults,
    getResultById,
    getResultsByStudentId,
    getResultsByExamId,
    createResult,
    updateResult,
    deleteResult,
    deleteClassResults
};