const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });

export default function BillBreakdown({ breakdown }) {
  const { start, end, observations, ratePaise, energyPaise, fixedPaise, taxPaise } = breakdown;
  return (
    <dl className="bill-breakdown">
      <div><dt>Billing period</dt><dd>{date.format(new Date(start))} to {date.format(new Date(end))}</dd></div>
      <div><dt>Meter readings used</dt><dd>{observations.toLocaleString("en-IN")}</dd></div>
      <div><dt>Energy rate</dt><dd>{currency.format(ratePaise / 100)} per kWh</dd></div>
      <div><dt>Energy charge</dt><dd>{currency.format(energyPaise / 100)}</dd></div>
      <div><dt>Fixed charge</dt><dd>{currency.format(fixedPaise / 100)}</dd></div>
      <div><dt>Taxes and duties</dt><dd>{currency.format(taxPaise / 100)}</dd></div>
    </dl>
  );
}
