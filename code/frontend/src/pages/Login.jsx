
import GridLandscape from "../components/GridLandscape";
import "./Landing.css";
import { useState } from "react";
import { authService } from "../services/authService";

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
    <div className={switchingAccount ? "mi-home mi-switch" : "mi-home"}>
      <div className="mi-sky">

        <header className="mi-line mi-width">
          <a href="#overview" className="mi-word" aria-label="MeterIQ home">
            <img src={baseUrl + "meter-mark.svg"} width="39" height="39" alt=""/>
            MeterIQ
          </a>
          <nav aria-label="Portal navigation">
            <a href="#capabilities">Platform</a>
            <a href="#evidence">Model evaluation</a>
            <a href="#login-email">Sign in <span aria-hidden="true">↗</span></a>
          </nav>
        </header>
        <div className="mi-width mi-hero" id="overview">
          <section className="mi-intro">
            <p className="mi-tag">Smart meter analytics</p>
            <h1>From meter readings<br/>to grid decisions.</h1>
            <p>Forecast electricity demand, investigate unusual usage and explain every charge on a customer’s bill.</p>
            <div className="mi-actions">
              <a href={forecast}>Explore ML analytics <span aria-hidden="true">↗</span></a>
              <a href={demo}>View sample bills <span aria-hidden="true">↗</span></a>
            </div>
            <small>Both previews use sample data. No sign-in required.</small>
            <GridLandscape />
          </section>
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
        </div>
      </div>
      <section className="mi-width mi-review" id="capabilities">
        <div>
          <p className="mi-tag">Platform</p>
          <h2>How MeterIQ works</h2>
          <p>A research project from Thapar Institute of Engineering &amp; Technology. The analysis uses historical electricity readings from Mathura and Bareilly.</p>
        </div>
        <div>
          <details open>
            <summary>Demand forecasting</summary>
            <p>Compare four forecasting methods on a simulated household. Change the day and see where the prediction misses a peak.</p>
            <a href={forecast}>Open forecast lab ↗</a>
          </details>
          <details>
            <summary>Anomaly review</summary>
            <p>Operators can flag unusual consumption, assign an investigation and record the evidence. A flag calls for human review. It does not establish theft.</p>
          </details>
          <details>
            <summary>Customer billing</summary>
            <p>Review meter usage, energy charges, fixed fees and taxes. Customers can download statements and paid receipts. Sample payments do not move money.</p>
            <a href={demo}>Try customer billing with sample bills ↗</a>
          </details>
        </div>
      </section>
      <section className="mi-width mi-review" id="evidence">
        <div><p className="mi-tag">Model evaluation</p><h2>What the data shows</h2>
          <p>Three historical test windows in 2020. Each forecast predicts one three-minute interval at the stated lead time.</p>
          <a href="https://github.com/aarushi2006/MeterIQ/blob/master/ML_BENCHMARKS.md">Read methods and limitations ↗</a>
        </div>
        <div>
          <table><caption>Mean absolute error in Wh · lower is better</caption>
            <thead><tr><th scope="col">Lead time</th><th scope="col">Last reading</th><th scope="col">Gradient boosting</th></tr></thead>
            <tbody>{[["3 min","2.453","2.720"],["15 min","5.373","5.681"],["1 hour","7.901","7.348"],["24 hours","8.962","8.545"]].map(([lead,last,boost])=>
              <tr key={lead}><th scope="row">{lead}</th><td>{last}</td><td>{boost}</td></tr>)}</tbody>
          </table>
          <p>The last reading gave smaller average errors at short horizons. Gradient boosting performed better at one hour and one day.</p>
        </div>
      </section>
      <footer className="mi-width mi-line"><strong>MeterIQ</strong><a href="#overview">Back to top ↑</a></footer>
    </div>
  );
}
