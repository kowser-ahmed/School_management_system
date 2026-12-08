-- Multi-class examinations with backward-compatible class_id fields.
-- Existing exam records and results are preserved.
CREATE TABLE IF NOT EXISTS exam_classes (
    exam_id INT NOT NULL,
    class_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (exam_id, class_id),
    CONSTRAINT fk_exam_classes_exam FOREIGN KEY (exam_id)
        REFERENCES exams(exam_id) ON DELETE CASCADE,
    CONSTRAINT fk_exam_classes_class FOREIGN KEY (class_id)
        REFERENCES classes(class_id) ON DELETE CASCADE
);

-- Backfill each existing exam's legacy class assignment.
INSERT IGNORE INTO exam_classes (exam_id, class_id)
SELECT exam_id, class_id FROM exams WHERE class_id IS NOT NULL;

-- Store the class on each schedule because one exam can now cover many classes.
ALTER TABLE exam_schedule ADD COLUMN class_id INT NULL AFTER exam_id,\n    ADD COLUMN section_id INT NULL AFTER class_id;

UPDATE exam_schedule es
LEFT JOIN subjects s ON s.subject_id = es.subject_id
JOIN exams e ON e.exam_id = es.exam_id
SET es.class_id = COALESCE(s.class_id, e.class_id)
WHERE es.class_id IS NULL;

ALTER TABLE exam_schedule
    ADD INDEX idx_exam_schedule_class (class_id),
    ADD CONSTRAINT fk_exam_schedule_class
        FOREIGN KEY (class_id) REFERENCES classes(class_id);
