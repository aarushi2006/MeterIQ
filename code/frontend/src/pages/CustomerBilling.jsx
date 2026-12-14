import "./CustomerBilling.css";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import BillBreakdown from "../components/BillBreakdown";
import { apiClient, downloadFile } from "../services/api";
import { billAmount, billDate, billMonth, billStatus, billUsage } from "../services/billFormatting";

const BillHistory = lazy(() => import("../components/BillHistory"));

const defaultBilling = {
  statement: (signal) => apiClient("/billing/bills", { signal }),
  pay: (id) => apiClient(`/billing/bills/${id}/demo-payment`, { method: "POST" }),
};

function DownloadIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
    </svg>
  );
}

function BillDownloads({ bill, compact = false }) {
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
          {compact ? <><DownloadIcon /> Bill PDF</> : "Download bill PDF"}
        </button>
        {bill.demoPayment && (
          <button type="button" className="secondary" disabled={downloading} onClick={() => download("receipt")}>
            {compact ? <><DownloadIcon /> Receipt PDF</> : "Download demo receipt PDF"}
          </button>
        )}
      </div>
      {downloading && <p role="status">Preparing PDF…</p>}
      {error && <p role="alert" className="customer-billing-error">{error}</p>}
    </>
  );
}

export default function CustomerBilling({ user, onLogout, onSwitchAccount, initialView, billing = defaultBilling }) {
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
      <header className="portal-bar">
        <strong><img src={import.meta.env.BASE_URL + "meter-mark.svg"} alt="" width="36" height="36"/>MeterIQ</strong>
        {onLogout && (
          <div className="customer-billing-account-actions">
            {onSwitchAccount && <button type="button" className="primary" onClick={onSwitchAccount}>Switch account</button>}
            <button type="button" className="secondary" onClick={onLogout}>Sign out</button>
          </div>
        )}
      </header>
      <div className="portal-body">
        <div className="customer-billing-header">
          <h1>{user ? "My electricity bills" : "Sample electricity bills"}</h1>
          <p>{user ? `Signed in as ${user.fullName || user.email}` : "These sample bills belong to a fictional household."}</p>
        </div>

      {(statement?.demoPaymentsEnabled || statement?.bills.some((bill) => bill.demoPaymentAllowed)) && (
        <p className="customer-billing-notice">Demo payments only. No money will be charged.</p>
      )}
      {error && <p className="customer-billing-error" role="alert">{error}</p>}
      {notice && <p className="customer-billing-notice" role="status">{notice}</p>}
      {!statement && !error && <p role="status">Loading your bills…</p>}
      {statement?.bills.length === 0 && <p>No bills have been issued to your account yet.</p>}
      {statement?.bills.length > 0 && (
        <Suspense fallback={<p role="status">Loading bill history…</p>}>
          <BillHistory bills={statement.bills} initialView={initialView}
            renderDownloads={user ? bill => <BillDownloads bill={bill} compact /> : null} />
        </Suspense>
      )}
      {statement && statement.bills.length > 0 && (
        <section className="customer-billing-list" aria-label="Recent monthly bills">
          {statement.bills.map((bill) => (
            <article id={`bill-${bill.id}`} tabIndex={-1} className="card customer-bill" key={bill.id}>
              <a className="bill-return" href="#bill-history-heading">← Back to history</a>
              <h2>{billMonth(bill.month)}</h2>
              <p className="customer-bill-total">{billAmount(bill.amountPaise)}</p>
              <dl>
                <div><dt>Meter</dt><dd>{bill.meterId}</dd></div>
                <div><dt>Usage</dt><dd>{billUsage(bill.usageKwh)}</dd></div>
                <div><dt>Due date</dt><dd>{billDate(bill.dueDate)}</dd></div>
                {bill.issuedAt && <div><dt>Issued</dt><dd>{billDate(bill.issuedAt)}</dd></div>}
                <div><dt>Status</dt><dd>{billStatus(bill)}</dd></div>
              </dl>
              {bill.breakdown && (
                <details>
                  <summary>How this bill was calculated</summary>
                  <BillBreakdown breakdown={bill.breakdown} />
                </details>
              )}
              {bill.demoPayment ? (
                <p className="customer-bill-receipt">Demo receipt <strong>{bill.demoPayment.reference}</strong>{bill.demoPayment.recordedAt && ` · ${billDate(bill.demoPayment.recordedAt)}`}</p>
              ) : confirmation?.id === bill.id ? (
                <div className="customer-bill-confirm">
                  <p>Record a demo payment of {billAmount(bill.amountPaise)}?</p>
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
      {user && <p>For billing questions, give your utility the meter ID and billing month.</p>}
      </div>
    </main>
  );
}
