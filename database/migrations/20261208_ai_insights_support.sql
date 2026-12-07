-- AI insights support migration
-- Run this once against the existing school_management database.
-- Adds the attendance marker column already used by the attendance model
-- and a parent-to-student relationship table used for secure parent access.

ALTER TABLE student_attendance
    ADD COLUMN marked_by INT NULL,
    ADD CONSTRAINT fk_student_attendance_marked_by
        FOREIGN KEY (marked_by) REFERENCES users(user_id);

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
