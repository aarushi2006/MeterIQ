const { randomUUID } = require("node:crypto");
const express = require("express");
const mongoose = require("mongoose");
const CustomerBill = require("../models/CustomerBill");
const User = require("../models/User");
const { protect, authorize } = require("../middleware/authMiddleware");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
const maxBillPaise = 100_000_000;

function billDetails(bill) {
  return {
    id: String(bill._id),
    meterId: bill.meterId,
    month: bill.month,
    usageKwh: bill.usageKwh,
    amountPaise: bill.amountPaise,
    dueDate: bill.dueDate.toISOString().slice(0, 10),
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
    demoPaymentsEnabled: process.env.BILLING_DEMO_PAYMENTS === "true",
  });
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

  const customer = await User.exists({ _id: customerId, role: "customer", isActive: { $ne: false } });
  if (!customer) return res.status(404).json({ message: "Active customer account not found." });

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

router.post("/bills/:id/demo-payment", authorize("customer"), asyncHandler(async (req, res) => {
  if (process.env.BILLING_DEMO_PAYMENTS !== "true") {
    return res.status(403).json({ message: "Demo payments are disabled." });
  }

  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(404).json({ message: "Bill not found." });
  }
  const ownerBill = { _id: req.params.id, customer: req.user.id };
  // A conditional update makes retries and simultaneous submissions return the same receipt.
  const paid = await CustomerBill.findOneAndUpdate(
    { ...ownerBill, "demoPayment.reference": { $exists: false } },
    { $set: { demoPayment: { reference: `DEMO-${randomUUID()}`, recordedAt: new Date() } } },
    { new: true }
  ).lean();
  const bill = paid ?? await CustomerBill.findOne(ownerBill).lean();
  if (!bill) return res.status(404).json({ message: "Bill not found." });
  return res.json({ bill: billDetails(bill) });
}));

module.exports = router;
