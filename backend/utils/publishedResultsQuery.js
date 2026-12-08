/**
 * Builds the published-results query for the schema currently installed.
 * The multi-class schema publishes results per exam/class assignment. Older
 * installations retain the legacy exam-level publication field.
 */
const buildPublishedResultsQuery = ({
    hasExamClasses = false,
    hasResultClassId = false,
    hasExamResultStatus = false
} = {}) => {
    let publicationJoin = "";
    let publicationFilter;

    if (hasExamClasses && hasResultClassId) {
        publicationJoin = `
         INNER JOIN exam_classes ec
           ON ec.exam_id = r.exam_id AND ec.class_id = r.class_id`;
        publicationFilter = "ec.result_status = 'published' AND e.is_archived = 0";
    } else if (hasExamResultStatus) {
        publicationFilter = "e.result_status = 'published'";
    } else {
        publicationFilter = "e.status = 'published'";
    }

    return `SELECT r.marks, r.grade, r.grade_point, r.exam_id,
                   e.exam_name, e.start_date, sub.subject_name
            FROM results r
            INNER JOIN exams e ON e.exam_id = r.exam_id
            INNER JOIN subjects sub ON sub.subject_id = r.subject_id${publicationJoin}
            WHERE r.student_id = ? AND ${publicationFilter}
            ORDER BY e.start_date DESC, r.result_id DESC`;
};

module.exports = { buildPublishedResultsQuery };
