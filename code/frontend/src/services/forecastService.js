import { apiClient } from "./api";

export const forecastService = {
  async getMeta(mode) {
    return apiClient(mode === "backtest" ? "/forecast/meta?mode=backtest" : "/forecast/meta");
  },

  async getForecast(meterId, horizon = 24, start, mode) {
    return apiClient(
      `/forecast?meterId=${encodeURIComponent(meterId)}&horizon=${encodeURIComponent(
        horizon
      )}${start ? `&start=${encodeURIComponent(start)}` : ""}${mode === "backtest" ? "&mode=backtest" : ""}`
    );
  },
};
