const express = require("express");
const { getExamSettings, saveExamSettings } = require("../controllers/examSettingsController");
const { authenticateToken, authorizePermission } = require("../middleware/authMiddleware");
const router = express.Router();

router.get("/:examId", authenticateToken, authorizePermission("exams:read"), getExamSettings);
router.put("/:examId", authenticateToken, authorizePermission("exams:update"), saveExamSettings);

module.exports = router;
