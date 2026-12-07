const Settings = require("../models/examSettingsModel");

const saveMarksBatch = async (req, res) => {
    const examId = Number(req.params.examId);
    const subjectId = Number(req.params.subjectId);
    const entries = req.body?.entries;
    if (!Number.isInteger(examId) || examId <= 0 ||
        !Number.isInteger(subjectId) || subjectId <= 0 ||
        !Array.isArray(entries) || entries.length === 0) {
        return res.status(400).json({ success: false, message: "Valid exam, subject and non-empty entries are required." });
    }
    try {
        const result = await Settings.saveMarksBatch({ examId, subjectId, entries });
        return res.json({ success: true, message: "Student marks saved successfully.", data: result });
    } catch (error) {
        console.error("Save marks batch error:", error);
        return res.status(400).json({ success: false, message: error.message || "Failed to save marks." });
    }
};

module.exports = { saveMarksBatch };
