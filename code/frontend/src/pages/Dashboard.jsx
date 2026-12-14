import { lazy, Suspense, useEffect, useState } from "react";
import NetworkOverview from "../components/NetworkOverview";
import { networkWeek, reviewRow } from "../readings/networkWeek";
import RiskDonut from "../charts/RiskDonut";
import GridConsumption, { energy, readingDate } from "../charts/GridConsumption";
import { ErrorState, InlineNotice } from "../components/StateViews";
import { anomalyService, consumptionService, investigationService, meterService } from "../services";
import { DASHBOARD_CACHE_KEY } from "../services/session";
import "./Dashboard.css";

const RegionalRiskMap = lazy(() => import("../components/RegionalRiskMap"));
const numberFormat = new Intl.NumberFormat("en-IN");

const wait = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));

async function retryRequest(request, attempts = 4) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await request();
    } catch (error) {
      lastError = error;
      if (![0, 502, 503, 504].includes(error.status)) throw error;
      if (attempt < attempts - 1) await wait(1500 * 2 ** attempt);
    }
  }
  throw lastError;
}

const count = value => Number.isFinite(value) ? numberFormat.format(value) : "—";

function Metric({ page, title, value, detail, onNavigate }) {
  return (
    <button className="ops-metric" onClick={() => onNavigate(page)}>
      <span>{title}
        <svg aria-hidden="true" viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M3 13 13 3M4 3h9v9" />
        </svg>
      </span>
      <strong>{count(value)}</strong>
      <small>{detail}</small>
    </button>
  );
}

// Saved snapshots stay scoped to the signed-in account. The review list stays in memory.
function savedOverview(owner) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DASHBOARD_CACHE_KEY));
    return owner && saved?.owner === owner && saved?.data?.summary ? saved : null;
  } catch {
    return null;
  }
}

async function loadOverview() {
  const [summary, investigations] = await Promise.allSettled([
    retryRequest(() => anomalyService.getSummary()),
    investigationService.getInvestigations({ status: "all", pageSize: 1 }),
  ]);
  if (summary.status === "rejected") throw summary.reason;

  // The summary already carries region counts based on the same review thresholds.
  const [week, leaders, anomalies] = await Promise.allSettled([
    retryRequest(() => consumptionService.getConsumption({ range: "7D" }), 2),
    retryRequest(() => consumptionService.getConsumptionLeaders({ range: "7D", limit: 8 }), 2),
    retryRequest(() => anomalyService.getAnomalies({ page: 1, pageSize: 5, sort: "severity_desc" }), 2),
  ]);
  const unavailable = [
    [investigations, "investigation counts"], [week, "weekly usage"],
    [leaders, "meter rankings"], [anomalies, "anomaly records"],
  ].filter(([result]) => result.status === "rejected").map(([, label]) => label);

  return {
    summary: summary.value, cases: investigations.value?.statusCounts,
    week: week.value, leaders: leaders.value?.meters, anomalies: anomalies.value,
    unavailable, fetched: new Date().toISOString(),
  };
}

// Fetch the ranked list independently so a slow catalogue cannot block the charts.
async function reviewMeters() {
  const rows = [];
  let page = 1;
  while (true) {
    const result = await meterService.getMeters({ page, pageSize: 200 });
    if (!Array.isArray(result?.meters)) throw new Error("Meter list unavailable");
    rows.push(...result.meters.map(reviewRow));
    if (page >= (result.totalPages ?? 1) || !result.meters.length) return rows;
    page++;
  }
}

function Regions({ regions = {} }) {
  const [map, setMap] = useState(false);
  return (
    <section className="ops-panel">
      <div className="ops-head">
        <h2>Regional coverage</h2>
        <div className="ops-choice" role="group" aria-label="Region display">
          <button aria-pressed={!map} onClick={() => setMap(false)}>List</button>
          <button aria-pressed={map} onClick={() => setMap(true)}>Map</button>
        </div>
      </div>
      {map ? (
        <Suspense fallback={<p>Loading map…</p>}>
          <RegionalRiskMap regionData={regions} />
        </Suspense>
      ) : Object.keys(regions).length ? (
        <ul className="ops-regions">
          {Object.entries(regions).map(([name, region]) => (
            <li key={name}>
              <div><b>{name}</b><span>{count(region.meter_count)} meters</span></div>
              <div className="ops-track" aria-hidden="true">
                {region.meter_count > 0 && <span style={{width:`${100 * region.flagged_count / region.meter_count}%`}}/>}
              </div>
              <div><span>{count(region.flagged_count)} flagged</span><span>{count(region.high_risk_count)} high risk</span></div>
            </li>
          ))}
        </ul>
      ) : <p>Regional counts unavailable.</p>}
    </section>
  );
}

function ObservationList({ anomalies, onNavigate, select }) {
  return (
    <section className="ops-panel">
      <div className="ops-head">
        <h2>Highest severity readings</h2>
        <button className="ops-link" onClick={() => onNavigate("anomalies")}>All anomalies →</button>
      </div>
      {anomalies?.records?.length ? (
        <table className="ops-events">
          <thead><tr><th>Meter</th><th>Recorded</th><th>Severity</th><th>Risk</th></tr></thead>
          <tbody>
            {anomalies.records.map((record, index) => (
              <tr key={`${record.meter_id}-${record.timestamp}-${index}`}>
                <td><button className="ops-link" onClick={() => select(record.meter_id)}>{record.meter_id}</button></td>
                <td>{readingDate(record.timestamp)}</td>
                <td>{record.severity == null ? "—" : Number(record.severity).toFixed(2)}</td>
                <td>{(record.risk_level || "—").replaceAll("_"," ").toLowerCase()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p>{anomalies?.available === false ? "Reading-level details unavailable." : "No anomaly readings to display."}</p>}
    </section>
  );
}

export default function Dashboard({ onSelectMeter, onNavigate, currentUser }) {
  const [data, setData] = useState(null);
  const [queue, setQueue] = useState({});
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const owner = currentUser?.id && `${currentUser.id}:${currentUser.role}`;
  const refresh = () => setRevision(n => n + 1);
  const select = meter_id => onSelectMeter({ meter_id });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    loadOverview().then(result => {
      if (!active) return;
      setData(result);
      setQueue({});
      reviewMeters().then(meters => {
        if (active) setQueue({ meters });
      }).catch(() => {
        if (active) setQueue({ failed: true });
      });
      if (owner) {
        try {
          sessionStorage.setItem(DASHBOARD_CACHE_KEY, JSON.stringify({ owner, data: result }));
        } catch {
          // The dashboard also works with browser storage disabled.
        }
      }
    }).catch(failure => {
      if (!active) return;
      if (failure.status === 401 || failure.status === 403) {
        sessionStorage.removeItem(DASHBOARD_CACHE_KEY);
        setData(null);
      } else {
        setData(previous => previous ?? savedOverview(owner)?.data);
      }
      setQueue({ failed: true });
      setError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [revision, owner]);

  if (!data && loading) return <div className="ops-loading" role="status">Loading meter readings and investigations…</div>;
  if (!data) return <ErrorState title="Dashboard unavailable" message="MeterIQ could not load your readings." onRetry={refresh} />;

  const { summary, cases, leaders, week, anomalies } = data;
  const high = summary.riskDistribution?.high ?? summary.highRiskMeters;
  const review = summary.riskDistribution?.review ?? summary.reviewMeters;
  const normal = summary.riskDistribution?.normal ?? summary.normalMeters;
  const flagged = high != null && review != null ? high + review : summary.flaggedMeters;
  const open = cases?.OPEN != null && cases["IN PROGRESS"] != null
    ? cases.OPEN + cases["IN PROGRESS"] : null;
  const peak = Math.max(0, ...(leaders ?? []).map(m => m.consumption));
  const reasons = summary.topReasons ?? [];
  const analyst = currentUser?.role === "analyst";

  return (
    <div className="ops" aria-busy={loading}>
      {error && <InlineNotice tone="warning" title="Showing saved readings">The dashboard could not refresh. Try again when the service reconnects.</InlineNotice>}
      {!!data.unavailable.length && <InlineNotice tone="warning" title="Partial results">
        Could not load {data.unavailable.join(", ")}. Use Refresh to try again.
      </InlineNotice>}
      <NetworkOverview key={data.fetched} days={networkWeek(week)} meters={queue.meters}
        failed={queue.failed} onSelect={meter => select(meter.id)} analyst={analyst}
        toolbar={<button className="nw-refresh" onClick={refresh} disabled={loading} title="Refresh dashboard">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 4v6h-6M4 20v-6h6M20 10a8.4 8.4 0 0 0-15-3M4 14a8.4 8.4 0 0 0 15 3"/>
          </svg>
          <span>{loading ? "Refreshing…" : "Refresh"}</span>
        </button>} />
      <section className="ops-overview">
        <div className="ops-head">
          <h2>Network totals</h2>
          <span className="ops-sync" aria-live="polite">{error ? "Saved" : "Updated"} <time dateTime={data.fetched}>
            {new Date(data.fetched).toLocaleString("en-IN", {dateStyle:"medium", timeStyle:"short"})}
          </time></span>
        </div>
        <div className="ops-metrics">
          <Metric page="meters" title="Total meters" value={summary.totalMeters}
            detail={summary.regions ? `${Object.keys(summary.regions).length} ${Object.keys(summary.regions).length === 1 ? "region" : "regions"}` : "View all meters"} onNavigate={onNavigate} />
          <Metric page="anomalies" title="Flagged meters" value={flagged}
            detail={high != null ? `${count(high)} high risk` : "Review flags"} onNavigate={onNavigate} />
          <Metric page="investigations" title={analyst ? "My active cases" : "Active cases"} value={open}
            detail={open != null ? `${count(cases["SUBMITTED FOR REVIEW"])} awaiting review` : "Counts unavailable"} onNavigate={onNavigate} />
          <Metric page="data-quality" title="Quality flags" value={summary.totalDataQualityFlags}
            detail="Review data quality" onNavigate={onNavigate} />
        </div>
      </section>
      <div className="ops-columns">
        <GridConsumption key={data.fetched} week={week} totalMeters={summary.totalMeters} onExplore={() => onNavigate("consumption")} />
        <section className="ops-panel ops-distribution">
          <h2>Meter risk</h2>
          <RiskDonut high={high} medium={review} low={normal} />
          <details>
            <summary>How risk is calculated</summary>
            <p>A meter needs review when at least 5% of its readings are high risk. At 10% it enters the high-risk group. Flags require investigation and do not establish theft.</p>
          </details>
        </section>
      </div>
      <div className="ops-columns">
        <ObservationList anomalies={anomalies} onNavigate={onNavigate} select={select} />
        <Regions regions={summary.regions} />
      </div>
      <div className="ops-columns ops-even">
        <section className="ops-panel">
          <div className="ops-head">
            <h2>Highest usage</h2>
            <button className="ops-link" onClick={() => onNavigate("meters")}>All meters →</button>
          </div>
          <p>Latest seven days of recorded consumption</p>
          {leaders?.length ? <ol className="ops-ranking">
            {leaders.map(m => <li key={m.meter_id}>
              <button className="ops-link" onClick={() => select(m.meter_id)}>{m.meter_id}</button>
              <span>{m.region}</span>
              <div className="ops-track" aria-hidden="true"><span style={{width:peak ? `${100 * m.consumption / peak}%` : 0}} /></div>
              <b>{energy(m.consumption)}</b>
            </li>)}
          </ol> : <p>No meter rankings available.</p>}
        </section>
        <section className="ops-panel">
          <h2>Common anomaly indicators</h2>
          <p>{count(summary.totalAnomalyObservations)} flagged readings out of {count(summary.totalObservations)}.
            {summary.averageAnomalyRate != null && ` Average per meter ${(summary.averageAnomalyRate * 100).toFixed(2)}%.`}</p>
          {reasons.length ? <ol className="ops-reasons">
            {reasons.map(item => <li key={item.reason}>
              <span>{item.reason}</span><b>{count(item.meters)} meters</b>
            </li>)}
          </ol> : <p>No indicators available.</p>}
        </section>
      </div>
    </div>
  );
}
