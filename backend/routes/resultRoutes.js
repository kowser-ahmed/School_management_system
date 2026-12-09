const express = require("express");

const {
    getAllResults,
    getResultById,
    getResultsByStudentId,
    getResultsByExamId,
    createResult,
    updateResult,
    deleteResult,
    deleteClassResults
} = require("../controllers/resultController");

const {
    authenticateToken,
    authorizePermission,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();
router.use(authenticateToken);

// Bulk result lists and exam-wide results are restricted to administrators.
// Student/parent/teacher access must use the student-scoped endpoint.
router.get("/", authorizeRoles("admin"), getAllResults);
router.get("/:id", authorizeRoles("admin"), getResultById);
router.get("/student/:studentId", authorizePermission("results:read"), getResultsByStudentId);
router.get("/exam/:examId", authorizeRoles("admin"), getResultsByExamId);
router.delete("/exam/:examId/class", authorizeRoles("admin"), deleteClassResults);

router.post("/", authorizePermission("results:create"), createResult);
router.put("/:id", authorizePermission("results:update"), updateResult);
router.delete("/:id", authorizeRoles("admin"), deleteResult);

module.exports = router;
