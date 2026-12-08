-- Multi-class shared examination support.
-- MySQL 8.0+. Run AFTER 20261208_exam_result_module.sql.
-- Additive/class-scoped migration. Existing result/component IDs are preserved.
USE school_management;

CREATE TABLE exam_classes (
    exam_class_id INT NOT NULL AUTO_INCREMENT,
    exam_id INT NOT NULL,
    class_id INT NOT NULL,
    result_status ENUM('draft','published') NOT NULL DEFAULT 'draft',
    published_at DATETIME NULL,
    PRIMARY KEY (exam_class_id),
    UNIQUE KEY uq_exam_classes_exam_class (exam_id, class_id),
    KEY idx_exam_classes_class (class_id),
    CONSTRAINT fk_exam_classes_exam FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
    CONSTRAINT fk_exam_classes_class FOREIGN KEY (class_id) REFERENCES classes(class_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Keep the class on every child record; do not infer historical class from a student's
-- future/current enrollment after this migration.
ALTER TABLE exam_schedule ADD COLUMN class_id INT NULL AFTER exam_id;
ALTER TABLE exam_subject_settings ADD COLUMN class_id INT NULL AFTER exam_id;
ALTER TABLE exam_mark_components ADD COLUMN class_id INT NULL AFTER exam_id;
ALTER TABLE exam_grade_scales ADD COLUMN class_id INT NULL AFTER exam_id;
ALTER TABLE results ADD COLUMN class_id INT NULL AFTER exam_id;

UPDATE exam_schedule es
JOIN exams e ON e.exam_id = es.exam_id
LEFT JOIN sections sec ON sec.section_id = es.section_id
SET es.class_id = COALESCE(sec.class_id, e.class_id);

UPDATE exam_subject_settings ess
JOIN exams e ON e.exam_id = ess.exam_id
LEFT JOIN subjects sub ON sub.subject_id = ess.subject_id
SET ess.class_id = COALESCE(sub.class_id, e.class_id);

UPDATE exam_mark_components emc
JOIN exams e ON e.exam_id = emc.exam_id
LEFT JOIN subjects sub ON sub.subject_id = emc.subject_id
SET emc.class_id = COALESCE(sub.class_id, e.class_id);

UPDATE exam_grade_scales gs
JOIN exams e ON e.exam_id = gs.exam_id
SET gs.class_id = e.class_id;

UPDATE results r
JOIN exams e ON e.exam_id = r.exam_id
JOIN students st ON st.student_id = r.student_id
SET r.class_id = COALESCE(st.class_id, e.class_id);

-- Preserve each existing exam/class publication state before any consolidation.
INSERT INTO exam_classes (exam_id, class_id, result_status, published_at)
SELECT exam_id, class_id, result_status, published_at FROM exams;

-- Scope uniqueness to a class within the shared exam.
ALTER TABLE exam_subject_settings
    DROP INDEX uq_exam_subject_settings,
    ADD UNIQUE KEY uq_exam_subject_class (exam_id, class_id, subject_id),
    ADD KEY idx_exam_subject_class (exam_id, class_id);

ALTER TABLE exam_mark_components
    DROP INDEX uq_exam_mark_component_name,
    DROP INDEX idx_exam_mark_components_subject,
    ADD UNIQUE KEY uq_exam_mark_component_class (exam_id, class_id, subject_id, component_name),
    ADD KEY idx_exam_mark_components_subject (exam_id, class_id, subject_id);

ALTER TABLE exam_grade_scales
    DROP INDEX uq_exam_grade_label,
    DROP INDEX idx_exam_grade_range,
    ADD UNIQUE KEY uq_exam_grade_class_label (exam_id, class_id, grade_label),
    ADD KEY idx_exam_grade_range (exam_id, class_id, min_percentage, max_percentage);

ALTER TABLE results
    DROP INDEX exam_id,
    ADD UNIQUE KEY uq_exam_result_class_student_subject (exam_id, class_id, student_id, subject_id),
    ADD KEY idx_results_exam_class (exam_id, class_id);

ALTER TABLE exam_schedule
    ADD KEY idx_exam_schedule_exam_class (exam_id, class_id);

-- Class-specific publication state is authoritative after this migration.
CREATE TABLE IF NOT EXISTS exam_class_publications (
    exam_class_id INT NOT NULL,
    result_status ENUM('draft','published') NOT NULL DEFAULT 'draft',
    published_at DATETIME NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (exam_class_id),
    CONSTRAINT fk_exam_class_publications_exam_class
      FOREIGN KEY (exam_class_id) REFERENCES exam_classes(exam_class_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO exam_class_publications (exam_class_id, result_status, published_at)
SELECT exam_class_id, result_status, published_at FROM exam_classes;

-- Legacy CT records (Class 10 + Class 4, academic year 2026) are intentionally
-- consolidated into the oldest CT exam ID. Class-scoped rows and IDs remain intact.
SET @ct_canonical_id := (
  SELECT MIN(exam_id) FROM exams
  WHERE LOWER(TRIM(exam_name)) = 'ct' AND academic_year = '2026'
);
SET @ct_duplicate_ids := (
  SELECT GROUP_CONCAT(exam_id) FROM exams
  WHERE LOWER(TRIM(exam_name)) = 'ct' AND academic_year = '2026'
    AND exam_id <> @ct_canonical_id
);

-- Move class mappings and publication state to the canonical shared exam.
UPDATE exam_classes
SET exam_id = @ct_canonical_id
WHERE FIND_IN_SET(exam_id, COALESCE(@ct_duplicate_ids, '')) > 0;

-- Move all class-scoped child rows; component_id/result_id/schedule_id remain unchanged.
UPDATE exam_schedule
SET exam_id = @ct_canonical_id
WHERE FIND_IN_SET(exam_id, COALESCE(@ct_duplicate_ids, '')) > 0;
UPDATE exam_subject_settings
SET exam_id = @ct_canonical_id
WHERE FIND_IN_SET(exam_id, COALESCE(@ct_duplicate_ids, '')) > 0;
UPDATE exam_mark_components
SET exam_id = @ct_canonical_id
WHERE FIND_IN_SET(exam_id, COALESCE(@ct_duplicate_ids, '')) > 0;
UPDATE exam_grade_scales
SET exam_id = @ct_canonical_id
WHERE FIND_IN_SET(exam_id, COALESCE(@ct_duplicate_ids, '')) > 0;
UPDATE results
SET exam_id = @ct_canonical_id
WHERE FIND_IN_SET(exam_id, COALESCE(@ct_duplicate_ids, '')) > 0;

-- Repoint publication rows using the preserved exam_class_id values.
UPDATE exam_class_publications p
JOIN exam_classes ec ON ec.exam_class_id = p.exam_class_id
SET p.result_status = ec.result_status, p.published_at = ec.published_at;

-- Remove only the now-empty duplicate CT parent records.
DELETE FROM exams
WHERE FIND_IN_SET(exam_id, COALESCE(@ct_duplicate_ids, '')) > 0;

-- Require class context after legacy rows have been backfilled.
ALTER TABLE exam_schedule MODIFY class_id INT NOT NULL,
    ADD CONSTRAINT fk_exam_schedule_class FOREIGN KEY (class_id) REFERENCES classes(class_id);
ALTER TABLE exam_subject_settings MODIFY class_id INT NOT NULL,
    ADD CONSTRAINT fk_exam_subject_settings_class FOREIGN KEY (class_id) REFERENCES classes(class_id);
ALTER TABLE exam_mark_components MODIFY class_id INT NOT NULL,
    ADD CONSTRAINT fk_exam_mark_components_class FOREIGN KEY (class_id) REFERENCES classes(class_id);
ALTER TABLE exam_grade_scales MODIFY class_id INT NOT NULL,
    ADD CONSTRAINT fk_exam_grade_scales_class FOREIGN KEY (class_id) REFERENCES classes(class_id);
ALTER TABLE results MODIFY class_id INT NOT NULL,
    ADD CONSTRAINT fk_results_class FOREIGN KEY (class_id) REFERENCES classes(class_id);
