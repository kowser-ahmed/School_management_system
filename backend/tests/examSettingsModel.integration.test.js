const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const db = require("../config/db");
const examSettingsModel = require("../models/examSettingsModel");
const examModel = require("../models/examModel");

const created = {
    classIds: [],
    sectionIds: [],
    subjectId: null,
    extraSubjectId: null,
    examId: null,
    studentIds: []
};

test("Exam & Result integration: configure settings, save, update and validate student marks", async () => {
    const suffix = Date.now();

    const [classResult] = await db.query(
        "INSERT INTO classes (class_name, academic_year) VALUES (?, ?)",
        [`CI Exam Class ${suffix}`, "2026"]
    );
    const classId = classResult.insertId;
    created.classIds.push(classId);

    const [sectionOne] = await db.query(
        "INSERT INTO sections (class_id, section_name) VALUES (?, ?)",
        [classId, "A"]
    );
    const [sectionTwo] = await db.query(
        "INSERT INTO sections (class_id, section_name) VALUES (?, ?)",
        [classId, "B"]
    );
    created.sectionIds.push(sectionOne.insertId, sectionTwo.insertId);

    const [subjectResult] = await db.query(
        "INSERT INTO subjects (subject_name, subject_code, class_id) VALUES (?, ?, ?)",
        [`CI Mathematics ${suffix}`, `CIMATH${suffix}`, classId]
    );
    created.subjectId = subjectResult.insertId;

    const [examResult] = await db.query(
        "INSERT INTO exams (exam_name, class_id, academic_year, status) VALUES (?, ?, ?, ?)",
        [`CI Test Exam ${suffix}`, classId, "2026", "completed"]
    );
    created.examId = examResult.insertId;
    await db.query("INSERT INTO exam_classes (exam_id, class_id) VALUES (?, ?)", [created.examId, classId]);

    // A single exam can independently configure another assigned class.
    const [secondClassResult] = await db.query(
        "INSERT INTO classes (class_name, academic_year) VALUES (?, ?)",
        [`CI Exam Class Two ${suffix}`, "2026"]
    );
    const secondClassId = secondClassResult.insertId;
    created.classIds.push(secondClassId);
    const [secondSection] = await db.query(
        "INSERT INTO sections (class_id, section_name) VALUES (?, ?)",
        [secondClassId, "A"]
    );
    created.sectionIds.push(secondSection.insertId);
    const [secondSubject] = await db.query(
        "INSERT INTO subjects (subject_name, subject_code, class_id) VALUES (?, ?, ?)",
        [`CI Science ${suffix}`, `CISCI${suffix}`, secondClassId]
    );
    created.extraSubjectId = secondSubject.insertId;
    await db.query("INSERT INTO exam_classes (exam_id, class_id) VALUES (?, ?)", [created.examId, secondClassId]);

    const [studentOne] = await db.query(
        "INSERT INTO students (student_code, full_name, class_id, section_id, roll_number, status) VALUES (?, ?, ?, ?, ?, 'active')",
        [`CISTU1${suffix}`, "CI Student One", classId, sectionOne.insertId, 1]
    );
    const [studentTwo] = await db.query(
        "INSERT INTO students (student_code, full_name, class_id, section_id, roll_number, status) VALUES (?, ?, ?, ?, ?, 'active')",
        [`CISTU2${suffix}`, "CI Student Two", classId, sectionTwo.insertId, 2]
    );
    const [studentThree] = await db.query(
        "INSERT INTO students (student_code, full_name, class_id, section_id, roll_number, status) VALUES (?, ?, ?, ?, ?, 'active')",
        [`CISTU3${suffix}`, "CI Student Three", secondClassId, secondSection.insertId, 1]
    );
    created.studentIds.push(studentOne.insertId, studentTwo.insertId, studentThree.insertId);

    const gradeScales = [
        { grade_label: "A+", min_percentage: 80, max_percentage: 100, grade_point: 5 },
        { grade_label: "A", min_percentage: 70, max_percentage: 79.99, grade_point: 4 },
        { grade_label: "A-", min_percentage: 60, max_percentage: 69.99, grade_point: 3.5 },
        { grade_label: "B", min_percentage: 50, max_percentage: 59.99, grade_point: 3 },
        { grade_label: "C", min_percentage: 40, max_percentage: 49.99, grade_point: 2 },
        { grade_label: "D", min_percentage: 33, max_percentage: 39.99, grade_point: 1 },
        { grade_label: "F", min_percentage: 0, max_percentage: 32.99, grade_point: 0 }
    ];

    const settings = await examSettingsModel.saveExamSettings(created.examId, {
        class_id: classId,
        subject_id: created.subjectId,
        max_marks: 100,
        pass_marks: 33,
        components: [
            { component_name: "Written", max_marks: 70, sort_order: 0 },
            { component_name: "MCQ", max_marks: 30, sort_order: 1 }
        ],
        grade_scales: gradeScales
    });

    assert.equal(settings.components.length, 2);
    assert.equal(settings.grade_scales.length, 7);

    const secondClassSettings = await examSettingsModel.saveExamSettings(created.examId, {
        class_id: secondClassId,
        subject_id: created.extraSubjectId,
        max_marks: 50,
        pass_marks: 15,
        components: [{ component_name: "Written", max_marks: 50, sort_order: 0 }],
        grade_scales: gradeScales
    });
    assert.equal(Number(secondClassSettings.subject.max_marks), 50);
    assert.equal(secondClassSettings.components.length, 1);
    assert.notEqual(secondClassSettings.components[0].component_id, null);

    const written = settings.components.find(item => item.component_name === "Written");
    const mcq = settings.components.find(item => item.component_name === "MCQ");
    assert.ok(written?.component_id);
    assert.ok(mcq?.component_id);

    await examSettingsModel.saveMarksBatch({
        examId: created.examId,
        classId,
        subjectId: created.subjectId,
        sectionId: sectionOne.insertId,
        entries: [{
            student_id: studentOne.insertId,
            components: [
                { component_id: written.component_id, marks: 60 },
                { component_id: mcq.component_id, marks: 20 }
            ]
        }]
    });

    await examSettingsModel.saveMarksBatch({
        examId: created.examId,
        classId: secondClassId,
        subjectId: created.extraSubjectId,
        sectionId: secondSection.insertId,
        entries: [{
            student_id: studentThree.insertId,
            components: [{ component_id: secondClassSettings.components[0].component_id, marks: 40 }]
        }]
    });

    const [sharedExamResults] = await db.query(
        "SELECT class_id, student_id, subject_id FROM results WHERE exam_id = ? ORDER BY class_id",
        [created.examId]
    );
    assert.equal(sharedExamResults.length, 2, "One shared exam must hold results for both assigned classes.");
    assert.deepEqual(sharedExamResults.map(row => Number(row.class_id)).sort((a,b)=>a-b), [classId, secondClassId].sort((a,b)=>a-b));

    await examModel.setClassPublication(created.examId, classId, "published");
    const [publicationRows] = await db.query(
        "SELECT class_id, result_status FROM exam_classes WHERE exam_id = ? ORDER BY class_id",
        [created.examId]
    );
    assert.equal(publicationRows.find(row => Number(row.class_id) === classId).result_status, "published");
    assert.equal(publicationRows.find(row => Number(row.class_id) === secondClassId).result_status, "draft");

    let [resultRows] = await db.query(
        "SELECT * FROM results WHERE exam_id = ? AND student_id = ? AND subject_id = ?",
        [created.examId, studentOne.insertId, created.subjectId]
    );
    assert.equal(resultRows.length, 1);
    assert.equal(Number(resultRows[0].marks), 80);
    assert.equal(resultRows[0].grade, "A+");
    assert.equal(Number(resultRows[0].grade_point), 5);

    await examSettingsModel.saveMarksBatch({
        examId: created.examId,
        classId,
        subjectId: created.subjectId,
        sectionId: sectionOne.insertId,
        entries: [{
            student_id: studentOne.insertId,
            components: [
                { component_id: written.component_id, marks: 55 },
                { component_id: mcq.component_id, marks: 15 }
            ]
        }]
    });

    [resultRows] = await db.query(
        "SELECT * FROM results WHERE exam_id = ? AND student_id = ? AND subject_id = ?",
        [created.examId, studentOne.insertId, created.subjectId]
    );
    assert.equal(resultRows.length, 1, "Updating marks must not create a duplicate result.");
    assert.equal(Number(resultRows[0].marks), 70);
    assert.equal(resultRows[0].grade, "A");
    assert.equal(Number(resultRows[0].grade_point), 4);

    await assert.rejects(
        examSettingsModel.saveMarksBatch({
            examId: created.examId,
            classId,
            subjectId: created.subjectId,
            sectionId: sectionOne.insertId,
            entries: [{
                student_id: studentOne.insertId,
                components: [
                    { component_id: written.component_id, marks: 71 },
                    { component_id: mcq.component_id, marks: 0 }
                ]
            }]
        }),
        /exceed/
    );

    await assert.rejects(
        examSettingsModel.saveMarksBatch({
            examId: created.examId,
            classId,
            subjectId: created.subjectId,
            sectionId: sectionOne.insertId,
            entries: [{
                student_id: studentTwo.insertId,
                components: [
                    { component_id: written.component_id, marks: 50 },
                    { component_id: mcq.component_id, marks: 20 }
                ]
            }]
        }),
        /does not belong/
    );
});

after(async () => {
    try {
        if (created.examId) {
            await db.query("DELETE FROM results WHERE exam_id = ?", [created.examId]);
            await db.query("DELETE FROM exam_mark_components WHERE exam_id = ?", [created.examId]);
            await db.query("DELETE FROM exam_grade_scales WHERE exam_id = ?", [created.examId]);
            await db.query("DELETE FROM exam_subject_settings WHERE exam_id = ?", [created.examId]);
            await db.query("DELETE FROM exam_classes WHERE exam_id = ?", [created.examId]);
            await db.query("DELETE FROM exams WHERE exam_id = ?", [created.examId]);
        }
        if (created.studentIds.length) {
            await db.query("DELETE FROM students WHERE student_id IN (?)", [created.studentIds]);
        }
        if (created.subjectId) await db.query("DELETE FROM subjects WHERE subject_id = ?", [created.subjectId]);
        if (created.extraSubjectId) await db.query("DELETE FROM subjects WHERE subject_id = ?", [created.extraSubjectId]);
        if (created.sectionIds.length) {
            await db.query("DELETE FROM sections WHERE section_id IN (?)", [created.sectionIds]);
        }
        if (created.classIds.length) {
            await db.query("DELETE FROM classes WHERE class_id IN (?)", [created.classIds]);
        }
    } finally {
        await db.end();
    }
});
