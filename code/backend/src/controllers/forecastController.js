const mlService = require("../services/mlService");
const asyncHandler = require("../utils/asyncHandler");

exports.getMeterForecast = asyncHandler(async (req, res) => {
  const { meterId } = req.params;
  const { horizon = 24, start, mode } = req.query;
  const data = await mlService.fetchFromML(
    `/meters/${encodeURIComponent(meterId)}/forecast`,
    { horizon, start, mode }
  );
  res.json(data);
});

exports.getForecastMeta = asyncHandler(async (req, res) => {
  const data = await mlService.fetchFromML("/forecast/meta", { mode: req.query.mode });
  res.json(data);
});
