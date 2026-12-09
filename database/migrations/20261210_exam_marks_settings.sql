-- Exam marks settings and component-wise results.
-- Additive migration for MySQL 8.0+. Review the existing schema and take a verified
-- database backup before running. This migration does not delete result rows.
USE school_management;

CREATE TABLE IF NOT EXISTS exam_subject_settings (
  setting_id INT NOT NULL AUTO_INCREMENT,
  exam_id INT NOT NULL,
  class_id INT NOT NULL,
  subject_id INT NOT NULL,
  max_marks DECIMAL(7,2) NOT NULL,
  pass_marks DECIMAL(7,2) NOT NULL,
  PRIMARY KEY (setting_id),
  UNIQUE KEY uq_exam_subject_settings_class (exam_id,class_id,subject_id),
  CONSTRAINT fk_exam_subject_settings_exam_v2 FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
  CONSTRAINT fk_exam_subject_settings_class_v2 FOREIGN KEY (class_id) REFERENCES classes(class_id),
  CONSTRAINT fk_exam_subject_settings_subject_v2 FOREIGN KEY (subject_id) REFERENCES subjects(subject_id),
  CONSTRAINT chk_exam_subject_max_marks_v2 CHECK (max_marks > 0),
  CONSTRAINT chk_exam_subject_pass_marks_v2 CHECK (pass_marks >= 0 AND pass_marks <= max_marks)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS exam_mark_components (
  component_id INT NOT NULL AUTO_INCREMENT,
  exam_id INT NOT NULL,
  class_id INT NOT NULL,
  subject_id INT NOT NULL,
  component_name VARCHAR(80) NOT NULL,
  max_marks DECIMAL(7,2) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (component_id),
  UNIQUE KEY uq_exam_mark_component_class (exam_id,class_id,subject_id,component_name),
  KEY idx_exam_mark_components_subject_class (exam_id,class_id,subject_id),
  CONSTRAINT fk_exam_mark_components_exam_v2 FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
  CONSTRAINT fk_exam_mark_components_class_v2 FOREIGN KEY (class_id) REFERENCES classes(class_id),
  CONSTRAINT fk_exam_mark_components_subject_v2 FOREIGN KEY (subject_id) REFERENCES subjects(subject_id),
  CONSTRAINT chk_exam_mark_component_max_v2 CHECK (max_marks > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS exam_grade_scales (
  grade_scale_id INT NOT NULL AUTO_INCREMENT,
  exam_id INT NOT NULL,
  class_id INT NOT NULL,
  grade_label VARCHAR(5) NOT NULL,
  min_percentage DECIMAL(5,2) NOT NULL,
  max_percentage DECIMAL(5,2) NOT NULL,
  grade_point DECIMAL(4,2) NOT NULL DEFAULT 0,
  remarks VARCHAR(100) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (grade_scale_id),
  UNIQUE KEY uq_exam_grade_label_class (exam_id,class_id,grade_label),
  KEY idx_exam_grade_range_class (exam_id,class_id,min_percentage,max_percentage),
  CONSTRAINT fk_exam_grade_scales_exam_v2 FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
  CONSTRAINT fk_exam_grade_scales_class_v2 FOREIGN KEY (class_id) REFERENCES classes(class_id),
  CONSTRAINT chk_exam_grade_min_v2 CHECK (min_percentage >= 0),
  CONSTRAINT chk_exam_grade_max_v2 CHECK (max_percentage <= 100),
  CONSTRAINT chk_exam_grade_range_v2 CHECK (max_percentage >= min_percentage),
  CONSTRAINT chk_exam_grade_point_v2 CHECK (grade_point >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Upgrade legacy settings tables if they were created by an earlier single-class migration.
SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='exam_subject_settings' AND COLUMN_NAME='class_id')=0,
  'ALTER TABLE exam_subject_settings ADD COLUMN class_id INT NULL AFTER exam_id',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
UPDATE exam_subject_settings x JOIN exams e ON e.exam_id=x.exam_id SET x.class_id=e.class_id WHERE x.class_id IS NULL;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='exam_mark_components' AND COLUMN_NAME='class_id')=0,
  'ALTER TABLE exam_mark_components ADD COLUMN class_id INT NULL AFTER exam_id',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
UPDATE exam_mark_components x JOIN exams e ON e.exam_id=x.exam_id SET x.class_id=e.class_id WHERE x.class_id IS NULL;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='exam_grade_scales' AND COLUMN_NAME='class_id')=0,
  'ALTER TABLE exam_grade_scales ADD COLUMN class_id INT NULL AFTER exam_id',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
UPDATE exam_grade_scales x JOIN exams e ON e.exam_id=x.exam_id SET x.class_id=e.class_id WHERE x.class_id IS NULL;

-- Replace old single-class unique keys with class-scoped keys where those old keys exist.
SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='exam_subject_settings' AND INDEX_NAME='uq_exam_subject_settings')>0,
  'ALTER TABLE exam_subject_settings DROP INDEX uq_exam_subject_settings',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='exam_subject_settings' AND INDEX_NAME='uq_exam_subject_settings_class')=0,
  'ALTER TABLE exam_subject_settings ADD UNIQUE KEY uq_exam_subject_settings_class (exam_id,class_id,subject_id)',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='exam_mark_components' AND INDEX_NAME='uq_exam_mark_component_name')>0,
  'ALTER TABLE exam_mark_components DROP INDEX uq_exam_mark_component_name',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='exam_mark_components' AND INDEX_NAME='uq_exam_mark_component_class')=0,
  'ALTER TABLE exam_mark_components ADD UNIQUE KEY uq_exam_mark_component_class (exam_id,class_id,subject_id,component_name)',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='exam_grade_scales' AND INDEX_NAME='uq_exam_grade_label')>0,
  'ALTER TABLE exam_grade_scales DROP INDEX uq_exam_grade_label',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='exam_grade_scales' AND INDEX_NAME='uq_exam_grade_label_class')=0,
  'ALTER TABLE exam_grade_scales ADD UNIQUE KEY uq_exam_grade_label_class (exam_id,class_id,grade_label)',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Ensure class_id exists on results and preserve each student's actual class.
SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='results' AND COLUMN_NAME='class_id')=0,
  'ALTER TABLE results ADD COLUMN class_id INT NULL AFTER exam_id',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
UPDATE results r JOIN students s ON s.student_id=r.student_id
SET r.class_id=s.class_id WHERE r.class_id IS NULL;

CREATE TABLE IF NOT EXISTS result_component_marks (
  component_mark_id INT NOT NULL AUTO_INCREMENT,
  result_id INT NOT NULL,
  component_id INT NOT NULL,
  marks DECIMAL(7,2) NOT NULL,
  PRIMARY KEY (component_mark_id),
  UNIQUE KEY uq_result_component (result_id,component_id),
  CONSTRAINT fk_result_component_marks_result_v2 FOREIGN KEY (result_id) REFERENCES results(result_id) ON DELETE CASCADE,
  CONSTRAINT fk_result_component_marks_component_v2 FOREIGN KEY (component_id) REFERENCES exam_mark_components(component_id),
  CONSTRAINT chk_result_component_marks_nonnegative_v2 CHECK (marks >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
