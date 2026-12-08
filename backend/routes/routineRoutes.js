const express = require("express");
const router = express.Router();

const {
    getAllRoutines,
    getRoutineById,
    createRoutine,
    updateRoutine,
    deleteRoutine
} = require("../controllers/routineController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Routine viewing is available only to authenticated school users.
router.use(authenticateToken);
router.get("/", authorizeRoles("admin", "teacher", "student", "parent"), getAllRoutines);
router.get("/:id", authorizeRoles("admin", "teacher", "student", "parent"), getRoutineById);

// Only administrators may create, modify, or delete school routines.
router.post("/", authorizeRoles("admin"), createRoutine);
router.put("/:id", authorizeRoles("admin"), updateRoutine);
router.delete("/:id", authorizeRoles("admin"), deleteRoutine);

module.exports = router;
