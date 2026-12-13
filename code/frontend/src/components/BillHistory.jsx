import { useState } from "react";
import { Cell, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { billAmount, billDate, billMonth, billStatus, billUsage } from "../services/billFormatting";

const axisMonth = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

function monthlyTotals(bills) {
  const totals = new Map();
  for (const bill of bills) {
    const point = totals.get(bill.month) ?? { usageKwh: 0, amountPaise: 0 };
    point.usageKwh += bill.usageKwh;
    point.amountPaise += bill.amountPaise;
    totals.set(bill.month, point);
  }
  const months = [...totals.keys()].sort();
  const latest = new Date(`${months.at(-1)}-01T00:00:00Z`);
  const first = new Date(latest);
  first.setUTCMonth(first.getUTCMonth() - 11);
  const earliestMonth = months[0] > first.toISOString().slice(0, 7) ? months[0] : first.toISOString().slice(0, 7);
  const cursor = new Date(`${earliestMonth}-01T00:00:00Z`);
  const points = [];
  while (cursor <= latest) {
    const month = cursor.toISOString().slice(0, 7);
    points.push({ month, ...totals.get(month) });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return points;
}

export default function BillHistory({ bills, renderReceipt }) {
  const [cost, setCost] = useState(false);
  const [filter, setFilter] = useState("All");
  const usage = monthlyTotals(bills);
  const metric = cost ? "amountPaise" : "usageKwh";
  const formatValue = cost ? billAmount : billUsage;
  const outstanding = bills.filter(bill => !bill.demoPayment && bill.amountPaise > 0);
  const balance = outstanding.reduce((sum, bill) => sum + bill.amountPaise, 0);
  const current = usage.at(-1);
  const previous = usage.at(-2);
  const visibleBills = filter === "All" ? bills : filter === "Unpaid" ? outstanding : bills.filter(bill => bill.demoPayment);
  const change = previous?.[metric] > 0 ? (current[metric] / previous[metric] - 1) * 100 : null;
  const multipleMeters = new Set(bills.map((bill) => bill.meterId)).size > 1;

  return (
    <div className="bill-overview">
      <section className="balance-panel" aria-labelledby="balance-heading">
        <h2 id="balance-heading">Amount due</h2>
        <strong>{billAmount(balance)}</strong>
        <p>{outstanding.length ? `${outstanding.length} unpaid · ${bills.length} ${bills.length === 1 ? "bill" : "bills"} shown` : "All listed bills settled"}</p>
        <div className="balance-line">
          <span>Latest bill · {billMonth(bills[0].month)}</span>
          <b>{billAmount(bills[0].amountPaise)}</b>
        </div>
        <a href={`#bill-${bills[0].id}`}>View latest bill <span aria-hidden="true">→</span></a>
      </section>
      <section className="card bill-history-panel" aria-labelledby="usage-heading">
        <div className="billing-tools">
          <h2 id="usage-heading">{cost ? "Monthly charges" : "Monthly usage"}</h2>
          <div className="billing-options" role="group" aria-label="Chart measure">
            <button aria-pressed={!cost} onClick={() => setCost(false)}>kWh</button>
            <button aria-pressed={cost} onClick={() => setCost(true)}>Cost (₹)</button>
          </div>
        </div>
        <p aria-live="polite">{billMonth(current.month)} · <b>{formatValue(current[metric])}</b>
          {change !== null && <span className="usage-change">
            {Math.abs(change) < 0.05 ? "About the same as" : `${Math.abs(change).toFixed(1)}% ${change > 0 ? "more" : "less"} than`} {billMonth(previous.month)}
          </span>}
        </p>
        {usage.some(point => point.usageKwh == null) && <p>Gaps indicate months without a bill.</p>}
        <div className="bill-usage-chart" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={usage} margin={{ top: 10, right: 12, bottom: 4, left: 4 }}>
              <CartesianGrid stroke="var(--border-color)" vertical={false} strokeDasharray="4 4" />
              <XAxis axisLine={false} tickLine={false} dataKey="month" tickFormatter={(month) => axisMonth.format(new Date(`${month}-01`))}
                tick={{ fill: "var(--text-secondary)", fontSize: 12 }} minTickGap={6} interval={usage.length <= 5 ? 0 : "preserveStartEnd"} />
              <YAxis axisLine={false} tickLine={false} width={44} tickFormatter={value => cost ? value / 100 : value} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
              <Tooltip isAnimationActive={false} labelFormatter={billMonth} formatter={value => [formatValue(value), cost ? "Charges" : "Usage"]}
                contentStyle={{ backgroundColor: "var(--surface)", color: "var(--text-primary)", borderColor: "var(--border-color)" }}
                itemStyle={{ color: "var(--text-primary)" }} cursor={{ fill: "var(--border-color)", opacity: 0.45 }} />
              <Bar dataKey={metric} maxBarSize={38} radius={[5, 5, 0, 0]} isAnimationActive={false}>
                {usage.map(point => <Cell key={point.month} fill={point === current ? "#174bcc" : "#708ab7"}/>)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card bill-history-panel" aria-labelledby="bill-history-heading">
        <div className="billing-tools">
          <div>
            <h2 id="bill-history-heading" tabIndex={-1}>Bill history</h2>
            <p aria-live="polite">{multipleMeters ? "All meters" : `Meter ${bills[0].meterId}`} · {visibleBills.length} of {bills.length} bills</p>
          </div>
          <div className="billing-options" role="group" aria-label="Filter bill history">
            {["All", "Unpaid", "Paid"].map(option =>
              <button key={option} aria-pressed={option === filter} onClick={() => setFilter(option)}>{option}</button>
            )}
          </div>
        </div>
        {!visibleBills.length && <p>No {filter.toLowerCase()} bills in this history.</p>}
        <div className="table-wrap" hidden={!visibleBills.length}>
          <table className="bill-history-table" aria-labelledby="bill-history-heading">
            <thead>
              <tr>
                <th scope="col">Billing month</th>
                <th scope="col">Meter</th>
                <th scope="col">Usage</th>
                <th scope="col">Total</th>
                <th scope="col">Due date</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {visibleBills.map((bill) => (
                <tr key={bill.id}>
                  <th scope="row"><a href={`#bill-${bill.id}`}>{billMonth(bill.month)}</a></th>
                  <td>{bill.meterId}</td>
                  <td>{billUsage(bill.usageKwh)}</td>
                  <td>{billAmount(bill.amountPaise)}</td>
                  <td>{billDate(bill.dueDate)}</td>
                  <td><span className={bill.demoPayment || !bill.amountPaise ? "bill-state settled" : "bill-state"}>{billStatus(bill)}</span>
                    {bill.demoPayment && renderReceipt?.(bill)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
