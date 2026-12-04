const express = require("express");
const router = express.Router();
const meterController = require("../controllers/meterController");
const { protectOperations } = require("../middleware/authMiddleware");

router.get("/", protectOperations, meterController.getMeters);
router.get("/pipeline/status", protectOperations, meterController.getPipelineStatus);
router.get("/health", protectOperations, meterController.getMeterHealth);
router.get("/:meterId", protectOperations, meterController.getMeterById);
router.get("/:meterId/consumption", protectOperations, meterController.getConsumption);

module.exports = router;
