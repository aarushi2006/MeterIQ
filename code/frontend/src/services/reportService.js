import { apiClient, downloadFile } from "./api";

function query(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "all") {
      search.append(key, value);
    }
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const reportService = {
  async getSummary() {
    return apiClient("/reports/summary");
  },

  async download(type, filters = {}) {
    const routes = {
      meters: "/reports/meters.csv",
      anomalies: "/reports/anomalies.csv",
      regional: "/reports/regional.csv",
      investigations: "/reports/investigations.csv",
    };

    const route = routes[type];
    if (!route) throw new Error(`Unknown report type: ${type}`);

    return downloadFile(`${route}${query(filters)}`);
  },
};
