-- Upgrade an EXISTING database that already ran the pre-multi-class version of
-- 20261208_exam_result_module.sql. Do NOT run this after the current fresh-install
-- 20261208 migration, because that file already includes the shared multi-class schema.
-- Take a full database backup first. Existing child rows are retained and moved to the
-- canonical exam; duplicate exams merge only when each represents a distinct class.

USE school_management;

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
