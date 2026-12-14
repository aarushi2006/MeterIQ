const express = require("express");
const router = express.Router();
const investigationController = require("../controllers/investigationController");
const { protect, authorize } = require("../middleware/authMiddleware");

// Supervisors manage cases without access to the underlying meter readings.
router.use(protect, authorize("analyst", "supervisor", "admin"));
router.get("/", investigationController.getInvestigations);
router.get(
  "/analysts",
  authorize("supervisor", "admin"),
  investigationController.getEligibleAnalysts
);
router.get("/:id", investigationController.getInvestigation);
router.post(
  "/",
  authorize("supervisor", "admin"),
  investigationController.createInvestigation
);
router.patch(
  "/:id/status",
  authorize("supervisor", "admin"),
  investigationController.updateStatus
);
router.patch(
  "/:id",
  authorize("supervisor", "admin"),
  investigationController.updateStatus
);
router.patch("/:id/progress", investigationController.updateAnalystProgress);
router.post("/:id/notes", investigationController.addNote);

module.exports = router;
