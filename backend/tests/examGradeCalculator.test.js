const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateExamGrade } = require("../utils/examGradeCalculator");

const scale = [
    { grade_label: "A+", min_percentage: 80, max_percentage: 100, grade_point: 5 },
    { grade_label: "A", min_percentage: 70, max_percentage: 79.99, grade_point: 4 },
    { grade_label: "F", min_percentage: 0, max_percentage: 32.99, grade_point: 0 }
];

test("calculates percentage and grade using exam-specific scale", () => {
    assert.deepEqual(calculateExamGrade(80, 100, 33, scale), {
        grade: "A+", gradePoint: 5, remarks: "Pass", percentage: 80
    });
});

test("returns fail when marks are below configured pass marks", () => {
    assert.equal(calculateExamGrade(30, 100, 33, scale).grade, "F");
    assert.equal(calculateExamGrade(30, 100, 33, scale).remarks, "Fail");
});

test("rounds percentage to two decimal places before grade lookup", () => {
    const result = calculateExamGrade(79.995, 100, 33, scale);
    assert.equal(result.percentage, 80);
    assert.equal(result.grade, "A+");
});

test("rejects marks above the configured maximum", () => {
    assert.throws(() => calculateExamGrade(101, 100, 33, scale), /Invalid marks/);
});

test("rejects uncovered grade ranges rather than silently assigning a grade", () => {
    assert.throws(() => calculateExamGrade(50, 100, 33, [
        { grade_label: "A", min_percentage: 80, max_percentage: 100, grade_point: 5 }
    ]), /No grade range configured/);
});
