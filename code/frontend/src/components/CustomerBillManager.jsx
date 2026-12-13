import { useEffect, useState } from "react";
import { apiClient } from "../services/api";
import BillBreakdown from "./BillBreakdown";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const rupeeInputs = [
  ["rate", "Energy rate (₹ per kWh)"],
  ["fixed", "Fixed charge (₹)"],
  ["tax", "Taxes and duties (₹)"],
];

function paise(value) {
  const [rupees, fraction = ""] = String(value).split(".");
  return Number(rupees) * 100 + Number(fraction.padEnd(2, "0"));
}

export default function CustomerBillManager({ customer, onClose }) {
  const [meters, setMeters] = useState(null);
  const [bills, setBills] = useState([]);
  const [meterId, setMeterId] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const assignmentUrl = `/billing/customers/${customer.id}/meters`;
  const selectedMeter = meters?.find((meter) => meter.meterId === meterId);

  useEffect(() => {
    const request = new AbortController();
    apiClient(assignmentUrl, { signal: request.signal })
      .then(({ meters: linked, bills: recent }) => {
        if (request.signal.aborted) return;
        setMeters(linked);
        setBills(recent ?? []);
        setMeterId(linked[0]?.meterId ?? "");
      })
      .catch((failure) => { if (!request.signal.aborted) setError(failure.message); });
    return () => request.abort();
  }, [assignmentUrl]);

  async function link(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { newMeter, firstMonth } = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const meter = await apiClient(assignmentUrl, {
        method: "POST", body: JSON.stringify({ meterId: newMeter, firstMonth }),
      });
      setMeters((current) => [...(current ?? []).filter((item) => item.meterId !== meter.meterId), meter]);
      setMeterId(meter.meterId);
      setPreview(null);
      setNotice(`Meter ${meter.meterId} linked from ${meter.firstMonth}.`);
      form.reset();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function extendEligibility(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    setNotice("");
    setPreview(null);
    try {
      const updated = await apiClient(assignmentUrl + "/eligibility", {
        method: "PUT",
        body: JSON.stringify({
          meterId, previous: selectedMeter.firstMonth,
          firstMonth: data.get("earlier"), verified: data.has("verified"),
        }),
      });
      setMeters(current => current.map(m => m.meterId === updated.meterId ? updated : m));
      setNotice(`Meter ${meterId} is eligible from ${updated.firstMonth}. Existing bills are unchanged.`);
      form.reset();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function calculate(event) {
    event.preventDefault();
    const { month, dueDate, rate, fixed, tax } = Object.fromEntries(new FormData(event.currentTarget));
    const input = {
      customerId: customer.id, meterId, month, dueDate,
      ratePaise: paise(rate), fixedPaise: paise(fixed), taxPaise: paise(tax),
    };
    await runCalculation(input);
  }

  async function runCalculation(input, approvedPreview) {
    setBusy(true);
    setError("");
    setNotice("");
    setPreview(null);
    try {
      const result = await apiClient("/billing/bills/from-meter", {
        method: "POST", body: JSON.stringify({ ...input, approvedPreview }),
      });
      if (approvedPreview) {
        if (result.bill.amountPaise > 0) setBills((current) => [result.bill, ...current]);
        setNotice(`Bill issued to ${customer.fullName}. It is visible in their account.`);
      } else {
        setPreview({ ...result, input });
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function setDemoPaymentAccess(bill) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiClient(`/billing/customers/${customer.id}/bills/${bill.id}/demo-payment-access`, {
        method: "PUT", body: JSON.stringify({ enabled: !bill.demoPaymentAllowed }),
      });
      setBills((current) => current.map((item) => item.id === bill.id ? result.bill : item));
      setNotice(result.bill.demoPaymentAllowed ? "Demo payment enabled for this bill." : "Demo payment access removed from this bill.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card billing-manager" aria-label="Customer bill manager">
      <div className="billing-manager-heading">
        <h2>Billing for {customer.fullName}</h2>
        <button type="button" className="secondary" onClick={onClose} disabled={busy}>Close</button>
      </div>
      <p>Verify the meter belongs to this customer for the indicated period before linking it. Use the applicable billing rates and taxes.</p>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!meters && !error && <p role="status">Loading linked meters…</p>}
      <form className="billing-manager-form" onSubmit={link}>
        <label>Meter ID<input name="newMeter" required maxLength={100} /></label>
        <label>First eligible month<input name="firstMonth" type="month" required /></label>
        <button className="secondary" disabled={busy}>Link meter</button>
      </form>
      {selectedMeter && (
        <form className="billing-manager-form" key={meterId} onSubmit={calculate} onChange={() => setPreview(null)}>
          <label>Linked meter
            <select disabled={busy} value={meterId} onChange={(event) => setMeterId(event.target.value)}>
              {meters.map((meter) => <option key={meter.meterId}>{meter.meterId}</option>)}
            </select>
          </label>
          <label>Billing month<input name="month" type="month" min={selectedMeter.firstMonth} required /></label>
          <label>Due date<input name="dueDate" type="date" required /></label>
          {rupeeInputs.map(([name, label]) => (
            <label key={name}>{label}<input name={name} inputMode="decimal" pattern="[0-9]{1,7}([.][0-9]{1,2})?" required /></label>
          ))}
          <button className="primary" disabled={busy}>{busy ? "Working…" : "Preview bill"}</button>
        </form>
      )}
      {selectedMeter && (
        <details key={meterId + selectedMeter.firstMonth}>
          <summary>Extend billing eligibility for {meterId} · currently from {selectedMeter.firstMonth}</summary>
          <form className="billing-manager-form" onSubmit={extendEligibility}>
            <label>Earlier start month<input name="earlier" type="month" required /></label>
            <label><input type="checkbox" name="verified" required /> I verified this meter belonged to {customer.fullName} for the earlier period.</label>
            <button className="secondary" disabled={busy}>Extend eligibility</button>
          </form>
        </details>
      )}
      {bills.length > 0 && (
        <div>
          <h3>Issued bills</h3>
          <ul>
            {bills.map((bill) => (
              <li key={bill.id}>
                {bill.month} · {bill.meterId} · {currency.format(bill.amountPaise / 100)}{" "}
                {bill.demoPayment ? "Paid (demo)" : (
                  <button className="secondary" onClick={() => setDemoPaymentAccess(bill)} disabled={busy}>
                    {bill.demoPaymentAllowed ? "Disable demo payment" : "Enable demo payment"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {preview && (
        <div>
          <h3>Statement preview</h3>
          <p>{preview.statement.usageKwh.toLocaleString("en-IN", { maximumFractionDigits: 6 })} kWh · {currency.format(preview.statement.amountPaise / 100)} total</p>
          <BillBreakdown breakdown={preview.statement.breakdown} />
          <button className="primary" onClick={() => runCalculation(preview.input, preview.preview)} disabled={busy}>Issue bill</button>
        </div>
      )}
    </section>
  );
}
