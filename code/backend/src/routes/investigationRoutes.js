const express = require("express");
const router = express.Router();
const investigationController = require("../controllers/investigationController");
const { protectOperations, authorize } = require("../middleware/authMiddleware");

router.get("/", protectOperations, investigationController.getInvestigations);
router.get(
  "/analysts",
  protectOperations,
  authorize("supervisor", "admin"),
  investigationController.getEligibleAnalysts
);
router.get("/:id", protectOperations, investigationController.getInvestigation);
router.post(
  "/",
  protectOperations,
  authorize("supervisor", "admin"),
  investigationController.createInvestigation
);
router.patch(
  "/:id/status",
  protectOperations,
  authorize("supervisor", "admin"),
  investigationController.updateStatus
);
router.patch(
  "/:id",
  protectOperations,
  authorize("supervisor", "admin"),
  investigationController.updateStatus
);
router.patch("/:id/progress", protectOperations, investigationController.updateAnalystProgress);
router.post("/:id/notes", protectOperations, investigationController.addNote);

module.exports = router;
