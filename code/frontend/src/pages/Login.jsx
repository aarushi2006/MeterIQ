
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
    setError("");

    if (!email.trim() || !password) {
      setError("Email and password are required.");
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
    <div className="mi-home">
      <div className="mi-sky">

        <header className="mi-line mi-width">
          <a href="#overview" className="mi-word" aria-label="MeterIQ home">
            <svg aria-hidden="true" viewBox="0 0 36 36" width="35" height="35" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinejoin="round">
              <path d="M3 29V9l9 10L22 5v22l5-7h6M3 29h7l6-9"/>
            </svg>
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
              <a href={demo}>Try customer billing <span aria-hidden="true">↗</span></a>
            </div>
            <small>Both previews use sample data. No sign-in required.</small>
            <GridLandscape />
          </section>
          <section className="mi-access" aria-labelledby="access-title">
            <h2 id="access-title">{switchingAccount ? "Sign in to another account" : "Welcome back"}</h2>
            <p>Access your bills or utility workspace.</p>
            <form onSubmit={handleSubmit} noValidate>
              <label htmlFor="login-email">Email</label>
              <input type="email" id="login-email" autoComplete="username" placeholder="name@example.com" value={email} onChange={e=>setEmail(e.target.value)} required />
              <div className="mi-pair">
                <label htmlFor="login-password">Password</label>
                <button type="button" aria-expanded={showHelp} onClick={()=>setShowHelp(!showHelp)}>Need help?</button>
              </div>
              {showHelp && <p role="status">Contact your MeterIQ Controller for an account, password reset or role change.</p>}
              <div className="mi-pass">
                <input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={e=>setPassword(e.target.value)} required/>
                <button type="button" aria-controls="login-password" onClick={()=>setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button>
              </div>
              <label className="mi-check"><input type="checkbox" checked={rememberMe} onChange={e=>setRememberMe(e.target.checked)}/>Keep me signed in on this device</label>
              {error && <p role="alert">{error}</p>}
              <button className="mi-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign In to Portal"} <span aria-hidden="true">→</span></button>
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
