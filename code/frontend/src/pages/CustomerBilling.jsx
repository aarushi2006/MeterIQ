import { useEffect, useRef, useState } from "react";
import BillBreakdown from "../components/BillBreakdown";
import { apiClient, downloadFile } from "../services/api";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const shortDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });
const monthDate = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const units = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 6 });

function billStatus(bill) {
  if (bill.demoPayment) return "Paid (demo)";
  if (bill.amountPaise === 0) return "No amount due";
  return bill.dueDate < new Date().toISOString().slice(0, 10) ? "Overdue" : "Unpaid";
}

const defaultBilling = {
  statement: (signal) => apiClient("/billing/bills", { signal }),
  pay: (id) => apiClient(`/billing/bills/${id}/demo-payment`, { method: "POST" }),
};

function BillDownloads({ bill }) {
  const request = useRef(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => request.current?.abort(), []);

  async function download(document) {
    const controller = new AbortController();
    request.current = controller;
    setDownloading(true);
    setError("");
    try {
      await downloadFile(`/billing/bills/${encodeURIComponent(bill.id)}/${document}.pdf`, { signal: controller.signal });
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message || "The PDF could not be downloaded.");
    } finally {
      if (!controller.signal.aborted) setDownloading(false);
    }
  }

  return (
    <>
      <div className="customer-billing-account-actions">
        <button type="button" className="secondary" disabled={downloading} onClick={() => download("bill")}>
          Download bill PDF
        </button>
        {bill.demoPayment && (
          <button type="button" className="secondary" disabled={downloading} onClick={() => download("receipt")}>
            Download demo receipt PDF
          </button>
        )}
      </div>
      {downloading && <p role="status">Preparing PDF…</p>}
      {error && <p role="alert" className="customer-billing-error">{error}</p>}
    </>
  );
}

export default function CustomerBilling({ user, onLogout, onSwitchAccount, billing = defaultBilling }) {
  const [statement, setStatement] = useState(null);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const request = new AbortController();
    billing.statement(request.signal)
      .then((data) => { if (!request.signal.aborted) setStatement(data); })
      .catch((failure) => { if (!request.signal.aborted) setError(failure.message); });
    return () => request.abort();
  }, [billing]);

  async function recordDemoPayment() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { bill } = await billing.pay(confirmation.id);
      setStatement((current) => ({
        ...current,
        bills: current.bills.map((item) => item.id === bill.id ? bill : item),
      }));
      setConfirmation(null);
      setNotice(`Demo payment recorded. Receipt ${bill.demoPayment.reference}.`);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="customer-billing">
      <header className="customer-billing-header">
        <div>
          <p className="customer-billing-brand">MeterIQ</p>
          <h1>My electricity bills</h1>
          <p>{user ? `Signed in as ${user.fullName || user.email}` : "Explore with sample household bills."}</p>
        </div>
        {onLogout && (
          <div className="customer-billing-account-actions">
            {onSwitchAccount && <button type="button" className="primary" onClick={onSwitchAccount}>Switch account</button>}
            <button type="button" className="secondary" onClick={onLogout}>Sign out</button>
          </div>
        )}
      </header>

      {(statement?.demoPaymentsEnabled || statement?.bills.some((bill) => bill.demoPaymentAllowed)) && (
        <p className="customer-billing-notice">Demo payments are enabled. This checkout does not charge you or ask for payment details.</p>
      )}
      {error && <p className="customer-billing-error" role="alert">{error}</p>}
      {notice && <p className="customer-billing-notice" role="status">{notice}</p>}
      {!statement && !error && <p role="status">Loading your bills…</p>}
      {statement?.bills.length === 0 && <p>No bills have been issued to your account yet.</p>}
      {statement && statement.bills.length > 0 && (
        <section className="customer-billing-list" aria-label="Recent monthly bills">
          {statement.bills.map((bill) => (
            <article className="card customer-bill" key={bill.id}>
              <h2>{monthDate.format(new Date(`${bill.month}-01`))}</h2>
              <p className="customer-bill-total">{currency.format(bill.amountPaise / 100)}</p>
              <dl>
                <div><dt>Meter</dt><dd>{bill.meterId}</dd></div>
                <div><dt>Usage</dt><dd>{units.format(bill.usageKwh)} kWh</dd></div>
                <div><dt>Due date</dt><dd>{shortDate.format(new Date(bill.dueDate))}</dd></div>
                {bill.issuedAt && <div><dt>Issued</dt><dd>{shortDate.format(new Date(bill.issuedAt))}</dd></div>}
                <div><dt>Status</dt><dd>{billStatus(bill)}</dd></div>
              </dl>
              {bill.breakdown && (
                <details>
                  <summary>How this bill was calculated</summary>
                  <BillBreakdown breakdown={bill.breakdown} />
                </details>
              )}
              {bill.demoPayment ? (
                <p className="customer-bill-receipt">Demo receipt <strong>{bill.demoPayment.reference}</strong>{bill.demoPayment.recordedAt && ` · ${shortDate.format(new Date(bill.demoPayment.recordedAt))}`}</p>
              ) : confirmation?.id === bill.id ? (
                <div className="customer-bill-confirm">
                  <p>Record a demo payment of {currency.format(bill.amountPaise / 100)}?</p>
                  <button className="primary" onClick={recordDemoPayment} disabled={busy}>{busy ? "Recording…" : "Confirm demo payment"}</button>
                  <button className="secondary" onClick={() => setConfirmation(null)} disabled={busy}>Cancel</button>
                </div>
              ) : bill.amountPaise === 0 ? null : (statement.demoPaymentsEnabled || bill.demoPaymentAllowed) ? (
                <button className="primary" onClick={() => setConfirmation(bill)} disabled={busy}>Try demo payment</button>
              ) : (
                <p>Online payments are currently unavailable.</p>
              )}
              {user && <BillDownloads bill={bill} />}
            </article>
          ))}
        </section>
      )}
      {user && <p>Questions about your readings or charges? Contact your MeterIQ Controller and include the meter ID and billing month.</p>}
    </main>
  );
}
