import { ControllerPreview } from "../components/NetworkOverview";
import { hourTotals } from "../readings/eveningSample";
import "./Landing.css";
import { useState } from "react";
import { authService } from "../services/authService";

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
    <section className="mi-timeplot" aria-label="Hourly electricity use on 16 October 2019">
      <div>
        <div className="mi-tag" id="timeCaption">{hour === peakHour ? "Peak hour" : "Hourly usage"}</div>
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

export default function Login({ onLogin, switchingAccount = false }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(!switchingAccount);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const baseUrl = import.meta.env.BASE_URL || "/";
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setError("");
    const fields = event.currentTarget.elements;

    if (!email.trim() || !password) {
      setError("Email and password are required.");
      fields[!email.trim() ? "username" : "password"].focus();
      return;
    }

    if (fields.username.validity.typeMismatch) {
      setError("Enter a valid email address.");
      fields.username.focus();
      return;
    }

    setIsSubmitting(true);

    try {
      const user = await authService.login(
        email.trim(),
        password,
        rememberMe
      );

      onLogin(user);
    } catch (err) {
      setError(err.message || "Login failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const forecast = baseUrl + "ml-preview.html";
  const demo = baseUrl + "billing-demo.html";
  return (
    <div id="overview" className="mi-home">
      <section className="mi-overview" id="story" style={{ backgroundImage: "url(" + baseUrl + "grid-dusk.webp)" }}>
        <div className="mi-width">
          <header className="mi-line">
            <a href="#overview" className="mi-word" aria-label="MeterIQ home">
              <img src={baseUrl + "evening-mark.svg"} width="36" height="31" alt="" />
              MeterIQ
            </a>
            <nav aria-label="Portal navigation">
              <a href="#workspace">Controller preview</a>
              <a href="#capabilities">Behind the data</a>
              <a href="#login-email" className="mi-signin">Sign in <span aria-hidden="true">↗</span></a>
            </nav>
          </header>
          <div className="mi-intro">
            <div className="mi-tag">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 9c0 6-8 13-8 13S4 15 4 9a8 8 0 1 1 16 0Z"/>
                <circle cx="12" cy="9" r="2.7"/>
              </svg>
              Bareilly &amp; Mathura &nbsp; / &nbsp; India
            </div>
            <h1>Power <em>after dark.</em></h1>
            <p>Follow a day of electricity use across 73 household meters. Move along the chart to find the busiest hour.</p>
            <div className="mi-actions">
              <a href="#workspace">Explore the readings <span aria-hidden="true">↓</span></a>
              <a href={forecast}>Explore ML analytics <span aria-hidden="true">↗</span></a>
            </div>
          </div>
          <HourlyUsage />
        </div>
      </section>
      <section id="workspace" tabIndex={-1} aria-label="Controller preview">
        <ControllerPreview />
      </section>
      <section className="mi-width mi-review mi-platform" id="capabilities" aria-labelledby="platform-title">
        <div className="mi-features">
          <h2 id="platform-title">How MeterIQ works</h2>
          <p>The charts show hourly totals for the 73 meters with complete readings from 10 to 16 October 2019. The full dataset contains 19.65 million readings from 84 meters.</p>
          <details open>
            <summary>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4v16h18M6 15l5-6 4 3 6-8m-5 0h5v5" /></svg>
              Demand forecasting
            </summary>
            <p>Compare four methods on a simulated household. Pick a day to see which forecasts catch the peaks in demand.</p>
            <a href={forecast}>Open forecast lab <span aria-hidden="true">↗</span></a>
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
          <a href={demo} className="mi-samples">View sample bills <span aria-hidden="true">↗</span></a>
        </div>
        <section className="mi-access" aria-labelledby="access-title">
          <h2 id="access-title">{switchingAccount ? "Sign in to another account" : "Welcome back"}</h2>
          <p>Access your bills or utility workspace.</p>
          <form onSubmit={handleSubmit} onChange={() => setError("")} noValidate>
            <label htmlFor="login-email">Email</label>
            <div className="mi-field">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <rect x="3" y="5" width="18" height="14" rx="3" />
                <path d="m4 7 8 6 8-6" />
              </svg>
              <input type="email" id="login-email" name="username" autoComplete="username"
                autoFocus={switchingAccount || window.location.hash === "#login-email"}
                placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <label htmlFor="login-password">Password</label>
            <div className="mi-field mi-pass">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <rect x="4" y="10" width="16" height="11" rx="3" />
                <path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3" />
              </svg>
              <input id="login-password" type={showPassword ? "text" : "password"} name="password"
                autoComplete="current-password" placeholder="Enter your password"
                value={password} onChange={e => setPassword(e.target.value)} required />
              <button type="button" aria-controls="login-password" aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword(!showPassword)}>
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M2 12Q12-3 22 12Q12 27 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {showPassword && <path d="M3 3l18 18" />}
                </svg>
              </button>
            </div>
            <div className="mi-pair">
              <label className="mi-check">
                <input type="checkbox" checked={rememberMe} onChange={e => setRememberMe(e.target.checked)} />
                Keep me signed in
              </label>
              <button type="button" aria-expanded={showHelp} aria-controls="account-help"
                onClick={() => setShowHelp(!showHelp)}>Need help?</button>
            </div>
            <p id="account-help" hidden={!showHelp}>Contact your MeterIQ Controller for an account or a password reset.</p>
            {error && <p role="alert">{error}</p>}
            <button className="mi-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Signing in…" : "Sign in to portal"}
              {!isSubmitting && <span aria-hidden="true">→</span>}
            </button>
          </form>
        </section>
      </section>
      <section className="mi-width mi-review" id="evidence" aria-labelledby="evaluation-title">
        <div>
          <h2 id="evaluation-title">How accurate are the forecasts?</h2>
          <p>We tested forecasts in January, June and November 2020. Each forecast predicts energy use for one three-minute interval, up to a day ahead.</p>
          <p>Shorter bars mean smaller errors. The last reading is the baseline for comparison.</p>
          <a href="https://github.com/aarushi2006/MeterIQ/blob/master/ML_BENCHMARKS.md">Read methods and limitations <span aria-hidden="true">↗</span></a>
        </div>
        <ForecastComparison />
      </section>
      <footer className="mi-width mi-line mi-footer">
        <strong className="mi-word"><img src={baseUrl + "evening-mark.svg"} width="29" height="25" alt="" />MeterIQ</strong>
        <p>A student project at Thapar Institute of Engineering &amp; Technology.</p>
        <a href="#overview">Back to top <span aria-hidden="true">↑</span></a>
      </footer>
    </div>
  );
}
