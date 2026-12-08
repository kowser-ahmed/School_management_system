const express = require("express");
const router = express.Router();

const {
    getLedger,
    getSummary,
    getLedgerByDateRange
} = require("../controllers/generalAccountController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Financial ledger and summaries are restricted to authorized finance roles.
router.use(authenticateToken, authorizeRoles("admin", "accountant"));

router.get("/ledger", getLedger);
router.get("/summary", getSummary);
router.get("/ledger/date-range", getLedgerByDateRange);

module.exports = router;
