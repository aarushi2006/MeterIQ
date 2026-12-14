import { useEffect, useRef, useState } from "react";
import { API_BASE_URL } from "../services/api";

const pageNames = {
  dashboard: "Dashboard",
  meters: "Meter Management",
  "meter-detail": "Meter Analysis",
  consumption: "Consumption Analytics",
  anomalies: "Anomalies",
  forecasting: "Forecasting",
  investigations: "Investigations",
  reports: "Reports",
  "data-quality": "Data Quality",
  "meter-health": "Meter Health",
  "user-management": "User Management",
  settings: "Settings",
  about: "About",
};

const roleNames = { admin: "Controller", supervisor: "Supervisor", analyst: "Analyst" };

const HEALTH_ENDPOINT = `${API_BASE_URL}/health`;

export default function Header({ page, user, role, onToggleMobileMenu, isMobileOpen, onOpenMeter }) {
  const [system, setSystem] = useState({ state: "checking", label: "Checking API…" });
  const consecutiveFailures = useRef(0);

  useEffect(() => {
    let active = true;

    async function check() {
      try {
        const response = await fetch(HEALTH_ENDPOINT);
        const data = await response.json().catch(() => ({}));
        if (!active) return;
        if (response.ok && data.status === "healthy") {
          consecutiveFailures.current = 0;
          setSystem({ state: "online", label: "All services online" });
        } else {
          const services = data.services || {};
          const down = Object.entries(services)
            .filter(([, value]) => value === "down" || value === "disconnected")
            .map(([key]) => key);
          const wakingMl = down.length === 1 && down[0] === "ml" && [502, 503, 504].includes(data?.ml?.status);
          setSystem({
            state: "degraded",
            label: wakingMl ? "Starting analytics…" : down.length ? `${down.join(", ")} unavailable` : "Service disruption",
          });
        }
      } catch {
        consecutiveFailures.current += 1;
        if (active) setSystem(consecutiveFailures.current >= 3
          ? { state: "offline", label: "Connection temporarily unavailable" }
          : { state: "checking", label: "Reconnecting…" });
      }
    }

    check();
    const timer = window.setInterval(check, 60000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  function openMeter(event) {
    event.preventDefault();
    const field = event.currentTarget.elements.meter;
    const id = field.value.trim().toUpperCase();
    if (!id) {
      field.focus();
      return;
    }
    onOpenMeter(id);
    event.currentTarget.reset();
  }

  const current = pageNames[page] || pageNames.dashboard;
  const roleName = roleNames[role || user?.role] || "MeterIQ";

  return (
    <header className="mi-workbar">
      {onToggleMobileMenu && (
        <button
          type="button"
          className="mi-open-menu"
          onClick={onToggleMobileMenu}
          aria-label="Toggle navigation menu"
          aria-expanded={isMobileOpen}
          aria-controls="mi-sidebar"
          aria-haspopup="dialog"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        </button>
      )}
      <div className="mi-mobile-brand" role="img" aria-label="MeterIQ">
        <img className="mi-nav-mark" src={import.meta.env.BASE_URL + "evening-mark.svg"} width="30" height="26" alt="" />
        <strong>MeterIQ</strong>
      </div>
      <div className="mi-location">
        <span>{roleName}</span>
        <strong>{current}</strong>
      </div>

      {onOpenMeter && (
        <form role="search" className="mi-lookup" onSubmit={openMeter}>
          <input type="search" name="meter" autoComplete="off" required aria-label="Find meter by ID"
            placeholder="Find meter by ID" enterKeyHint="search" />
          <button aria-label="Open meter" title="Open meter" type="submit">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round">
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 6 6" />
            </svg>
          </button>
        </form>
      )}

      <div className="mi-system" data-service={system.state} role="status" title={system.label}>
        <span className="mi-system-name">{system.label}</span>
        <span className="mi-system-short" aria-hidden="true">{system.state}</span>
      </div>
      <div className="mi-today">
        {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
      </div>
    </header>
  );
}
