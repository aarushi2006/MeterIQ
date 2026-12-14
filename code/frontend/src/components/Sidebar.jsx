
import { useEffect, useRef, useState } from "react";
import "./Navigation.css";

function Icon({ name }) {
  const common = {
    "aria-hidden": true,
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  switch (name) {
    case "dashboard":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
        </svg>
      );

    case "meters":
      return (
        <svg {...common}>
          <path d="M4 18a10 10 0 1 1 16 0M8 20h8M12 14l5-6" />
          <circle cx="12" cy="14" r="1.5" />
        </svg>
      );

    case "consumption":
      return (
        <svg {...common}>
          <path d="M3 20h18M5 16v-5M12 16V4M19 16V8" />
        </svg>
      );

    case "anomalies":
      return (
        <svg {...common}>
          <path d="M12 3l9 16H3z" />
          <path d="M12 10v4" />
          <path d="M12 17h.01" />
        </svg>
      );

    case "forecasting":
      return (
        <svg {...common}>
          <path d="M4 19h16" />
          <path d="M7 15l3-5 3 3 4-7" />
          <path d="M17 6h3v3" />
        </svg>
      );

    case "investigations":
      return (
        <svg {...common}>
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M20 20l-4.3-4.3" />
        </svg>
      );

    case "reports":
      return (
        <svg {...common}>
          <path d="M6 3h9l4 4v14H6z" />
          <path d="M14 3v5h5" />
          <path d="M9 13h6" />
          <path d="M9 17h6" />
        </svg>
      );

    case "data-quality":
      return (
        <svg {...common}>
          <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" />
          <path d="M9.5 12l1.8 1.8L15 10" />
        </svg>
      );

    case "settings":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19 12a7 7 0 00-.15-1.45l2-1.55-2-3.46-2.36.95a7 7 0 00-2.5-1.45L13.6 2h-3.2l-.4 2.54a7 7 0 00-2.5 1.45l-2.36-.95-2 3.46 2 1.55A7 7 0 005 12c0 .5.05.98.15 1.45l-2 1.55 2 3.46 2.36-.95c.73.62 1.58 1.1 2.5 1.45l.4 2.54h3.2l.4-2.54a7 7 0 002.5-1.45l2.36.95 2-3.46-2-1.55c.1-.47.15-.95.15-1.45z" />
        </svg>
      );

    case "about":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16v-5" />
          <path d="M12 8h.01" />
        </svg>
      );

    case "meter-health":
      return (
        <svg {...common}>
          <path d="M3 12h4l2-5 4 10 2-5h6" />
        </svg>
      );

    case "user-management":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="4" />
          <path d="M3 21v-2a6 6 0 0112 0v2" />
          <path d="M16 4.5a4 4 0 010 7.5" />
          <path d="M19 15a5 5 0 012 4v2" />
        </svg>
      );

    case "logout":
      return (
        <svg {...common}>
          <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
          <path d="M16 17l5-5-5-5" />
          <path d="M21 12H9" />
        </svg>
      );

    default:
      return null;
  }
}

const ROLE_LABELS = {
  analyst: "Data Analyst",
  supervisor: "Grid Supervisor",
  admin: "Controller",
};

const groups = [
  {
    label: "Operations",
    items: [
      { id: "dashboard", label: "Dashboard" },
      { id: "meters", label: "Meter Management" },
      { id: "meter-health", label: "Meter Health" },
      { id: "anomalies", label: "Anomalies" },
      { id: "investigations", label: "Investigations" },
    ],
  },
  {
    label: "Analytics",
    items: [
      { id: "consumption", label: "Consumption Analytics" },
      { id: "forecasting", label: "Forecasting" },
      { id: "data-quality", label: "Data Quality" },
      { id: "reports", label: "Reports" },
    ],
  },
  {
    label: "Workspace",
    items: [
      { id: "user-management", label: "User Management", adminOnly: true },
      { id: "settings", label: "Settings" },
      { id: "about", label: "About" },
    ],
  },
];

const mobileQuery = "(max-width: 900px)";

export default function Sidebar({
  page, setPage, onLogout, onSwitchAccount, role, user, isMobileOpen, setIsMobileOpen,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia(mobileQuery).matches);
  const drawer = useRef(null);

  useEffect(() => {
    const media = window.matchMedia(mobileQuery);
    function resize() {
      setMobile(media.matches);
      if (!media.matches) setIsMobileOpen(false);
    }
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, [setIsMobileOpen]);

  useEffect(() => {
    const dialog = drawer.current;
    if (!dialog || !isMobileOpen) return;
    dialog.showModal();
    return () => dialog.close();
  }, [mobile, isMobileOpen]);

  const compact = !mobile && collapsed;
  const visibleGroups = role === "supervisor"
    ? [{ label: "Cases", items: [{ id: "investigations", label: "Investigations" }] }]
    : groups;
  const current = page === "meter-detail" ? "meters" : page;
  const roleName = ROLE_LABELS[role] || role || "User";
  const name = user?.fullName?.trim() || roleName;
  const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();

  function navigate(id) {
    setPage(id);
    if (mobile) setIsMobileOpen(false);
  }

  const content = (
    <div className="mi-rail-body">
      <div className="mi-rail-brand">
        <img className="mi-nav-mark" src={import.meta.env.BASE_URL + "evening-mark.svg"} width="36" height="31" alt={compact ? "MeterIQ" : ""} />
        {!compact && <strong>MeterIQ</strong>}
        <button
          type="button"
          className="mi-rail-toggle"
          onClick={() => mobile ? setIsMobileOpen(false) : setCollapsed(!collapsed)}
          title={mobile ? "Close navigation menu" : compact ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={mobile ? "Close navigation menu" : "Toggle Sidebar"}
          aria-expanded={mobile ? undefined : !compact}
          aria-controls="mi-workspace-nav"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            {mobile ? <path d="M6 6l12 12M18 6 6 18" /> : (
              <>
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <path d="M9 4v16" />
                <path d={compact ? "m14 9 3 3-3 3" : "m17 9-3 3 3 3"} />
              </>
            )}
          </svg>
        </button>
      </div>

      <nav id="mi-workspace-nav" aria-label="Workspace navigation">
        {visibleGroups.map(({ label, items }) => (
          <div className="mi-rail-group" key={label} role="group" aria-label={label}>
            {!compact && <span className="mi-rail-label" aria-hidden="true">{label}</span>}
            {items.filter(item => !item.adminOnly || role === "admin").map(item => (
              <button
                type="button"
                key={item.id}
                aria-current={item.id === current ? "page" : undefined}
                aria-label={item.label}
                title={compact ? item.label : undefined}
                onClick={() => navigate(item.id)}
              >
                <span className="mi-rail-icon"><Icon name={item.id} /></span>
                {!compact && item.label}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <div className="mi-rail-foot">
        <div className="mi-rail-person" title={name}>
          <b aria-hidden="true">{initials}</b>
          {!compact && <div><strong>{name}</strong><small>{roleName}</small></div>}
        </div>
        <div className="mi-rail-actions">
          <button type="button" onClick={onSwitchAccount} aria-label="Switch account" title="Switch account">
            <Icon name="user-management" />{!compact && "Switch account"}
          </button>
          <button type="button" onClick={onLogout} aria-label="Logout" title="Logout">
            <Icon name="logout" />{!compact && "Logout"}
          </button>
        </div>
      </div>
    </div>
  );

  if (mobile) {
    return (
      <dialog
        className="mi-rail"
        ref={drawer}
        id="mi-sidebar"
        aria-label="Workspace menu"
        onCancel={() => setIsMobileOpen(false)}
        onClick={event => {
          if (event.target === event.currentTarget) setIsMobileOpen(false);
        }}
      >
        {content}
      </dialog>
    );
  }
  return (
    <aside id="mi-sidebar" className={compact ? "mi-rail mi-compact" : "mi-rail"}>
      {content}
    </aside>
  );
}
