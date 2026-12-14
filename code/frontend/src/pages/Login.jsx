import { lazy, Suspense, useLayoutEffect, useState } from "react";
import SignIn from "./SignIn";
import "./Landing.css";

const UtilityPreview = lazy(() => import("./UtilityPreview"));
const utilitySections = new Set(["#workspace", "#capabilities", "#evidence", "#after-meter-list"]);

const shortcuts = [
  {
    id: "history",
    title: "Bill history",
    detail: "View or download past bills",
    icon: "M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21ZM9 8h6m-6 4h6",
  },
  {
    id: "usage",
    title: "Monthly usage",
    detail: "Compare electricity use and costs",
    icon: "M3 3v18h18M8 16v-5m5 5V5m5 11V8",
  },
  {
    id: "receipts",
    title: "Payment receipts",
    detail: "Find receipts for paid bills",
    icon: "M13 3H5v18h14V9ZM13 3v6h6M8.5 14.5l2.3 2.3 4.7-5",
  },
];

function BillingLinks() {
  return (
    <nav className="mi-billing-links" aria-label="Billing shortcuts">
      {shortcuts.map(({ id, icon, title, detail }) => (
        <a key={id} href={"#login-" + id}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
          <span>{title}<small>{detail}</small></span>
          <span aria-hidden="true">↗</span>
        </a>
      ))}
    </nav>
  );
}

function CustomerHome({ hash }) {
  const baseUrl = import.meta.env.BASE_URL;
  const demo = baseUrl + "billing-demo.html";

  useLayoutEffect(() => {
    if (hash === "#guide") {
      const guide = document.getElementById("guide");
      guide.focus({ preventScroll: true });
      guide.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
      if (hash === "#story") document.getElementById("story").focus({ preventScroll: true });
    }
  }, [hash]);

  return (
    <div id="overview" className="mi-home">
      <section className="mi-overview" id="story" tabIndex={-1} style={{ backgroundImage: "url(" + baseUrl + "grid-dusk.webp)" }}>
        <div className="mi-width">
          <header className="mi-line">
            <a href="#overview" className="mi-word" aria-label="MeterIQ home">
              <img src={baseUrl + "evening-mark.svg"} width="36" height="31" alt="" />
              MeterIQ
            </a>
            <nav aria-label="Portal navigation">
              <a href="#login-email" className="mi-signin">Sign in <span aria-hidden="true">↗</span></a>
            </nav>
          </header>
          <div className="mi-intro">
            <div className="mi-tag">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m3 10 9-7 9 7v11h-7v-7h-4v7H3Z"/>
              </svg>
              Customer portal
            </div>
            <h1>Power <em>after dark.</em></h1>
            <p>Check your electricity use, compare monthly bills and download payment receipts.</p>
            <div className="mi-actions">
              <a href="#login-email">View my bills <span aria-hidden="true">→</span></a>
              <a href="#guide">Bill guide <span aria-hidden="true">↓</span></a>
            </div>
          </div>
          <BillingLinks />
        </div>
      </section>
      <section id="guide" tabIndex={-1} className="mi-width mi-review" aria-labelledby="guide-title">
        <div>
          <h2 id="guide-title">Your bill, explained</h2>
          <p>Choose a month in Bill history to see your usage, charges, due date and payment status.</p>
          <a href={demo}>View sample bills <span aria-hidden="true">↗</span></a>
        </div>
        <div>
          <details>
            <summary>How much electricity did I use?</summary>
            <p>Open Monthly usage and choose kWh. Each bar shows how many units of electricity you used that month. Switch to Cost (₹) to compare charges.</p>
          </details>
          <details>
            <summary>Where can I download a bill or receipt?</summary>
            <p>In Bill history, choose Bill PDF next to the month you need. For a paid bill, choose Receipt PDF to save the payment record.</p>
          </details>
          <details>
            <summary>Will I be charged if I try a payment?</summary>
            <p>No. Payments in MeterIQ are simulated. A receipt records a practice payment only.</p>
          </details>
        </div>
      </section>
      <footer className="mi-width mi-line mi-footer">
        <strong className="mi-word"><img src={baseUrl + "evening-mark.svg"} width="29" height="25" alt="" />MeterIQ</strong>
        <p>Payments are simulated. No money will be charged.</p>
        <a href="#overview">Back to top <span aria-hidden="true">↑</span></a>
      </footer>
    </div>
  );
}

export default function Login({ onLogin }) {
  const [hash, setHash] = useState(() => window.location.hash);
  const shortcut = shortcuts.find(item => hash === "#login-" + item.id);
  const signingIn = Boolean(shortcut) || hash === "#login-email" || hash === "#switch-account";
  const utilities = utilitySections.has(hash);

  useLayoutEffect(() => {
    const followHash = () => setHash(window.location.hash);
    window.addEventListener("hashchange", followHash);
    return () => window.removeEventListener("hashchange", followHash);
  }, []);

  useLayoutEffect(() => {
    const previous = document.title;
    if (signingIn) document.title = "Sign in | MeterIQ";
    if (utilities) document.title = "Controller preview | MeterIQ";
    return () => { document.title = previous; };
  }, [signingIn, utilities]);

  if (signingIn) {
    return (
      <SignIn key={hash} shortcut={shortcut} switchingAccount={hash === "#switch-account"}
        onLogin={user => onLogin(user, shortcut?.id)} />
    );
  }
  if (utilities) {
    return (
      <Suspense fallback={<p role="status">Loading utility preview…</p>}>
        <UtilityPreview hash={hash} />
      </Suspense>
    );
  }
  return <CustomerHome hash={hash} />;
}
