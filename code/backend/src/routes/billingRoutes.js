const { createHash, randomUUID } = require("node:crypto");
const express = require("express");
const mongoose = require("mongoose");
const BillingMeter = require("../models/BillingMeter");
const Meter = require("../models/Meter");
const { billingError, calculateBill, isBillingMonth, maxBillPaise } = require("../services/meterBilling");
const { renderBillingPdf } = require("../services/billingPdf");
const CustomerBill = require("../models/CustomerBill");
const User = require("../models/User");
const { protect, authorize } = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
const demoPaymentsEnabled = () => process.env.BILLING_DEMO_PAYMENTS === "true";

function billDetails(bill) {
  return {
    id: String(bill._id),
    meterId: bill.meterId,
    month: bill.month,
    usageKwh: bill.usageKwh,
    amountPaise: bill.amountPaise,
    dueDate: bill.dueDate.toISOString().slice(0, 10),
    ...(bill.breakdown?.start && { breakdown: bill.breakdown }),
    ...(bill.createdAt && { issuedAt: bill.createdAt.toISOString() }),
    demoPaymentAllowed: bill.demoPaymentAllowed === true,
    demoPayment: bill.demoPayment?.reference ? bill.demoPayment : null,
  };
}

router.use(protect);
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.get("/bills", authorize("customer"), asyncHandler(async (req, res) => {
  const bills = await CustomerBill.find({ customer: req.user.id })
    .sort({ month: -1, meterId: 1 })
    .limit(24)
    .lean();
  res.json({
    bills: bills.map(billDetails),
    demoPaymentsEnabled: demoPaymentsEnabled(),
  });
}));

router.get("/bills/:id/:document(bill|receipt).pdf", authorize("customer"), asyncHandler(async (req, res) => {
  const { id, document } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) throw billingError(404, "Bill not found.");
  const bill = await CustomerBill.findOne({ _id: id, customer: req.user.id }).lean();
  if (!bill) throw billingError(404, "Bill not found.");
  if (document === "receipt" && !bill.demoPayment?.reference) {
    throw billingError(404, "No demo payment receipt is available for this bill.");
  }
  const pdf = await renderBillingPdf(billDetails(bill), document);
  const meter = bill.meterId.replace(/[^a-z0-9_-]+/gi, "-");
  res.attachment(`meteriq-${document}-${bill.month}-${meter}.pdf`).send(pdf);
}));

const activeCustomer = (customerId) => User.exists({ _id: customerId, role: "customer", isActive: { $ne: false } });
const meterIdFrom = (value) => typeof value === "string" ? value.trim() : "";

router.get("/customers/:customerId/meters", authorize("admin"), asyncHandler(async (req, res) => {
  const { customerId } = req.params;
  if (!mongoose.isObjectIdOrHexString(customerId)) throw billingError(400, "Invalid customer account.");
  const [meters, bills] = await Promise.all([
    BillingMeter.find({ customer: customerId }).sort({ meterId: 1 }).select("meterId firstMonth -_id").lean(),
    CustomerBill.find({ customer: customerId, amountPaise: { $gt: 0 } }).sort({ month: -1, meterId: 1 }).limit(24).lean(),
  ]);
  res.json({ meters, bills: bills.map(billDetails) });
}));

router.post("/customers/:customerId/meters", authorize("admin"), asyncHandler(async (req, res) => {
  const { customerId } = req.params;
  const { firstMonth } = req.body || {};
  const meterId = meterIdFrom(req.body?.meterId);
  if (!mongoose.isObjectIdOrHexString(customerId) || !meterId || meterId.length > 100 || !isBillingMonth(firstMonth)) {
    throw billingError(400, "Enter a valid customer, meter ID, and first eligible billing month.");
  }
  if (!await activeCustomer(customerId)) throw billingError(404, "Active customer account not found.");
  if (!await Meter.exists({ meter_id: meterId })) {
    throw billingError(404, "Meter not found in the catalogue. Open the Meters page to refresh it and check the ID.");
  }
  try {
    await BillingMeter.create({ customer: customerId, meterId, firstMonth });
    res.status(201).json({ meterId, firstMonth });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await BillingMeter.findOne({ meterId }).lean();
    if (String(existing?.customer) === customerId && existing.firstMonth === firstMonth) {
      return res.json({ meterId, firstMonth });
    }
    throw billingError(409, "This meter already has a billing assignment.");
  }
}));

// Extend a verified assignment only. This cannot transfer a meter or rewrite statements.
router.put("/customers/:customerId/meters/eligibility", authorize("admin"), asyncHandler(async (req, res) => {
  const { customerId } = req.params;
  const { meterId, previous, firstMonth, verified } = req.body || {};
  if (!mongoose.isObjectIdOrHexString(customerId) || !meterIdFrom(meterId) || verified !== true ||
      ![previous, firstMonth].every(m => typeof m === "string" && isBillingMonth(m)) || firstMonth >= previous) {
    throw billingError(400, "Verify ownership and select an earlier eligible month.");
  }
  if (!await activeCustomer(customerId)) throw billingError(404, "Active customer account not found.");
  if (await CustomerBill.exists({ meterId, customer: { $ne: customerId }, month: { $gte: firstMonth, $lt: previous } })) {
    throw billingError(409, "Another account has a statement in this period.");
  }
  const updated = await BillingMeter.findOneAndUpdate(
    { customer: customerId, meterId, firstMonth: previous },
    {
      $set: { firstMonth },
      $push: { eligibilityChanges: { from: previous, to: firstMonth, changedBy: req.user.id, changedAt: new Date() } },
    },
    { new: true }
  ).select("meterId firstMonth -_id").lean();
  if (!updated) throw billingError(409, "Check the linked meter and refresh its start month.");
  res.json(updated);
}));

router.post("/bills/from-meter", authorize("admin"), asyncHandler(async (req, res) => {
  const input = req.body || {};
  const { customerId, month, approvedPreview } = input;
  const meterId = meterIdFrom(input.meterId);
  if (!mongoose.isObjectIdOrHexString(customerId) || !meterId || !isBillingMonth(month)) {
    throw billingError(400, "Choose a customer, linked meter, and valid billing month.");
  }
  if (!await activeCustomer(customerId)) throw billingError(404, "Active customer account not found.");
  const assignment = await BillingMeter.findOne({ meterId, customer: customerId }).lean();
  if (!assignment || month < assignment.firstMonth) {
    throw billingError(422, "This meter is not linked to this customer for the selected month.");
  }
  const calculation = await calculateBill(meterId, input);
  const preview = createHash("sha256").update(JSON.stringify({ customerId, calculation })).digest("hex");
  if (approvedPreview === undefined) {
    const existing = await CustomerBill.exists({ customer: customerId, meterId, month });
    if (existing) throw billingError(409, "A statement has already been issued for this meter and month.");
    return res.json({ preview, statement: { ...calculation, dueDate: input.dueDate } });
  }
  if (approvedPreview !== preview) throw billingError(409, "The statement changed. Preview it again before issuing.");
  try {
    const bill = await CustomerBill.create({ customer: customerId, ...calculation });
    return res.status(201).json({ bill: billDetails(bill) });
  } catch (error) {
    if (error.code !== 11000) throw error;
    throw billingError(409, "A statement has already been issued for this meter and month.");
  }
}));

router.post("/bills", authorize("admin"), asyncHandler(async (req, res) => {
  const { customerId, meterId, month, dueDate, usageKwh, amountPaise } = req.body || {};
  const date = typeof dueDate === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(dueDate)
    ? new Date(dueDate)
    : null;
  const validDate = date && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === dueDate;
  if (!mongoose.isObjectIdOrHexString(customerId) || typeof meterId !== "string" ||
      !meterId.trim() || meterId.trim().length > 100 || typeof month !== "string" ||
      !/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) || !validDate ||
      !Number.isFinite(usageKwh) || usageKwh < 0 ||
      !Number.isSafeInteger(amountPaise) || amountPaise < 1 || amountPaise > maxBillPaise) {
    return res.status(400).json({ message: "Provide a customer, meter, billing month (YYYY-MM), due date (YYYY-MM-DD), usage in kWh, and a valid amount in paise." });
  }

  const customer = await activeCustomer(customerId);
  if (!customer) return res.status(404).json({ message: "Active customer account not found." });

  if (await BillingMeter.exists({ meterId: meterId.trim() })) {
    throw billingError(422, "Use the meter readings workflow to issue a bill for a linked meter.");
  }
  try {
    const bill = await CustomerBill.create({
      customer: customerId, meterId: meterId.trim(), month, dueDate: date, usageKwh, amountPaise,
    });
    return res.status(201).json({ bill: billDetails(bill) });
  } catch (error) {
    if (error.code !== 11000) throw error;
    return res.status(409).json({ message: "This meter already has a bill for the month on that account." });
  }
}));

router.put("/customers/:customerId/bills/:id/demo-payment-access", authorize("admin"), asyncHandler(async (req, res) => {
  const { customerId, id } = req.params;
  const { enabled } = req.body || {};
  if (![customerId, id].every((value) => mongoose.isObjectIdOrHexString(value)) || typeof enabled !== "boolean") {
    throw billingError(400, "Choose a customer, bill, and valid demo payment setting.");
  }
  if (!await activeCustomer(customerId)) throw billingError(404, "Active customer account not found.");
  const bill = await CustomerBill.findOneAndUpdate(
    { _id: id, customer: customerId, amountPaise: { $gt: 0 } },
    { $set: { demoPaymentAllowed: enabled } },
    { new: true }
  ).lean();
  if (!bill) throw billingError(404, "Bill not found.");
  res.json({ bill: billDetails(bill) });
}));

router.post("/bills/:id/demo-payment", authorize("customer"), asyncHandler(async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(404).json({ message: "Bill not found." });
  }
  const ownerBill = { _id: req.params.id, customer: req.user.id };
  const allowedBill = demoPaymentsEnabled() ? ownerBill : { ...ownerBill, demoPaymentAllowed: true };
  // A conditional update makes retries and simultaneous submissions return the same receipt.
  const paid = await CustomerBill.findOneAndUpdate(
    { ...allowedBill, amountPaise: { $gt: 0 }, "demoPayment.reference": { $exists: false } },
    { $set: { demoPayment: { reference: `DEMO-${randomUUID()}`, recordedAt: new Date() } } },
    { new: true }
  ).lean();
  const bill = paid ?? await CustomerBill.findOne(ownerBill).lean();
  if (!bill) return res.status(404).json({ message: "Bill not found." });
  if (bill.amountPaise === 0) throw billingError(422, "There is no amount due on this bill.");
  if (!bill.demoPayment?.reference) throw billingError(403, "Demo payments are disabled for this bill.");
  return res.json({ bill: billDetails(bill) });
}));

module.exports = router;
