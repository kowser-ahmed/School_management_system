
const db = require("../config/db");

class AccessoriesModel {

    // ================= STUDENT ID CARD =================

    async getStudentIdCardData(studentId) {
        const [rows] = await db.execute(
            `SELECT
                s.student_id,
                s.student_code,
                s.full_name,
                s.gender,
                s.date_of_birth,
                s.blood_group,
                s.phone,
                s.email,
                s.address,
                s.admission_date,
                s.roll_number,
                s.guardian_name,
                s.guardian_phone,
                s.status,
                c.class_name,
                c.academic_year,
                sec.section_name,
                i.institute_name,
                i.eiin,
                i.address AS institute_address,
                i.phone AS institute_phone,
                i.email AS institute_email,
                i.website,
                i.logo_path
            FROM students s
            LEFT JOIN classes c ON s.class_id = c.class_id
            LEFT JOIN sections sec ON s.section_id = sec.section_id
            LEFT JOIN institute_settings i
                ON i.setting_id = (
                    SELECT MAX(setting_id)
                    FROM institute_settings
                )
            WHERE s.student_id = ?`,
            [studentId]
        );

        return rows[0];
    }

    // ================= TEACHER ID CARD =================

    async getTeacherIdCardData(teacherId) {
        const [rows] = await db.execute(
            `SELECT
                t.teacher_id,
                t.employee_code,
                t.full_name,
                t.gender,
                t.phone,
                t.email,
                t.address,
                t.joining_date,
                t.designation,
                t.status,
                i.institute_name,
                i.eiin,
                i.address AS institute_address,
                i.phone AS institute_phone,
                i.email AS institute_email,
                i.website,
                i.logo_path
            FROM teachers t
            LEFT JOIN institute_settings i
                ON i.setting_id = (
                    SELECT MAX(setting_id)
                    FROM institute_settings
                )
            WHERE t.teacher_id = ?`,
            [teacherId]
        );

        return rows[0];
    }

    // ================= STAFF ID CARD =================

    async getStaffIdCardData(staffId) {
        const [rows] = await db.execute(
            `SELECT
                st.staff_id,
                st.employee_code,
                st.full_name,
                st.gender,
                st.phone,
                st.email,
                st.designation,
                st.joining_date,
                st.status,
                i.institute_name,
                i.eiin,
                i.address AS institute_address,
                i.phone AS institute_phone,
                i.email AS institute_email,
                i.website,
                i.logo_path
            FROM staff st
            LEFT JOIN institute_settings i
                ON i.setting_id = (
                    SELECT MAX(setting_id)
                    FROM institute_settings
                )
            WHERE st.staff_id = ?`,
            [staffId]
        );

        return rows[0];
    }

    // ================= CERTIFICATE =================

    async getCertificateData(studentId) {
        const [rows] = await db.execute(
            `SELECT
                s.student_id,
                s.student_code,
                s.full_name,
                s.gender,
                s.date_of_birth,
                s.admission_date,
                s.roll_number,
                c.class_name,
                c.academic_year,
                sec.section_name,
                i.institute_name,
                i.eiin,
                i.address AS institute_address,
                i.logo_path
            FROM students s
            LEFT JOIN classes c ON s.class_id = c.class_id
            LEFT JOIN sections sec ON s.section_id = sec.section_id
            LEFT JOIN institute_settings i
                ON i.setting_id = (
                    SELECT MAX(setting_id)
                    FROM institute_settings
                )
            WHERE s.student_id = ?`,
            [studentId]
        );

        return rows[0];
    }

    // ================= EXAM ADMIT CARD =================

    async getAdmitCardData(studentId, examId) {
        const [rows] = await db.execute(
            `SELECT
                s.student_id,
                s.student_code,
                s.full_name AS student_name,
                s.roll_number,
                c.class_name,
                sec.section_name,
                e.exam_id,
                e.exam_name,
                e.academic_year,
                e.start_date,
                e.end_date,
                sub.subject_name,
                es.exam_date,
                es.start_time,
                es.end_time,
                es.room,
                i.institute_name,
                i.eiin,
                i.address AS institute_address,
                i.logo_path
            FROM students s
            INNER JOIN classes c ON s.class_id = c.class_id
            LEFT JOIN sections sec ON s.section_id = sec.section_id
            INNER JOIN exam_classes ec ON ec.class_id = s.class_id
            INNER JOIN exams e ON e.exam_id = ec.exam_id AND e.is_archived = 0
            INNER JOIN exam_schedule es ON es.exam_id = e.exam_id AND es.class_id = s.class_id
            INNER JOIN subjects sub ON sub.subject_id = es.subject_id
            LEFT JOIN institute_settings i
                ON i.setting_id = (
                    SELECT MAX(setting_id)
                    FROM institute_settings
                )
            WHERE s.student_id = ?
              AND e.exam_id = ?
            ORDER BY es.exam_date ASC, es.start_time ASC`,
            [studentId, examId]
        );

        return rows;
    }

    // ================= INSTITUTE SETTINGS =================

    async getInstituteSettings() {
        const [rows] = await db.execute(
            `SELECT *
             FROM institute_settings
             ORDER BY setting_id DESC
             LIMIT 1`
        );

        return rows[0];
    }
}

module.exports = new AccessoriesModel();
