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


-- SHARED MULTI-CLASS EXAM SCHEMA (also maintained as a separate upgrade migration below).


ALTER TABLE exams
  ADD COLUMN is_archived TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN merged_into_exam_id INT NULL;

CREATE TABLE exam_classes (
  exam_class_id INT NOT NULL AUTO_INCREMENT,
  exam_id INT NOT NULL,
  class_id INT NOT NULL,
  result_status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  published_at DATETIME NULL,
  PRIMARY KEY (exam_class_id),
  UNIQUE KEY uq_exam_classes_exam_class (exam_id,class_id),
  KEY idx_exam_classes_class (class_id),
  CONSTRAINT fk_exam_classes_exam FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
  CONSTRAINT fk_exam_classes_class FOREIGN KEY (class_id) REFERENCES classes(class_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO exam_classes (exam_id,class_id,result_status,published_at)
SELECT exam_id,class_id,result_status,published_at FROM exams;

ALTER TABLE exam_schedule ADD COLUMN class_id INT NULL AFTER exam_id;
ALTER TABLE exam_subject_settings ADD COLUMN class_id INT NULL AFTER exam_id;
ALTER TABLE exam_mark_components ADD COLUMN class_id INT NULL AFTER exam_id;
ALTER TABLE exam_grade_scales ADD COLUMN class_id INT NULL AFTER exam_id;
ALTER TABLE results ADD COLUMN class_id INT NULL AFTER exam_id;

UPDATE exam_schedule es JOIN exams e ON e.exam_id=es.exam_id SET es.class_id=e.class_id;
UPDATE exam_subject_settings x JOIN exams e ON e.exam_id=x.exam_id SET x.class_id=e.class_id;
UPDATE exam_mark_components x JOIN exams e ON e.exam_id=x.exam_id SET x.class_id=e.class_id;
UPDATE exam_grade_scales x JOIN exams e ON e.exam_id=x.exam_id SET x.class_id=e.class_id;
UPDATE results r JOIN exams e ON e.exam_id=r.exam_id SET r.class_id=e.class_id;

-- Existing class-level data must be complete before enforcing the new constraints.
ALTER TABLE exam_schedule MODIFY class_id INT NOT NULL,
  ADD KEY idx_exam_schedule_exam_class (exam_id,class_id),
  ADD CONSTRAINT fk_exam_schedule_class FOREIGN KEY (class_id) REFERENCES classes(class_id);
ALTER TABLE exam_subject_settings MODIFY class_id INT NOT NULL,
  DROP INDEX uq_exam_subject_settings,
  ADD UNIQUE KEY uq_exam_subject_settings (exam_id,class_id,subject_id),
  ADD CONSTRAINT fk_exam_subject_settings_class FOREIGN KEY (class_id) REFERENCES classes(class_id);
ALTER TABLE exam_mark_components MODIFY class_id INT NOT NULL,
  DROP INDEX uq_exam_mark_component_name,
  DROP INDEX idx_exam_mark_components_subject,
  ADD UNIQUE KEY uq_exam_mark_component_name (exam_id,class_id,subject_id,component_name),
  ADD KEY idx_exam_mark_components_subject (exam_id,class_id,subject_id),
  ADD CONSTRAINT fk_exam_mark_components_class FOREIGN KEY (class_id) REFERENCES classes(class_id);
ALTER TABLE exam_grade_scales MODIFY class_id INT NOT NULL,
  DROP INDEX uq_exam_grade_label,
  DROP INDEX idx_exam_grade_range,
  ADD UNIQUE KEY uq_exam_grade_label (exam_id,class_id,grade_label),
  ADD KEY idx_exam_grade_range (exam_id,class_id,min_percentage,max_percentage),
  ADD CONSTRAINT fk_exam_grade_scales_class FOREIGN KEY (class_id) REFERENCES classes(class_id);
ALTER TABLE results MODIFY class_id INT NOT NULL,
  DROP INDEX exam_id,
  ADD UNIQUE KEY uq_exam_result_student_subject (exam_id,class_id,student_id,subject_id),
  ADD KEY idx_results_class (class_id),
  ADD CONSTRAINT fk_results_class FOREIGN KEY (class_id) REFERENCES classes(class_id);

-- Merge same-name/same-year exam records only when their class IDs do not overlap.
-- This converts separate CT/Class 10 and CT/Class 4 records into one shared exam.
CREATE TEMPORARY TABLE tmp_exam_merge_map (
  source_exam_id INT NOT NULL PRIMARY KEY,
  canonical_exam_id INT NOT NULL
) ENGINE=Memory;

INSERT INTO tmp_exam_merge_map (source_exam_id,canonical_exam_id)
SELECT e.exam_id,g.canonical_exam_id
FROM exams e
JOIN (
  SELECT LOWER(TRIM(exam_name)) AS normalized_name,
         COALESCE(academic_year,'') AS year_key,
         MIN(exam_id) AS canonical_exam_id,
         COUNT(*) AS exam_count,
         COUNT(DISTINCT class_id) AS distinct_class_count
  FROM exams
  WHERE is_archived=0 AND academic_year IS NOT NULL AND TRIM(academic_year) <> ''
  GROUP BY LOWER(TRIM(exam_name)),COALESCE(academic_year,'')
  HAVING COUNT(*)>1 AND COUNT(*)=COUNT(DISTINCT class_id)
) g ON LOWER(TRIM(e.exam_name))=g.normalized_name
   AND COALESCE(e.academic_year,'')=g.year_key
WHERE e.exam_id<>g.canonical_exam_id AND e.is_archived=0;

-- Copy each source class and its publication state to the canonical exam.
INSERT INTO exam_classes (exam_id,class_id,result_status,published_at)
SELECT m.canonical_exam_id,ec.class_id,ec.result_status,ec.published_at
FROM exam_classes ec
JOIN tmp_exam_merge_map m ON m.source_exam_id=ec.exam_id;

UPDATE exam_schedule x JOIN tmp_exam_merge_map m ON m.source_exam_id=x.exam_id
SET x.exam_id=m.canonical_exam_id;
UPDATE exam_subject_settings x JOIN tmp_exam_merge_map m ON m.source_exam_id=x.exam_id
SET x.exam_id=m.canonical_exam_id;
UPDATE exam_mark_components x JOIN tmp_exam_merge_map m ON m.source_exam_id=x.exam_id
SET x.exam_id=m.canonical_exam_id;
UPDATE exam_grade_scales x JOIN tmp_exam_merge_map m ON m.source_exam_id=x.exam_id
SET x.exam_id=m.canonical_exam_id;
UPDATE results x JOIN tmp_exam_merge_map m ON m.source_exam_id=x.exam_id
SET x.exam_id=m.canonical_exam_id;

DELETE ec FROM exam_classes ec JOIN tmp_exam_merge_map m ON m.source_exam_id=ec.exam_id;
UPDATE exams e JOIN tmp_exam_merge_map m ON m.source_exam_id=e.exam_id
SET e.is_archived=1,e.merged_into_exam_id=m.canonical_exam_id;

DROP TEMPORARY TABLE tmp_exam_merge_map;

-- Retain the legacy class_id on exams for compatibility with older integrations.
