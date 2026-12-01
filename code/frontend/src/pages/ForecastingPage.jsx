import { useCallback, useEffect, useMemo, useState } from "react";
import CardHeader from "../components/CardHeader";
import Stat from "../components/Stat";
import {
  ForecastComparisonChart,
  ForecastErrorChart,
  computeForecastSummary,
} from "../charts/ForecastChart";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../components/StateViews";
import { forecastService } from "../services/forecastService";

function formatNumber(value, digits = 0) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return digits
    ? number.toLocaleString("en-IN", { maximumFractionDigits: digits })
    : new Intl.NumberFormat("en-IN").format(number);
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const shortTimeFormatter = new Intl.DateTimeFormat("en-IN", {day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"});

function shortTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value || "");
  return shortTimeFormatter.format(date);
}

export default function ForecastingPage() {
  const [mode, setMode] = useState("backtest");
  const [meterId, setMeterId] = useState("");
  return (
    <>
      <div className="select-wrap">
        <label htmlFor="forecast-view">Forecast view</label>
        <select id="forecast-view" value={mode} onChange={(event) => setMode(event.target.value)}>
          <option value="backtest">Historical actual vs predicted</option>
          <option value="forward">Seven-day forecast</option>
        </select>
      </div>
      <ForecastView key={mode} mode={mode} meterId={meterId} setMeterId={setMeterId} />
    </>
  );
}

function ForecastView({ mode, meterId, setMeterId }) {
  const [meta, setMeta] = useState(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState(null);

  const [horizon, setHorizon] = useState(mode === "backtest" ? 1 : 24);
  const [weekStart, setWeekStart] = useState("");
  const [inspectDay, setInspectDay] = useState("");
  const [inspectTime, setInspectTime] = useState("");
  const [dayOffset, setDayOffset] = useState(0);
  const [hourSlot, setHourSlot] = useState("all");

  const [forecast, setForecast] = useState(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const loadMeta = useCallback(async () => {
    setMetaLoading(true);
    setMetaError(null);
    try {
      const data = await forecastService.getMeta(mode);
      if (data.available && data.mode !== mode) throw new Error("This forecast view is currently unavailable.");
      setMeta(data);
      if (data.available && data.meters?.length) {
        setMeterId((current) => data.meters.includes(current) ? current : data.meters[0]);
      }
      if (data.horizons?.length) {
        setHorizon((current) =>
          data.horizons.includes(current) ? current : data.horizons[data.horizons.length - 1]
        );
      }
    } catch (error) {
      setMetaError(error.message || "Unable to load forecasts.");
    } finally {
      setMetaLoading(false);
    }
  }, [mode, setMeterId]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const selectedCoverage = meta?.meterCoverage?.[meterId] || meta?.coverage;
  const forwardStart = useMemo(() => {
    if (meta?.mode !== "forward" || !selectedCoverage?.start) return undefined;
    const date = new Date(selectedCoverage.start);
    if (Number.isNaN(date.getTime())) return undefined;
    date.setDate(date.getDate() + Number(dayOffset));
    date.setHours(hourSlot === "all" ? 0 : Number(hourSlot), 0, 0, 0);
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:00:00`;
  }, [meta?.mode, selectedCoverage?.start, dayOffset, hourSlot]);

  const historicalWeek = mode === "backtest" && horizon === 168;
  const dates = meta?.historicalDates?.[meterId] || [];
  const startDate = dates.includes(weekStart) ? weekStart : dates[0];
  const requestStart = historicalWeek && startDate ? startDate + "T00:00:00" : forwardStart;
  const requestedHorizon = meta?.mode === "forward" && hourSlot !== "all" ? 1 : horizon;
  const forecastDays = useMemo(() => {
    if (!selectedCoverage?.start) return [];
    const first = new Date(selectedCoverage.start);
    if (Number.isNaN(first.getTime())) return [];
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(first);
      date.setDate(date.getDate() + index);
      return { value: index, label: index === 0 ? `Next day · ${formatDateTime(date)}` : `Day ${index + 1} · ${formatDateTime(date)}` };
    });
  }, [selectedCoverage?.start]);

  useEffect(() => {
    if (!meta?.available || !meterId) {
      setForecast(null);
      return;
    }

    let active = true;
    setForecast(null);
    setForecastLoading(true);
    setForecastError(null);

    forecastService
      .getForecast(meterId, requestedHorizon, requestStart, mode)
      .then((data) => {
        if (data.mode !== mode) throw new Error("The selected forecast view is unavailable.");
        if (active) setForecast(data);
      })
      .catch((error) => {
        if (active) {
          setForecast(null);
          setForecastError(error.message || "Unable to load the forecast.");
        }
      })
      .finally(() => {
        if (active) setForecastLoading(false);
      });

    return () => {
      active = false;
    };
  }, [meta?.available, meterId, requestedHorizon, requestStart, reloadKey, mode]);

  const pointsByDay = useMemo(() => {
    const groups = new Map();
    if (historicalWeek) {
      for (const point of forecast?.points || []) {
        const day = point.timestamp.slice(0, 10);
        if (!groups.has(day)) groups.set(day, []);
        groups.get(day).push(point);
      }
    }
    return groups;
  }, [forecast, historicalWeek]);
  const selectedDay = pointsByDay.has(inspectDay) ? inspectDay : [...pointsByDay.keys()][0];
  const readings = pointsByDay.get(selectedDay) || [];
  const reading = readings.find(point => point.timestamp === inspectTime) || readings[0];
  const chartData = useMemo(
    () =>
      (forecast?.points || []).map((point) => ({
        time: shortTime(point.timestamp),
        actual: point.actual === null || point.actual === undefined ? null : Number(point.actual),
        predicted: Number(point.predicted),
        baseline: Number(point.baseline),
      })),
    [forecast]
  );

  const chartSummary = useMemo(() => computeForecastSummary(chartData), [chartData]);

  if (metaLoading) {
    return <LoadingState label="Loading forecasts…" />;
  }

  if (metaError) {
    return (
      <ErrorState
        title="Forecasting service unavailable"
        message={metaError}
        onRetry={loadMeta}
      />
    );
  }

  return (
    <>
      <section className="page-header">
        <div className="page-header-title">
          <h1>Load Forecasting</h1>
          <p>
            {meta?.mode === "forward"
              ? "Hourly estimates for the seven days after the meter’s last reading."
              : "Compare each recorded meter reading with the prediction for the same three-minute interval. The grey line shows consumption at the same time one week earlier."}
          </p>
        </div>
      </section>

      {meta?.available && (
        <section className="filter-card">
          <div className="filter-grid">
            <div className="select-wrap">
              <label htmlFor="forecast-meter">Meter</label>
              <select
                id="forecast-meter"
                value={meterId}
                onChange={(event) => {
                  setMeterId(event.target.value);
                  setWeekStart("");
                  setInspectDay("");
                  setInspectTime("");
                  setDayOffset(0);
                  setHourSlot("all");
                }}
              >
                {(meta.meters || []).map((meter) => (
                  <option key={meter} value={meter}>{meter}</option>
                ))}
              </select>
            </div>

            {meta.mode === "forward" ? (
              <div className="select-wrap">
                <label htmlFor="forecast-day">Forecast day</label>
                <select id="forecast-day" value={dayOffset} onChange={(event) => setDayOffset(Number(event.target.value))}>
                  {forecastDays.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}
                </select>
              </div>
            ) : null}

            {meta.mode === "forward" && (
              <div className="select-wrap">
                <label htmlFor="forecast-hour">Time slot</label>
                <select id="forecast-hour" value={hourSlot} onChange={(event) => setHourSlot(event.target.value)}>
                  <option value="all">All hours (daily profile)</option>
                  {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{String(hour).padStart(2, "0")}:00</option>)}
                </select>
              </div>
            )}

            {meta.mode !== "forward" && <div className="select-wrap">
              <label htmlFor="forecast-horizon">Comparison window</label>
              <select id="forecast-horizon" value={horizon} onChange={(event) => setHorizon(Number(event.target.value))}>
                {(meta.horizons || [1]).map((hours) => <option key={hours} value={hours}>{hours === 168 ? "7 days" : hours + (hours === 1 ? " hour" : " hours")}</option>)}
              </select>
            </div>}

            {historicalWeek && dates.length > 0 && <div className="select-wrap">
              <label htmlFor="historical-start">Week starting</label>
              <select id="historical-start" value={startDate} onChange={event => setWeekStart(event.target.value)}>
                {dates.map(date => <option key={date}>{date}</option>)}
              </select>
            </div>}
          </div>
        </section>
      )}

      {!meta?.available ? (
        <article className="card">
          <EmptyState
            title="No forecast data available"
            message="Forecasts are unavailable for this view."
          />
        </article>
      ) : forecastError ? (
        <ErrorState
          title="Forecast unavailable for this selection"
          message={forecastError}
          onRetry={() => setReloadKey((current) => current + 1)}
        />
      ) : forecastLoading && !forecast ? (
        <LoadingState label={`Loading ${requestedHorizon}-hour forecast view…`} />
      ) : forecast ? (
        <>
          {historicalWeek && reading && <section className="filter-card" aria-label="Inspect historical reading">
            <h3>Inspect a reading</h3>
            <div className="filter-grid">
              <div className="select-wrap">
                <label htmlFor="reading-day">Reading date</label>
                <select id="reading-day" value={selectedDay} onChange={event => setInspectDay(event.target.value)}>
                  {[...pointsByDay.keys()].map(day => <option key={day}>{day}</option>)}
                </select>
              </div>
              <div className="select-wrap">
                <label htmlFor="reading-time">Reading time</label>
                <select id="reading-time" value={reading.timestamp} onChange={event => setInspectTime(event.target.value)}>
                  {readings.map(point => <option key={point.timestamp} value={point.timestamp}>{point.timestamp.slice(11, 16)}</option>)}
                </select>
              </div>
            </div>
            <div className="filter-summary-row" aria-live="polite">
              <span>Actual <strong>{reading.actual == null ? "—" : formatNumber(reading.actual, 4) + " kWh"}</strong></span>
              <span>Predicted <strong>{formatNumber(reading.predicted, 4)} kWh</strong></span>
              <span>Actual minus predicted <strong>{reading.actual == null ? "—" : formatNumber(reading.actual - reading.predicted, 4) + " kWh"}</strong></span>
            </div>
          </section>}
          <section className="stats kpi-grid-4">
            <Stat
              icon="🔮"
              label="Selected period"
              value={chartSummary.range}
              sub={`${formatNumber(chartData.length)} ${forecast.mode === "forward" ? "hourly estimates" : "readings"}`}
            />
            <Stat
              icon="📈"
              label="Predicted peak"
              value={chartSummary.peak}
            />
            <Stat
              icon="📊"
              label="Average prediction"
              value={chartSummary.average}
            />
            <Stat
              icon="🎯"
              label={forecast.mode === "forward" ? "Validation MAE" : "Largest deviation"}
              value={forecast.mode === "forward" ? formatNumber(forecast.metrics?.validation_mae, 4) : chartSummary.maxDeviation}
              sub={forecast.mode === "forward" ? "Error on recent held-out hours" : "Actual minus predicted, where an actual exists"}
            />
          </section>

          <article className="card">
            <CardHeader
              title={`${forecast.mode === "forward" ? "Next-load forecast" : "Actual vs predicted"} · ${forecast.meter_id}`}
              text={forecast.unit || "kWh"}
              right={forecastLoading ? <span className="muted-text">Refreshing…</span> : null}
            />
            {chartData.length ? (
              <>
                <ForecastComparisonChart data={chartData} height={320} />
                <ForecastErrorChart data={chartData} height={150} />
              </>
            ) : (
              <EmptyState
                title="No forecast points"
                message="Choose another meter or time window."
              />
            )}
          </article>

        </>
      ) : (
        <article className="card">
          <CardHeader title="Forecast output" text="Select a meter and horizon" />
          <EmptyState
            title="Select a meter"
            message="Choose a meter to view its forecast."
          />
        </article>
      )}
    </>
  );
}
