const express=require("express");
const {authenticateToken}=require("../middleware/authMiddleware");
const controller=require("../controllers/aiController");
const router=express.Router();
router.use(authenticateToken);
router.get("/insights",controller.getInsights);
router.post("/chat",controller.chat);
module.exports=router;
