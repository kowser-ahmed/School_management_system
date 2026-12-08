const express = require("express");
const router = express.Router();

const {
    createRoutine,
    updateRoutine,
    deleteRoutine
} = require("../controllers/routineController");
const {
    getVisibleRoutines,
    getVisibleRoutineById
} = require("../controllers/routineAccessController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authenticateToken);

// Reads are restricted to the user's own class/section or teaching assignment.
router.get("/", authorizeRoles("admin", "teacher", "student", "parent"), getVisibleRoutines);
router.get("/:id", authorizeRoles("admin", "teacher", "student", "parent"), getVisibleRoutineById);

// Only administrators may change school-wide routines.
router.post("/", authorizeRoles("admin"), createRoutine);
router.put("/:id", authorizeRoles("admin"), updateRoutine);
router.delete("/:id", authorizeRoles("admin"), deleteRoutine);

module.exports = router;
