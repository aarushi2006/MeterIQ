const CustomerBill = require("../models/CustomerBill");
const BillingMeter = require("../models/BillingMeter");
const User = require("../models/User");
const { calculateBill, isBillingMonth } = require("./meterBilling");

function monthsForPlan({ from, through, templateId, meterId }, now) {
  if (![from, through].every(m => typeof m === "string" && isBillingMonth(m)) ||
      from > through || !/^[a-f0-9]{24}$/i.test(templateId) || typeof meterId !== "string" || !meterId.trim()) {
    throw new Error("Invalid automatic billing plan");
  }
  const months = [];
  const cursor = new Date(from + "-01T00:00:00Z");
  const current = now.toISOString().slice(0, 7);
  for (let i = 0; ; i++) {
    const month = cursor.toISOString().slice(0, 7);
    if (month > through) break;
    if (i >= 12) throw new Error("Limit automatic billing to 12 months per plan");
    if (month < current) months.push(month);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return months;
}

// Run against a single explicitly selected, itemized statement. Never update issued bills.
async function generateMonthlyBills(plan, { now = new Date(), preview = false } = {}) {
  const months = monthsForPlan(plan, now);
  const { templateId, meterId, from } = plan;
  const template = await CustomerBill.findOne({ _id: templateId, meterId }).lean();
  if (!template?.breakdown?.start) throw new Error("An itemized bill is required");
  const { customer, breakdown: { ratePaise, fixedPaise, taxPaise } } = template;
  const owner = { meterId, customer };
  const eligible = async () =>
    await BillingMeter.exists({ ...owner, firstMonth: { $lte: from } }) &&
    await User.exists({ _id: customer, role: "customer", isActive: true });
  if (!await eligible()) throw new Error("Check active customer and meter eligibility");
  const results = [];
  for (const month of months) {
    const key = { ...owner, month };
    if (await CustomerBill.exists(key)) {
      results.push({ month, status: "existing" });
      continue;
    }
    const due = new Date(month + "-01T00:00:00Z");
    due.setUTCMonth(due.getUTCMonth() + 1, 15);
    try {
      const bill = await calculateBill(meterId, {
        month, dueDate: due.toISOString().slice(0, 10), ratePaise, fixedPaise, taxPaise,
      });
      if (!preview) {
        if (!await eligible()) throw new Error("Billing assignment changed");
        await CustomerBill.create({ customer, ...bill });
      }
      results.push({ month, status: preview ? "preview" : "issued",
        usageKwh: bill.usageKwh, amountPaise: bill.amountPaise, observations: bill.breakdown.observations });
    } catch (error) {
      // A manual issue or another worker may win the unique customer/month/meter index.
      if (error.code === 11000 && await CustomerBill.exists(key)) {
        results.push({ month, status: "existing" });
      } else if (error.status === 422) {
        results.push({ month, status: "incomplete" });
      } else {
        throw error;
      }
    }
  }
  return results;
}

function startMonthlyBilling(config) {
  if (!config) return;
  const plan = JSON.parse(config);
  monthsForPlan(plan, new Date());
  let busy = false;
  async function run() {
    if (busy) return;
    busy = true;
    try {
      await CustomerBill.init();
      const results = await generateMonthlyBills(plan);
      console.info("Monthly billing", results.map(({ month, status }) => ({ month, status })));
    } catch {
      console.error("Monthly billing failed. Check the plan, assignment and data services before retry.");
    } finally {
      busy = false;
    }
  }
  void run();
  return setInterval(run, 6 * 60 * 60 * 1000).unref();
}

module.exports = { generateMonthlyBills, startMonthlyBilling };
