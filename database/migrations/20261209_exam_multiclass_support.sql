-- Multi-class examinations with backward-compatible class_id fields.
-- Safe to re-run: existing records are retained and columns/keys are added only when absent.

CREATE TABLE IF NOT EXISTS exam_classes (
    exam_class_id INT AUTO_INCREMENT PRIMARY KEY,
    exam_id INT NOT NULL,
    class_id INT NOT NULL,
    result_status ENUM('draft','published') DEFAULT 'draft',
    published_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_exam_classes_exam_class (exam_id, class_id),
    CONSTRAINT fk_exam_classes_exam FOREIGN KEY (exam_id)
        REFERENCES exams(exam_id) ON DELETE CASCADE,
    CONSTRAINT fk_exam_classes_class FOREIGN KEY (class_id)
        REFERENCES classes(class_id) ON DELETE CASCADE
);

-- Ensure older exam_classes tables also have class-level publication fields.
SET @ddl = (
    SELECT IF(COUNT(*) = 0,
        "ALTER TABLE exam_classes ADD COLUMN result_status ENUM('draft','published') DEFAULT 'draft'",
        'SELECT 1')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'exam_classes' AND COLUMN_NAME = 'result_status'
);
PREPARE exam_stmt FROM @ddl;
EXECUTE exam_stmt;
DEALLOCATE PREPARE exam_stmt;

SET @ddl = (
    SELECT IF(COUNT(*) = 0,
        'ALTER TABLE exam_classes ADD COLUMN published_at DATETIME NULL',
        'SELECT 1')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'exam_classes' AND COLUMN_NAME = 'published_at'
);
PREPARE exam_stmt FROM @ddl;
EXECUTE exam_stmt;
DEALLOCATE PREPARE exam_stmt;

-- Backfill legacy single-class exam assignments.
INSERT IGNORE INTO exam_classes (exam_id, class_id)
SELECT exam_id, class_id
FROM exams
WHERE class_id IS NOT NULL;

-- Add schedule class_id only when it does not already exist.
SET @ddl = (
    SELECT IF(COUNT(*) = 0,
        'ALTER TABLE exam_schedule ADD COLUMN class_id INT NULL AFTER exam_id',
        'SELECT 1')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'exam_schedule'
      AND COLUMN_NAME = 'class_id'
);
PREPARE exam_stmt FROM @ddl;
EXECUTE exam_stmt;
DEALLOCATE PREPARE exam_stmt;

-- Add schedule section_id only when it does not already exist.
SET @ddl = (
    SELECT IF(COUNT(*) = 0,
        'ALTER TABLE exam_schedule ADD COLUMN section_id INT NULL AFTER class_id',
        'SELECT 1')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'exam_schedule'
      AND COLUMN_NAME = 'section_id'
);
PREPARE exam_stmt FROM @ddl;
EXECUTE exam_stmt;
DEALLOCATE PREPARE exam_stmt;

-- Recover class assignment for older schedules where possible.
UPDATE exam_schedule es
LEFT JOIN subjects s ON s.subject_id = es.subject_id
LEFT JOIN exams e ON e.exam_id = es.exam_id
SET es.class_id = COALESCE(es.class_id, s.class_id, e.class_id)
WHERE es.class_id IS NULL;

-- Add the class index only when it is absent.
SET @ddl = (
    SELECT IF(COUNT(*) = 0,
        'ALTER TABLE exam_schedule ADD INDEX idx_exam_schedule_class (class_id)',
        'SELECT 1')
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'exam_schedule'
      AND INDEX_NAME = 'idx_exam_schedule_class'
);
PREPARE exam_stmt FROM @ddl;
EXECUTE exam_stmt;
DEALLOCATE PREPARE exam_stmt;

-- Add class foreign key only when no FK already covers this column.
SET @ddl = (
    SELECT IF(COUNT(*) = 0,
        'ALTER TABLE exam_schedule ADD CONSTRAINT fk_exam_schedule_class FOREIGN KEY (class_id) REFERENCES classes(class_id)',
        'SELECT 1')
    FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'exam_schedule'
      AND COLUMN_NAME = 'class_id'
      AND REFERENCED_TABLE_NAME = 'classes'
);
PREPARE exam_stmt FROM @ddl;
EXECUTE exam_stmt;
DEALLOCATE PREPARE exam_stmt;

-- Add section foreign key only when no FK already covers this column.
SET @ddl = (
    SELECT IF(COUNT(*) = 0,
        'ALTER TABLE exam_schedule ADD CONSTRAINT fk_exam_schedule_section FOREIGN KEY (section_id) REFERENCES sections(section_id)',
        'SELECT 1')
    FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'exam_schedule'
      AND COLUMN_NAME = 'section_id'
      AND REFERENCED_TABLE_NAME = 'sections'
);
PREPARE exam_stmt FROM @ddl;
EXECUTE exam_stmt;
DEALLOCATE PREPARE exam_stmt;
