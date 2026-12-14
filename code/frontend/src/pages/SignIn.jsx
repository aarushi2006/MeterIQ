import { useEffect, useRef, useState } from "react";
import { authService } from "../services/authService";
import "./SignIn.css";

export default function SignIn({ onLogin, switchingAccount, shortcut }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(!switchingAccount);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const pendingLogin = useRef(null);

  // Leaving this screen must not sign someone in after they have gone back.
  useEffect(() => () => pendingLogin.current?.abort(), []);

  const baseUrl = import.meta.env.BASE_URL || "/";
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (pendingLogin.current) return;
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

    const request = new AbortController();
    pendingLogin.current = request;
    setIsSubmitting(true);

    try {
      const user = await authService.login(
        email.trim(),
        password,
        rememberMe,
        request.signal
      );

      if (!request.signal.aborted) onLogin(user);
    } catch (err) {
      if (request.signal.aborted) return;
      setError(err.status === 0 || err.status >= 500
        ? "We couldn’t connect to MeterIQ. Please try again in a moment."
        : err.message || "Couldn’t sign in. Please try again.");
    } finally {
      pendingLogin.current = null;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mi-home mi-portal" id={window.location.hash.slice(1)}>
      <div className="mi-portal-scene" style={{ backgroundImage: "url(" + baseUrl + "grid-dusk.webp)" }}>
        <a className="mi-word" href="#story" aria-label="MeterIQ home">
          <img src={baseUrl + "evening-mark.svg"} width="36" height="31" alt="" />
          MeterIQ
        </a>
        <p>Power <em>after dark.</em></p>
      </div>
      <div className="mi-portal-body">
        <a className="mi-back" href="#story"><span aria-hidden="true">←</span> Back to home</a>
        <section className="mi-access" aria-labelledby="access-title">
          <h1 id="access-title">{switchingAccount ? "Sign in to another account" : "Welcome back"}</h1>
          <p>{shortcut
            ? "Sign in to view your " + shortcut.title.toLowerCase() + "."
            : "Sign in with the email linked to your MeterIQ account."}</p>
          <form onSubmit={handleSubmit} onChange={() => setError("")} noValidate aria-busy={isSubmitting}>
            <label htmlFor="portal-email">Email</label>
            <div className="mi-field">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <rect x="3" y="5" width="18" height="14" rx="3" />
                <path d="m4 7 8 6 8-6" />
              </svg>
              <input type="email" id="portal-email" name="username" autoComplete="username"
                autoFocus readOnly={isSubmitting}
                autoCapitalize="none" spellCheck={false} placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <label htmlFor="login-password">Password</label>
            <div className="mi-field mi-pass">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <rect x="4" y="10" width="16" height="11" rx="3" />
                <path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3" />
              </svg>
              <input id="login-password" type={showPassword ? "text" : "password"} name="password"
                autoComplete="current-password" placeholder="Enter your password" readOnly={isSubmitting}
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
                <input type="checkbox" checked={rememberMe} disabled={isSubmitting} onChange={e => setRememberMe(e.target.checked)} />
                Keep me signed in
              </label>
              <button type="button" aria-expanded={showHelp} aria-controls="account-help"
                onClick={() => setShowHelp(!showHelp)}>Need help?</button>
            </div>
            <p id="account-help" hidden={!showHelp}>Contact your MeterIQ Controller to get an account or reset your password.</p>
            {error && <p role="alert">{error}</p>}
            <button className="mi-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Signing in…" : "Sign in to portal"}
              {!isSubmitting && <span aria-hidden="true">→</span>}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
