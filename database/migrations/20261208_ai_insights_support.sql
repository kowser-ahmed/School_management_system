-- AI insights support migration (safe to run more than once).
-- Adds the attendance marker column used by the existing attendance model
-- and a parent-to-student relationship table for secure parent access.

DROP PROCEDURE IF EXISTS add_ai_attendance_marker;
DELIMITER //
CREATE PROCEDURE add_ai_attendance_marker()
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'student_attendance'
          AND COLUMN_NAME = 'marked_by'
    ) THEN
        ALTER TABLE student_attendance ADD COLUMN marked_by INT NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'student_attendance'
          AND COLUMN_NAME = 'marked_by'
          AND REFERENCED_TABLE_NAME = 'users'
          AND REFERENCED_COLUMN_NAME = 'user_id'
    ) THEN
        ALTER TABLE student_attendance
            ADD CONSTRAINT fk_student_attendance_marked_by
            FOREIGN KEY (marked_by) REFERENCES users(user_id);
    END IF;
END//
DELIMITER ;

CALL add_ai_attendance_marker();
DROP PROCEDURE IF EXISTS add_ai_attendance_marker;

CREATE TABLE IF NOT EXISTS parent_students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    parent_user_id INT NOT NULL,
    student_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_parent_student (parent_user_id, student_id),
    CONSTRAINT fk_parent_students_parent
        FOREIGN KEY (parent_user_id) REFERENCES users(user_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_parent_students_student
        FOREIGN KEY (student_id) REFERENCES students(student_id)
        ON DELETE CASCADE
);
