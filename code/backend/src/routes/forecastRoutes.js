const express = require("express");
const router = express.Router();
const forecastController = require("../controllers/forecastController");
const { protectOperations } = require("../middleware/authMiddleware");

function byQuery(req, res, next) {
  if (!req.query.meterId) {
    return res.status(400).json({ message: "meterId query parameter is required" });
  }
  req.params.meterId = req.query.meterId;
  return forecastController.getMeterForecast(req, res, next);
}

router.get("/meta", protectOperations, forecastController.getForecastMeta);
router.get("/", protectOperations, byQuery);
router.get("/meters/:meterId", protectOperations, forecastController.getMeterForecast);

module.exports = router;
