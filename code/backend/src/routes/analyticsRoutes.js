const express = require("express");
const router = express.Router();
const analyticsController = require("../controllers/analyticsController");
const { protectOperations } = require("../middleware/authMiddleware");

router.get("/consumption", protectOperations, analyticsController.getConsumptionAnalytics);
router.get("/consumption-leaders", protectOperations, analyticsController.getConsumptionLeaders);
router.get("/diurnal", protectOperations, analyticsController.getDiurnalPatterns);
router.get("/regional", protectOperations, analyticsController.getRegionalStats);
router.get("/data-quality", protectOperations, analyticsController.getDataQuality);

module.exports = router;
