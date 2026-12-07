const Settings = require("../models/examSettingsModel");

const validId = value => Number.isInteger(Number(value)) && Number(value) > 0;

const getExamSettings = async (req, res) => {
    const examId = Number(req.params.examId);
    const subjectId = Number(req.query.subject_id);
    if (!validId(examId) || !validId(subjectId)) {
        return res.status(400).json({ success: false, message: "Valid exam and subject IDs are required." });
    }
    try {
        const data = await Settings.getExamSettings(examId, subjectId);
        return res.json({ success: true, data });
    } catch (error) {
        console.error("Get exam settings error:", error);
        return res.status(500).json({ success: false, message: "Failed to load exam settings." });
    }
};

const saveExamSettings = async (req, res) => {
    const examId = Number(req.params.examId);
    const body = req.body || {};
    const subjectId = Number(body.subject_id);
    const maxMarks = Number(body.max_marks);
    const passMarks = Number(body.pass_marks);
    const components = body.components;
    const grades = body.grade_scales || [];

    if (!validId(examId) || !validId(subjectId)) {
        return res.status(400).json({ success: false, message: "Valid exam and subject IDs are required." });
    }
    if (!Number.isFinite(maxMarks) || maxMarks <= 0 ||
        !Number.isFinite(passMarks) || passMarks < 0 || passMarks > maxMarks) {
        return res.status(400).json({ success: false, message: "Pass marks must be between zero and the subject maximum." });
    }
    if (!Array.isArray(components) || components.length === 0) {
        return res.status(400).json({ success: false, message: "At least one mark component is required." });
    }
    const names = new Set();
    let componentTotal = 0;
    for (const item of components) {
        const name = String(item.component_name || "").trim();
        const value = Number(item.max_marks);
        if (!name || name.length > 80 || names.has(name.toLowerCase()) ||
            !Number.isFinite(value) || value <= 0) {
            return res.status(400).json({ success: false, message: "Each component needs a unique name and a positive maximum mark." });
        }
        names.add(name.toLowerCase());
        componentTotal += value;
    }
    if (Math.abs(componentTotal - maxMarks) > 0.001) {
        return res.status(400).json({ success: false, message: "The sum of component maximum marks must equal the subject maximum." });
    }
    if (!Array.isArray(grades) || grades.length === 0) {
        return res.status(400).json({ success: false, message: "At least one grade range is required." });
    }
    const sorted = [...grades].sort((a, b) => Number(a.min_percentage) - Number(b.min_percentage));
    for (let i = 0; i < sorted.length; i++) {
        const item = sorted[i];
        if (!String(item.grade_label || "").trim() ||
            !Number.isFinite(Number(item.min_percentage)) ||
            !Number.isFinite(Number(item.max_percentage)) ||
            !Number.isFinite(Number(item.grade_point)) ||
            Number(item.min_percentage) < 0 || Number(item.max_percentage) > 100 ||
            Number(item.min_percentage) > Number(item.max_percentage) ||
            Number(item.grade_point) < 0 ||
            (i > 0 && Number(item.min_percentage) <= Number(sorted[i - 1].max_percentage))) {
            return res.status(400).json({ success: false, message: "Grade ranges must be valid, non-overlapping percentages from 0 to 100." });
        }
    }
    try {
        const data = await Settings.saveExamSettings(examId, {
            subject_id: subjectId,
            max_marks: maxMarks,
            pass_marks: passMarks,
            components,
            grade_scales: grades
        });
        return res.json({ success: true, message: "Exam settings saved successfully.", data });
    } catch (error) {
        console.error("Save exam settings error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to save exam settings." });
    }
};

module.exports = { getExamSettings, saveExamSettings };
