import { useEffect, useState } from "react";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { consumptionService } from "../services/consumptionService";

const tick = { fontSize: 11, fill: "#526071" };
const shortNumber = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

export function energy(value) {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  const large = Math.abs(value) >= 1000;
  const amount = large ? value / 1000 : Number(value);
  return amount.toLocaleString("en-IN", { maximumFractionDigits: amount < 1 ? 4 : 2 }) + (large ? " MWh" : " kWh");
}

// Keep the meter's reported wall time consistent across viewer time zones.
export function readingDate(value, withTime = true, year = true) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "numeric", month: "short", ...(year && { year: "numeric" }),
    ...(withTime && { hour: "2-digit", minute: "2-digit", hour12: false }),
    ...(/(Z|[+-]\d\d:\d\d)$/.test(value) && { timeZone: "Asia/Kolkata" }),
  });
}

export default function GridConsumption({ week, totalMeters, onExplore }) {
  const [range, setRange] = useState("7D");
  const [month, setMonth] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (range !== "30D" || month || failed) return;
    let active = true;
    consumptionService.getConsumption({ range: "30D" })
      .then(result => { if (active) setMonth(result); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [range, month, failed]);

  const series = range === "7D" ? week : month;
  const { summary, points = [], bucket } = series ?? {};
  const hourly = bucket !== "day";
  const loading = range === "30D" && !month && !failed;
  const dateLabel = stamp => readingDate(stamp, false, false);
  const ticks = points.filter((point, i) => !i || dateLabel(point.timestamp) !== dateLabel(points[i-1].timestamp))
    .map(point => point.timestamp);

  return (
    <section className="ops-panel ops-energy" aria-labelledby="ops-consumption">
      <div className="ops-head">
        <h2 id="ops-consumption">Electricity usage</h2>
        <div className="ops-choice" role="group" aria-label="Consumption range">
          {["7D","30D"].map(period => (
            <button key={period} aria-pressed={range === period} onClick={() => setRange(period)}>
              {period === "7D" ? "7 days" : "30 days"}
            </button>
          ))}
        </div>
      </div>
      {loading ? <p role="status">Loading recorded usage…</p> : !points.length || !summary ? (
        <p role="status">No readings available for this period.{" "}
          {range === "30D" && failed && <button className="ops-link" onClick={() => setFailed(false)}>Retry</button>}
        </p>
      ) : (
        <>
          <div className="ops-total" aria-live="polite">
            <strong>{energy(summary.total_consumption)}</strong>
            <span>{readingDate(summary.start, false)} – {readingDate(summary.end, false)}</span>
            {summary.meters_included != null && <span>{summary.meters_included} of {totalMeters} meters</span>}
          </div>
          <div className="ops-plot" role="img" aria-label={`${hourly ? "Hourly" : "Daily"} consumption in kWh. Peak hour ${energy(summary.peak_consumption)} at ${readingDate(summary.peak_timestamp)}.`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="ops-energy-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2763ac" stopOpacity={0.21}/>
                    <stop offset="100%" stopColor="#2763ac" stopOpacity={0.015}/>
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#dfe4e9" strokeDasharray="4 4" />
                <XAxis dataKey="timestamp" ticks={ticks} tickFormatter={dateLabel} tick={tick}
                  tickLine={false} axisLine={false} tickMargin={8} minTickGap={12} />
                <YAxis width={46} tickFormatter={n => shortNumber.format(n)} tick={tick}
                  axisLine={false} tickLine={false} />
                <Tooltip isAnimationActive={false} labelFormatter={stamp => readingDate(stamp, hourly)}
                  formatter={v => [energy(v), "Usage"]} contentStyle={{ borderRadius: 10, fontSize: 13 }} />
                <Area type="linear" dataKey="consumption" stroke="#1e569e" strokeWidth={2}
                  isAnimationActive={false} fill="url(#ops-energy-fill)" dot={points.length === 1} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="ops-chart-note">
            <span>{hourly ? "Hourly" : "Daily"} usage (kWh)</span>
            <span>Peak hour <b>{energy(summary.peak_consumption)}</b> · {readingDate(summary.peak_timestamp,true,false)}</span>
          </div>
          <details className="ops-readings">
            <summary>View readings</summary>
            <div tabIndex={0} role="region" aria-label="Consumption readings">
              <table>
                <thead><tr><th scope="col">{hourly ? "Date and hour" : "Date"}</th><th scope="col">Usage (kWh)</th></tr></thead>
                <tbody>{points.map(point => <tr key={point.timestamp}>
                  <td>{readingDate(point.timestamp,hourly)}</td>
                  <td>{point.consumption ?? "—"}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </details>
        </>
      )}
      <button className="ops-link" onClick={onExplore}>Consumption analytics →</button>
    </section>
  );
}
