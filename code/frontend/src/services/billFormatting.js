const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const shortDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });
const monthDate = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const units = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 6 });

export const billAmount = (amountPaise) => currency.format(amountPaise / 100);
export const billDate = (date) => shortDate.format(new Date(date));
export const billMonth = (month) => monthDate.format(new Date(`${month}-01`));
export const billUsage = (usageKwh) => `${units.format(usageKwh)} kWh`;

export function billStatus(bill) {
  if (bill.demoPayment) return "Paid (demo)";
  if (bill.amountPaise === 0) return "No amount due";
  return bill.dueDate < new Date().toISOString().slice(0, 10) ? "Overdue" : "Unpaid";
}
