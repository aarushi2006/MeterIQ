import { useEffect, useRef, useState } from "react";
import { sampleDays, sampleMeters } from "../readings/eveningSample";
import "./NetworkOverview.css";

const clock = hour => String(hour).padStart(2, "0") + ":00";
const fmt = value => value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const kwh = value => Number.isFinite(value) ? fmt(value) + " kWh" : "No reading";
const dayLabel = (date, full = true) => new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
  day: "numeric", month: "short", ...(full && { year: "numeric" }),
});
const sum = values => values.reduce((a, b) => a + (b ?? 0), 0);
const colors = { Bareilly: "#1e569e", Mathura: "#b36920" };
const color = label => colors[label] ?? "#23599f";

function readingsFor(day, city) {
  if (city) return day.readings[city];
  const series = Object.values(day.readings);
  return series[0].map((_, h) => {
    const values = series.map(line => line[h]);
    return values.every(Number.isFinite) ? sum(values) : null;
  });
}

function changeLabel(today, previous) {
  const covered = today.filter(Number.isFinite).length;
  if (covered < 24) return covered + " of 24 hours recorded";
  if (!previous || !previous.every(Number.isFinite) || !sum(previous)) return "";
  const change = (sum(today) / sum(previous) - 1) * 100;
  if (Math.abs(change) < 0.05) return "Same as the previous day";
  return Math.abs(change).toFixed(1) + "% " + (change < 0 ? "below" : "above") + " the previous day";
}

function HourlyChart({ lines, peak }) {
  const [hour, setHour] = useState(peak);
  const plot = useRef(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(plot.current);
    return () => observer.disconnect();
  }, []);

  const height = width < 460 ? 168 : 202;
  const ceiling = Math.max(1, Math.ceil(Math.max(...Object.values(lines).flat()) / 4)) * 4;
  const x = h => 37 + (width - 50) * h / 23;
  const y = value => height - 25 - (height - 42) * value / ceiling;
  const values = Object.entries(lines).map(([name, points]) => name + " " + kwh(points[hour])).join(" · ");
  const interval = clock(hour) + "–" + clock(hour + 1);

  function inspect(event) {
    if (event.pointerType !== "mouse" || event.buttons) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setHour(Math.max(0, Math.min(23, Math.round(23 * (event.clientX - bounds.left) / bounds.width))));
  }

  return (
    <>
      <div className="nw-plot" ref={plot}>
        <svg width="100%" height={height} aria-hidden="true">
          {[0, 1, 2, 3, 4].map(i => {
            const value = ceiling * i / 4;
            return <g key={i}>
              <text x="27" y={y(value) + 4} textAnchor="end">{value}</text>
              <line x1={x(0)} x2={x(23)} y1={y(value)} y2={y(value)} stroke="#e6e9ee" />
            </g>;
          })}
          {[0, 3, 6, 9, 12, 15, 18, 21].filter(h => width >= 460 || h % 6 === 0).map(h =>
            <text key={h} textAnchor="middle" x={x(h)} y={height - 4}>{clock(h)}</text>)}
          <line x1={x(hour)} x2={x(hour)} y1={y(ceiling)} y2={y(0)} stroke="#808b99" strokeDasharray="3 3" />
          {Object.entries(lines).map(([name, points]) => (
            <g key={name} fill={color(name)}>
              <path fill="none" stroke={color(name)} strokeWidth="2.2" strokeLinejoin="round"
                d={points.map((v, h) => v == null ? "" :
                  (points[h - 1] == null ? "M" : "L") + x(h) + " " + y(v)).join(" ")} />
              {points.map((v, h) => v != null && points[h - 1] == null && points[h + 1] == null &&
                <circle key={h} cx={x(h)} cy={y(v)} r="3" />)}
              {points[hour] != null && <circle cx={x(hour)} cy={y(points[hour])} r="4.5" stroke="#fff" strokeWidth="1.8" />}
            </g>
          ))}
        </svg>
        <input type="range" min="0" max="23" aria-label="Inspect hourly readings"
          aria-valuetext={interval + " · " + values} value={hour} onPointerMove={inspect}
          onChange={event => setHour(event.target.valueAsNumber)} />
      </div>
      <div className="nw-selected">
        <b>{interval}</b>
        {Object.entries(lines).map(([name, points]) => <span key={name}>{name} {kwh(points[hour])}</span>)}
      </div>
    </>
  );
}

function Usage({ days, index, city, chooseDay }) {
  const [combined, setCombined] = useState(false);
  const weekly = days.map(day => readingsFor(day, city));
  const today = weekly[index];
  const all = weekly.flat().filter(Number.isFinite);
  const min = Math.min(...all);
  const span = Math.max(...all) - min || 1;
  const day = days[index];
  const canCompare = !city && Object.keys(day.readings).length > 1;
  const lines = city ? { [city]: today } : canCompare && combined ? { Combined: today } : day.readings;

  return (
    <div className="nw-usage">
      <section className="nw-panel">
        <div className="nw-row">
          <h3>Electricity use</h3>
          {canCompare && <div className="nw-pills" role="group" aria-label="Chart series">
            <button aria-pressed={!combined} onClick={() => setCombined(false)}>By city</button>
            <button aria-pressed={combined} onClick={() => setCombined(true)}>Combined</button>
          </div>}
        </div>
        <div className="nw-totals" aria-live="polite">
          <strong>{kwh(sum(today))}</strong><span>{changeLabel(today, weekly[index - 1])}</span>
        </div>
        <div className="nw-legend">
          {Object.entries(lines).map(([name, values]) => (
            <span key={name}><i style={{ background: color(name) }} />{name} · {kwh(sum(values))}</span>
          ))}
        </div>
        <HourlyChart key={day.date + city} lines={lines} peak={today.indexOf(Math.max(...today))} />
      </section>
      <section className="nw-panel">
        <div className="nw-row">
          <h3>Weekly pattern</h3><span className="nw-ramp">Lower <i /> Higher</span>
        </div>
        <p className="nw-sub">Select a day to inspect its hourly readings.</p>
        <div className="nw-heat">
          {weekly.map((values, i) => (
            <button key={days[i].date} aria-pressed={index === i} onClick={() => chooseDay(i)}
              aria-label={dayLabel(days[i].date) + ", " + kwh(sum(values))}>
              {dayLabel(days[i].date, false)}
              <span className="nw-squares">
                {values.map((v, h) => <i key={h} title={clock(h) + " · " + kwh(v)}
                  style={{ background: v == null ? "transparent" : "hsl(215 56% " + (97 - 65 * (v - min) / span) + "%)" }} />)}
              </span>
            </button>
          ))}
        </div>
        <div className="nw-labels" aria-hidden="true">
          {["00", "04", "08", "12", "16", "20"].map(h => <span key={h}>{h}</span>)}
        </div>
      </section>
    </div>
  );
}

function MeterReview({ meters, city, onSelect, preview, failed }) {
  const [query, setQuery] = useState("");
  const [risk, setRisk] = useState("");
  const list = useRef(null);
  useEffect(() => { if (list.current) list.current.scrollTop = 0; }, [query, risk, city]);
  const local = (meters ?? []).filter(m => !city || m.city === city);
  const result = local.filter(m => (!risk || risk === m.risk) && m.id.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (b.share ?? -1) - (a.share ?? -1));
  const high = local.filter(m => m.risk === "High").length;
  return (
    <section className="nw-panel nw-queue">
      <div className="nw-row">
        <h3>Meter review</h3>
        {meters && <span className="nw-flagged">{high} high risk</span>}
      </div>
      <p className="nw-sub">{preview ? "Example meters" : "All dates"} · Ranked by share of high-risk readings across each meter’s history.</p>
      {failed ? <p role="status">Meter list unavailable. Refresh to try again.</p> :
        !meters ? <p role="status">Loading meters…</p> : <>
          <div className="nw-filters">
            <input type="search" aria-label="Find meter ID" placeholder="Find a meter ID" value={query}
              onChange={event => setQuery(event.target.value)} />
            <select aria-label="Risk filter" value={risk} onChange={event => setRisk(event.target.value)}>
              <option value="">All levels</option><option value="High">High risk</option>
              <option>Review</option><option>Normal</option>
            </select>
          </div>
          {result.length > 5 && <a className="nw-skip" href="#after-meter-list">Skip meter list</a>}
          <div className="nw-line nw-head"><span>Meter</span><span>Risk</span><span>Share</span><span /></div>
          <div className="nw-list" ref={list}>
            {result.map(m => (
              <button className="nw-line" key={m.id} onClick={() => onSelect(m)}>
                <span><strong>{m.id}</strong><small>{m.city}</small></span>
                <span className="nw-chip" data-risk={m.risk}>{m.risk}</span>
                <span>{m.share == null ? "—" : m.share.toFixed(1) + "%"}</span>
                <span aria-hidden="true">›</span>
              </button>
            ))}
            {!result.length && <p>No matching meters. Try another ID or filter.</p>}
          </div>
          <p className="nw-foot" id="after-meter-list" tabIndex={-1} aria-live="polite">
            Showing {result.length} of {local.length} meters.{result.length > 0 && " Select a meter for details."}
          </p>
        </>}
    </section>
  );
}

export default function NetworkOverview({ days, meters, onSelect, failed, preview = false, toolbar, analyst }) {
  const [city, setCity] = useState("");
  const [index, setIndex] = useState(days.length - 1);
  const cities = Object.keys(days[0]?.readings ?? {});
  const hasCities = cities.length > 1;
  const Title = preview ? "h2" : "h1";
  return (
    <div className="nw">
      <div className="nw-summary">
        <div>
          <Title>{analyst ? "Investigation overview" : "Consumption overview"}</Title>
          {preview ? <p className="nw-sub">Historical sample · {meters.filter(m => !city || city === m.city).length} meters with complete readings</p>
            : <p className="nw-sub">{hasCities ? "Latest shared week across cities" : "Network readings"}{days.length > 0 &&
              " · " + dayLabel(days[0].date, false) + " – " + dayLabel(days.at(-1).date)}</p>}
        </div>
        <div className="nw-controls">
          {hasCities && <select aria-label="Location" value={city} onChange={e => setCity(e.target.value)}>
            <option value="">{cities.length === 2 ? "Both cities" : "All cities"}</option>
            {cities.map(name => <option key={name}>{name}</option>)}
          </select>}
          {days.length > 0 && <select aria-label="Reading date" value={index} onChange={e => setIndex(+e.target.value)}>
            {days.map((day, i) => <option value={i} key={day.date}>{dayLabel(day.date)}</option>)}
          </select>}
          {toolbar}
        </div>
      </div>
      <div className="nw-layout">
        {days.length ? <Usage days={days} index={index} city={city} chooseDay={setIndex} /> :
          <div className="nw-panel" role="status">No hourly data available. Refresh to try again.</div>}
        <MeterReview city={city} meters={meters} onSelect={onSelect} preview={preview} failed={failed} />
      </div>
    </div>
  );
}

export function ControllerPreview() {
  const dialog = useRef(null);
  const [meter, setMeter] = useState(null);
  function showDetails(item) {
    setMeter(item);
    dialog.current.showModal();
  }
  return (
    <div className="nw-preview">
      <div className="nw-top">
        <div className="nw-frame nw-row">
          <div className="nw-brand">
            <a href="#story"><img alt="" src={import.meta.env.BASE_URL + "evening-mark.svg"} width="36" height="31" />MeterIQ</a>
            <span>Controller preview</span>
          </div>
          <div className="nw-controls">
            <button onClick={() => showDetails(null)}>Data notes</button>
            <a className="nw-back" href="#story">Back to top ↑</a>
          </div>
        </div>
      </div>
      <div className="nw-frame">
        <NetworkOverview days={sampleDays} meters={sampleMeters} preview onSelect={showDetails} />
        <div className="nw-notes">
          <span>Historical sample · 10–16 October 2019 · Local meter time</span>
          <a href="#login-email">Open MeterIQ ↗</a>
        </div>
      </div>
      <dialog ref={dialog} aria-labelledby="nw-detail-title">
        <div className="nw-row">
          <h2 id="nw-detail-title">{meter ? "Example meter " + meter.id : "Data notes"}</h2>
          <form method="dialog"><button className="nw-back">Close</button></form>
        </div>
        {meter ? <>
          <p>{meter.city} · {meter.risk === "High" ? "High risk" : meter.risk}</p>
          <p>In this example, {meter.share.toFixed(1)}% of readings are high risk. Sign in as an operator to inspect real meter records.</p>
        </> : <>
          <p>The chart adds up hourly consumption from 42 meters in Bareilly and 31 in Mathura. Each meter recorded 20 readings per hour throughout this week.</p>
          <p>Meter review uses fictional IDs and scores. The charts show historical city totals. No individual household readings are included.</p>
        </>}
        <p>A meter needs review at 5% high-risk readings and enters the high-risk group at 10%. A flag alone does not establish theft.</p>
      </dialog>
    </div>
  );
}
