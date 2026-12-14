import { useLayoutEffect, useState } from "react";
import { ControllerPreview } from "../components/NetworkOverview";
import { hourTotals } from "../readings/eveningSample";

const peakHour = hourTotals.indexOf(Math.max(...hourTotals));
const clock = hour => String(hour).padStart(2, "0") + ":00";

function HourlyUsage() {
  const [hour, setHour] = useState(peakHour);
  const value = hourTotals[hour].toFixed(2);
  const interval = clock(hour) + "–" + clock(hour + 1);

  function inspectHour(event) {
    // Let the native range input handle dragging, touch and keyboard input.
    if (event.pointerType !== "mouse" || event.buttons) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const index = Math.floor((event.clientX - left) / width * hourTotals.length);
    setHour(Math.min(hourTotals.length - 1, Math.max(0, index)));
  }

  return (
    <section className="mi-timeplot" aria-label="Sample electricity use across 73 meters on 16 October 2019">
      <div>
        <div className="mi-tag" id="timeCaption">{hour === peakHour ? "Sample peak" : "Sample usage"} · 73 meters</div>
        <div className="mi-readout"><span id="heroKwh">{value}</span> <small>kWh</small></div>
        <time id="stamp" dateTime={"2019-10-16T" + clock(hour)}>16 Oct 2019 · {interval}</time>
      </div>
      <div className="mi-timecontrol">
        <div id="bars" aria-hidden="true">
          {hourTotals.map((total, index) => (
            <i key={index} className={index === hour ? "current" : index < hour ? "past" : ""}
              style={{ height: (total / hourTotals[peakHour]) * 100 + "%" }} />
          ))}
        </div>
        <input id="hour" type="range" min="0" max="23" value={hour}
          aria-label="Explore electricity use by hour"
          aria-valuetext={interval + " · " + value + " kWh" + (hour === peakHour ? " · Peak hour" : "")}
          onPointerMove={inspectHour}
          onChange={event => setHour(event.target.valueAsNumber)} />
        <div className="mi-scale" aria-hidden="true">
          {[0, 4, 8, 12, 16, 20, 24].map(tick => <span key={tick}>{clock(tick)}</span>)}
        </div>
      </div>
    </section>
  );
}

// Pooled forecast errors in Wh, from ML_BENCHMARKS.md. Each pair compares
// the last reading with gradient boosting over the same historical intervals.
const benchmark = [
  { lead: "3 min", mae: [2.453, 2.720], rmse: [7.713, 7.430] },
  { lead: "15 min", mae: [5.373, 5.681], rmse: [14.641, 12.816] },
  { lead: "1 hour", mae: [7.901, 7.348], rmse: [19.092, 15.063] },
  { lead: "24 hours", mae: [8.962, 8.545], rmse: [20.150, 16.559] },
];

function ForecastComparison() {
  const [metric, setMetric] = useState("mae");
  const max = Math.max(...benchmark.flatMap(row => row[metric]));

  return (
    <div className="mi-benchmark">
      <div className="mi-metrics" role="group" aria-label="Forecast error metric">
        {["mae", "rmse"].map(key => (
          <button key={key} type="button" aria-pressed={key === metric} onClick={() => setMetric(key)}>
            {key.toUpperCase()}
          </button>
        ))}
      </div>
      <table>
        <caption>{metric === "mae" ? "Mean absolute error" : "Root mean square error"} in Wh</caption>
        <thead>
          <tr>
            <th scope="col">Lead time</th>
            <th scope="col">Last reading</th>
            <th scope="col">Gradient boosting</th>
          </tr>
        </thead>
        <tbody>
          {benchmark.map(row => (
            <tr key={row.lead}>
              <th scope="row">{row.lead}</th>
              {row[metric].map((value, index) => (
                <td key={index}>
                  {value.toFixed(3)}
                  <span className="mi-bar" aria-hidden="true" style={{ "--value": (value / max) * 100 + "%" }} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p aria-live="polite">
        {metric === "mae"
          ? "The last reading had less error at 3 and 15 minutes. Gradient boosting did better at 1 and 24 hours."
          : "This metric gives more weight to large errors. Gradient boosting had less error at all four lead times."}
      </p>
    </div>
  );
}

export default function UtilityPreview({ hash }) {
  const forecast = import.meta.env.BASE_URL + "ml-preview.html";

  // The controller bundle can finish loading after the browser resolves a fragment.
  useLayoutEffect(() => {
    const target = document.getElementById(hash.slice(1));
    target?.focus({ preventScroll: true });
    target?.scrollIntoView();
  }, [hash]);

  return (
    <div className="mi-home">
      <section id="workspace" tabIndex={-1} aria-label="Controller preview">
        <ControllerPreview />
      </section>
      <div className="mi-example-chart">
        <div className="mi-width"><HourlyUsage /></div>
      </div>
      <section className="mi-width mi-review mi-platform" id="capabilities" tabIndex={-1} aria-labelledby="platform-title">
        <div>
          <h2 id="platform-title">How MeterIQ works</h2>
          <p>The charts show hourly totals for the 73 meters with complete readings from 10 to 16 October 2019. The full dataset contains 19.65 million readings from 84 meters.</p>
          <a href={forecast}>Explore ML analytics <span aria-hidden="true">↗</span></a>
        </div>
        <div className="mi-features">
          <details open>
            <summary>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4v16h18M6 15l5-6 4 3 6-8m-5 0h5v5" /></svg>
              Demand forecasting
            </summary>
            <p>Compare four methods on a simulated household. Pick a day to see which forecasts catch the peaks in demand.</p>
            <a href="#evidence">Model results <span aria-hidden="true">↓</span></a>
          </details>
          <details>
            <summary>
              <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7.5"/><path d="m16 16 5 5M6 10h2l2-4 2 8 2-4" /></svg>
              Anomaly review
            </summary>
            <p>Operators can check unusual readings, assign an investigation and record evidence. A flag alone cannot establish theft.</p>
          </details>
          <details>
            <summary>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21ZM9 8h6m-6 4h6" /></svg>
              Customer billing
            </summary>
            <p>Review meter usage, energy charges, fixed fees and taxes. Customers can download statements and paid receipts. Sample payments do not move money.</p>
          </details>
        </div>
      </section>
      <section className="mi-width mi-review" id="evidence" tabIndex={-1} aria-labelledby="evaluation-title">
        <div>
          <h2 id="evaluation-title">How accurate are the forecasts?</h2>
          <p>We tested forecasts in January, June and November 2020. Each forecast predicts energy use for one three-minute interval, up to a day ahead.</p>
          <p>Shorter bars mean smaller errors. The last reading is the baseline for comparison.</p>
          <a href="https://github.com/aarushi2006/MeterIQ/blob/master/ML_BENCHMARKS.md">Read methods and limitations <span aria-hidden="true">↗</span></a>
        </div>
        <ForecastComparison />
      </section>
      <footer className="mi-width mi-line mi-footer">
        <a href="#workspace">Back to top <span aria-hidden="true">↑</span></a>
        <a href="#login-email">Sign in <span aria-hidden="true">↗</span></a>
      </footer>
    </div>
  );
}
