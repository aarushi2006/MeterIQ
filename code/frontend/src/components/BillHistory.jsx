import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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

export default function BillHistory({ bills }) {
  const usage = monthlyUsage(bills);
  const multipleMeters = new Set(bills.map((bill) => bill.meterId)).size > 1;

  return (
    <div className="bill-overview">
      <section className="card bill-history-panel" aria-labelledby="usage-heading">
        <h2 id="usage-heading">Monthly electricity usage</h2>
        <p>
          {multipleMeters ? "Total billed usage across your meters." : `Billed usage for meter ${bills[0].meterId}.`}
          {" "}The chart covers up to 12 months. A gap means there was no issued bill for that month.
        </p>
        <div className="bill-usage-chart" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={usage} margin={{ top: 10, right: 12, bottom: 4, left: 4 }}>
              <CartesianGrid stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="month" tickFormatter={(month) => axisMonth.format(new Date(`${month}-01`))}
                tick={{ fill: "var(--text-secondary)", fontSize: 12 }} minTickGap={16} />
              <YAxis width={54} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} unit=" kWh" />
              <Tooltip labelFormatter={billMonth} formatter={(usageKwh) => [billUsage(usageKwh), "Billed usage"]}
                contentStyle={{ backgroundColor: "var(--surface)", color: "var(--text-primary)", borderColor: "var(--border-color)" }}
                itemStyle={{ color: "var(--text-primary)" }} cursor={{ fill: "var(--border-color)", opacity: 0.45 }} />
              <Bar dataKey="usageKwh" fill="#629aff" maxBarSize={52} radius={[5, 5, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card bill-history-panel" aria-labelledby="bill-history-heading">
        <h2 id="bill-history-heading">Bill history</h2>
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
                  <td>{billStatus(bill)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
