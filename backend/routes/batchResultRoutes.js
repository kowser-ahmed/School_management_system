const express = require("express");
const { saveMarksBatch } = require("../controllers/batchResultController");
const { authenticateToken, authorizePermission } = require("../middleware/authMiddleware");
const router = express.Router();

router.post("/:examId/subject/:subjectId", authenticateToken, authorizePermission("results:create"), saveMarksBatch);

module.exports = router;
