-- Exam & Result Management Module migration
-- Target: MySQL 8.0+
-- Run once against the existing school_management database.
-- This migration is additive: it does not delete or overwrite existing records.

USE school_management;

-- Result publication metadata (keeps the existing exam.status workflow intact).
ALTER TABLE exams
    ADD COLUMN result_status ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
    ADD COLUMN published_at DATETIME NULL;

-- Keep existing schedules valid; old rows will have section_id = NULL.
ALTER TABLE exam_schedule
    ADD COLUMN section_id INT NULL AFTER exam_id,
    ADD INDEX idx_exam_schedule_section_id (section_id),
    ADD CONSTRAINT fk_exam_schedule_section
        FOREIGN KEY (section_id) REFERENCES sections(section_id);

-- Exam-specific subject maximum and pass marks.
CREATE TABLE IF NOT EXISTS exam_subject_settings (
    setting_id INT NOT NULL AUTO_INCREMENT,
    exam_id INT NOT NULL,
    subject_id INT NOT NULL,
    max_marks DECIMAL(7,2) NOT NULL,
    pass_marks DECIMAL(7,2) NOT NULL,
    PRIMARY KEY (setting_id),
    UNIQUE KEY uq_exam_subject_settings (exam_id, subject_id),
    CONSTRAINT fk_exam_subject_settings_exam
        FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
    CONSTRAINT fk_exam_subject_settings_subject
        FOREIGN KEY (subject_id) REFERENCES subjects(subject_id),
    CONSTRAINT chk_exam_subject_max_marks CHECK (max_marks > 0),
    CONSTRAINT chk_exam_subject_pass_marks CHECK (pass_marks >= 0 AND pass_marks <= max_marks)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Configurable components such as Written, MCQ, Practical, Viva, or custom items.
CREATE TABLE IF NOT EXISTS exam_mark_components (
    component_id INT NOT NULL AUTO_INCREMENT,
    exam_id INT NOT NULL,
    subject_id INT NOT NULL,
    component_name VARCHAR(80) NOT NULL,
    max_marks DECIMAL(7,2) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    PRIMARY KEY (component_id),
    UNIQUE KEY uq_exam_mark_component_name (exam_id, subject_id, component_name),
    KEY idx_exam_mark_components_subject (exam_id, subject_id),
    CONSTRAINT fk_exam_mark_components_exam
        FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
    CONSTRAINT fk_exam_mark_components_subject
        FOREIGN KEY (subject_id) REFERENCES subjects(subject_id),
    CONSTRAINT chk_exam_mark_component_max CHECK (max_marks > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Exam-specific configurable grading scale. Ranges are percentages (0-100).
CREATE TABLE IF NOT EXISTS exam_grade_scales (
    grade_scale_id INT NOT NULL AUTO_INCREMENT,
    exam_id INT NOT NULL,
    grade_label VARCHAR(5) NOT NULL,
    min_percentage DECIMAL(5,2) NOT NULL,
    max_percentage DECIMAL(5,2) NOT NULL,
    grade_point DECIMAL(4,2) NOT NULL DEFAULT 0,
    remarks VARCHAR(100) NULL,
    sort_order INT NOT NULL DEFAULT 0,
    PRIMARY KEY (grade_scale_id),
    UNIQUE KEY uq_exam_grade_label (exam_id, grade_label),
    KEY idx_exam_grade_range (exam_id, min_percentage, max_percentage),
    CONSTRAINT fk_exam_grade_scales_exam
        FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
    CONSTRAINT chk_exam_grade_min CHECK (min_percentage >= 0),
    CONSTRAINT chk_exam_grade_max CHECK (max_percentage <= 100),
    CONSTRAINT chk_exam_grade_range CHECK (max_percentage >= min_percentage),
    CONSTRAINT chk_exam_grade_point CHECK (grade_point >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Component-wise marks, linked to the existing result row.
CREATE TABLE IF NOT EXISTS result_component_marks (
    component_mark_id INT NOT NULL AUTO_INCREMENT,
    result_id INT NOT NULL,
    component_id INT NOT NULL,
    marks DECIMAL(7,2) NOT NULL,
    PRIMARY KEY (component_mark_id),
    UNIQUE KEY uq_result_component (result_id, component_id),
    CONSTRAINT fk_result_component_marks_result
        FOREIGN KEY (result_id) REFERENCES results(result_id) ON DELETE CASCADE,
    CONSTRAINT fk_result_component_marks_component
        FOREIGN KEY (component_id) REFERENCES exam_mark_components(component_id),
    CONSTRAINT chk_result_component_marks_nonnegative CHECK (marks >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
