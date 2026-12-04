const mlService = require("./mlService");

const isBillingMonth = (value) => typeof value === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value);
const maxBillPaise = 100_000_000;
const intervalsPerDay = 24 * 20;
const dayMs = 86_400_000;
const dateLabel = (date) => date.toISOString().slice(0, 10);
const billingError = (status, message) => Object.assign(new Error(message), { status });

async function readMeter(meterId, range) {
  try {
    return await mlService.fetchFromML(
      `/meters/${encodeURIComponent(meterId)}/consumption`, { ...range, resolution: "daily" }
    );
  } catch (error) {
    if (error.status === 404) throw billingError(422, "No meter readings were found for the requested period.");
    throw billingError(503, "The meter readings service is currently unavailable. Try again later.");
  }
}

async function calculateBill(meterId, input) {
  const { month, dueDate, ratePaise, fixedPaise, taxPaise } = input;
  const validMoney = (value) => Number.isSafeInteger(value) && value >= 0 && value <= maxBillPaise;
  if (!isBillingMonth(month) || typeof dueDate !== "string" ||
      !/^20\d{2}-\d{2}-\d{2}$/.test(dueDate) ||
      ![ratePaise, fixedPaise, taxPaise].every(validMoney)) {
    throw billingError(400, "Enter a billing month, due date, and valid amounts in paise.");
  }

  const first = new Date(`${month}-01T00:00:00Z`);
  const next = new Date(first);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const start = dateLabel(first);
  const end = dateLabel(new Date(next - dayMs));
  const due = new Date(dueDate);
  if (!Number.isFinite(due.getTime()) || dateLabel(due) !== dueDate || dueDate <= end) {
    throw billingError(400, "Enter a valid due date after the billing period.");
  }
  if (next > new Date()) throw billingError(422, "Choose a completed billing month.");

  const { points } = await readMeter(meterId, { start, end });
  if (!Array.isArray(points)) throw billingError(502, "The meter readings service returned invalid data.");
  const expectedDays = (next - first) / dayMs;
  const entries = new Map(points.map((point) => [String(point?.timestamp).slice(0, 10), point]));
  let consumptionMicroKwh = 0;
  let completeDays = 0;
  for (let day = 0; day < expectedDays; day += 1) {
    const point = entries.get(dateLabel(new Date(first.getTime() + day * dayMs)));
    if (point?.interval_count === intervalsPerDay && Number.isFinite(point.consumption) && point.consumption >= 0) {
      completeDays += 1;
      consumptionMicroKwh += Math.round(point.consumption * 1_000_000);
    }
  }
  if (completeDays !== expectedDays || points.length !== entries.size || entries.size !== expectedDays) {
    throw billingError(422, `Only ${completeDays} of ${expectedDays} days have complete readings. No bill was issued.`);
  }
  if (!Number.isSafeInteger(consumptionMicroKwh)) {
    throw billingError(422, "The usage total is outside the supported range.");
  }

  const energyPaise = Number((BigInt(consumptionMicroKwh) * BigInt(ratePaise) + 500_000n) / 1_000_000n);
  const amountPaise = energyPaise + fixedPaise + taxPaise;
  if (!validMoney(amountPaise)) throw billingError(422, "The calculated total is outside the supported range.");
  return {
    meterId, month, dueDate: due, usageKwh: consumptionMicroKwh / 1_000_000, amountPaise,
    breakdown: { start, end, observations: completeDays * intervalsPerDay, ratePaise, energyPaise, fixedPaise, taxPaise },
  };
}

module.exports = { billingError, calculateBill, isBillingMonth, maxBillPaise };
