const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildPublishedResultsQuery } = require("../utils/publishedResultsQuery");

test("AI insights use class-specific publication for the multi-class exam schema", () => {
    const sql = buildPublishedResultsQuery({
        hasExamClasses: true,
        hasResultClassId: true,
        hasExamResultStatus: true
    });

    assert.match(sql, /INNER JOIN exam_classes ec/);
    assert.match(sql, /ec\.exam_id = r\.exam_id AND ec\.class_id = r\.class_id/);
    assert.match(sql, /ec\.result_status = 'published'/);
    assert.match(sql, /e\.is_archived = 0/);
    assert.doesNotMatch(sql, /e\.status = 'published'/);
});

test("AI insights retain exam-level result_status on intermediate schemas", () => {
    const sql = buildPublishedResultsQuery({
        hasExamResultStatus: true
    });

    assert.match(sql, /e\.result_status = 'published'/);
    assert.doesNotMatch(sql, /exam_classes/);
});

test("AI insights retain the legacy publication query before exam migrations", () => {
    const sql = buildPublishedResultsQuery();

    assert.match(sql, /e\.status = 'published'/);
    assert.doesNotMatch(sql, /exam_classes/);
});
