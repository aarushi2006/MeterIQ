import { Cell, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { billAmount, billDate, billMonth, billStatus, billUsage } from "../services/billFormatting";

const axisMonth = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

function monthlyUsage(bills) {
  const totals = new Map();
  for (const bill of bills) {
    totals.set(bill.month, (totals.get(bill.month) ?? 0) + bill.usageKwh);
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
    points.push({ month, usageKwh: totals.get(month) ?? null });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return points;
}

export default function BillHistory({ bills, renderReceipt }) {
  const usage = monthlyUsage(bills);
  const outstanding = bills.filter(bill => !bill.demoPayment && bill.amountPaise > 0);
  const balance = outstanding.reduce((sum, bill) => sum + bill.amountPaise, 0);
  const current = usage.at(-1);
  const previous = usage.at(-2);
  const multipleMeters = new Set(bills.map((bill) => bill.meterId)).size > 1;

  return (
    <div className="bill-overview">
      <section className="balance-panel" aria-labelledby="balance-heading">
        <h2 id="balance-heading">Outstanding balance</h2>
        <strong>{billAmount(balance)}</strong>
        <p>{outstanding.length ? `${outstanding.length} unpaid ${outstanding.length === 1 ? "bill" : "bills"}` : "No payments due"}</p>
        <svg viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
          {Array.from({length: 24}, (_, i) => (
            <path key={i} d={`M-5 ${65+i*3} C110 ${-60+i*6},200 ${185-i*3},295 ${65-i*2} S400 ${30+i*4},425 25`}
              fill="none" stroke="currentColor" strokeWidth=".9"/>
          ))}
        </svg>
        <a href="#bill-history-heading">Review bills <span aria-hidden="true">↓</span></a>
      </section>
      <section className="card bill-history-panel" aria-labelledby="usage-heading">
        <h2 id="usage-heading">Monthly electricity usage</h2>
        <p>{multipleMeters ? "All meters" : `Meter ${bills[0].meterId}`} · {billMonth(current.month)} · <strong>{billUsage(current.usageKwh)}</strong></p>
        {previous?.usageKwh > 0 && <span className="usage-change">
          {new Intl.NumberFormat("en-IN", {style:"percent", maximumFractionDigits:1, signDisplay:"exceptZero"}).format(current.usageKwh / previous.usageKwh - 1)} vs {billMonth(previous.month)}
        </span>}
        {usage.some(point => point.usageKwh == null) && <p>Gaps indicate months without a bill.</p>}
        <div className="bill-usage-chart" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={usage} margin={{ top: 10, right: 12, bottom: 4, left: 4 }}>
              <CartesianGrid stroke="var(--border-color)" vertical={false} strokeDasharray="4 4" />
              <XAxis axisLine={false} tickLine={false} dataKey="month" tickFormatter={(month) => axisMonth.format(new Date(`${month}-01`))}
                tick={{ fill: "var(--text-secondary)", fontSize: 12 }} minTickGap={6} interval={usage.length <= 5 ? 0 : "preserveStartEnd"} />
              <YAxis axisLine={false} tickLine={false} width={37} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
              <Tooltip labelFormatter={billMonth} formatter={(usageKwh) => [billUsage(usageKwh), "Billed usage"]}
                contentStyle={{ backgroundColor: "var(--surface)", color: "var(--text-primary)", borderColor: "var(--border-color)" }}
                itemStyle={{ color: "var(--text-primary)" }} cursor={{ fill: "var(--border-color)", opacity: 0.45 }} />
              <Bar dataKey="usageKwh" maxBarSize={46} radius={[5, 5, 0, 0]} isAnimationActive={false}>
                {usage.map(point => <Cell key={point.month} fill={point === current ? "#007961" : "#5687a1"}/>)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card bill-history-panel" aria-labelledby="bill-history-heading">
        <h2 id="bill-history-heading" tabIndex={-1}>Bill history</h2>
        <div className="table-wrap">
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
              {bills.map((bill) => (
                <tr key={bill.id}>
                  <th scope="row"><a href={`#bill-${bill.id}`}>{billMonth(bill.month)}</a></th>
                  <td>{bill.meterId}</td>
                  <td>{billUsage(bill.usageKwh)}</td>
                  <td>{billAmount(bill.amountPaise)}</td>
                  <td>{billDate(bill.dueDate)}</td>
                  <td><span className={bill.demoPayment ? "bill-state settled" : "bill-state"}>{billStatus(bill)}</span>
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
