// Keep the API's wall-clock labels intact in browsers outside the meter time zone.
function calendarDays(groups) {
  const days = new Map();
  for (const [name, points] of Object.entries(groups)) {
    for (const point of points ?? []) {
      const parts = /^(\d{4}-\d\d-\d\d)[T ](\d\d):/.exec(point.timestamp);
      if (!parts || +parts[2] > 23 || !Number.isFinite(point.consumption)) continue;
      const [, date, hour] = parts;
      if (!days.has(date)) days.set(date, { date, readings: {} });
      const { readings } = days.get(date);
      readings[name] ??= Array(24).fill(null);
      readings[name][+hour] = point.consumption;
    }
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function networkWeek(week) {
  const groups = week?.city_week;
  if (groups && Object.keys(groups).length > 1) {
    const dates = calendarDays(groups);
    if (dates.length === 7 && dates.every(day =>
      Object.keys(groups).every(city => day.readings[city]?.every(Number.isFinite)))) {
      return dates;
    }
  }
  // Older services and fleets lacking a comparable week provide only network totals.
  // A rolling 7D window can straddle eight calendar dates. Drop the leading partial day.
  if (!week || week.bucket !== "hour") return [];
  return calendarDays({ Network: week.points }).slice(-7);
}

const riskNames = { HIGH_RISK: "High", REVIEW: "Review", NORMAL: "Normal" };
export function reviewRow(meter) {
  const { meter_id: id, region: city, high_risk_count: high, total_observations: total } = meter;
  const share = total > 0 && Number.isFinite(high) ? 100 * high / total : null;
  return { id, city, share, risk: riskNames[meter.risk_level] ?? "Unknown" };
}
