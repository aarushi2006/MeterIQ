import { useState } from "react";
import { createRoot } from "react-dom/client";
import CustomerBilling from "./pages/CustomerBilling";
import "./styles.css";
import "./billingDemo.css";

const bills = [
  { id: "nov", meterId: "HOME-101", month: "2026-11", dueDate: "2026-12-15", usageKwh: 154.5, amountPaise: 118250 },
  { id: "oct", meterId: "HOME-101", month: "2026-10", dueDate: "2026-11-15", usageKwh: 139, amountPaise: 103400 },
  { id: "sep", meterId: "HOME-101", month: "2026-09", dueDate: "2026-10-15", usageKwh: 145.2, amountPaise: 108950 },
];
const storageKey = "meteriq.billing-demo.payments.v1";
let payments = {};
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && typeof saved === "object") payments = saved;
} catch {
  // The demo still works for this page visit when browser storage is unavailable.
}

function savePayments() {
  try { localStorage.setItem(storageKey, JSON.stringify(payments)); } catch {
    // Keep the current demo receipt in memory.
  }
}

const withPayment = (bill) => ({ ...bill, demoPayment: payments[bill.id] ?? null });
const demoBilling = {
  async statement() {
    return { bills: bills.map(withPayment), demoPaymentsEnabled: true };
  },
  async pay(id) {
    const bill = bills.find((item) => item.id === id);
    if (!bill) throw new Error("Sample bill not found.");
    payments[id] ??= {
      reference: `DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      recordedAt: new Date().toISOString(),
    };
    savePayments();
    return { bill: withPayment(bill) };
  },
};

function BillingDemo() {
  const [version, setVersion] = useState(0);

  function reset() {
    payments = {};
    savePayments();
    setVersion((current) => current + 1);
  }

  return (
    <div className="billing-demo">
      <nav className="billing-demo-nav" aria-label="Demo navigation">
        <a href={import.meta.env.BASE_URL + "#login-email"}>Sign in to view my bills →</a>
        <button className="secondary" onClick={reset}>Reset demo bills</button>
      </nav>
      <CustomerBilling key={version} billing={demoBilling} />
      <footer className="billing-demo-footer">
        <a href="https://github.com/aarushi2006/MeterIQ">MeterIQ billing source</a>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<BillingDemo />);
