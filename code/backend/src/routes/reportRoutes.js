const express = require("express");
const router = express.Router();
const reportController = require("../controllers/reportController");
const { protectOperations } = require("../middleware/authMiddleware");

router.get("/summary", protectOperations, reportController.getSummary);
router.get("/meters.csv", protectOperations, reportController.exportMeters);
router.get("/anomalies.csv", protectOperations, reportController.exportAnomalies);
router.get("/regional.csv", protectOperations, reportController.exportRegional);
router.get(
  "/investigations.csv",
  protectOperations,
  reportController.exportInvestigations
);

module.exports = router;
