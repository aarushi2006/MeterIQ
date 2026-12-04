const express = require("express");
const router = express.Router();
const anomalyController = require("../controllers/anomalyController");
const { protectOperations } = require("../middleware/authMiddleware");

router.get("/summary", protectOperations, anomalyController.getGlobalSummary);
router.get("/status", protectOperations, anomalyController.getAnomalyStatus);
router.get("/meters/:meterId", protectOperations, anomalyController.getMeterAnomalies);
router.get("/", protectOperations, anomalyController.getAnomalies);

module.exports = router;
