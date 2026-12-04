const mongoose = require("mongoose");

const CustomerBill = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  meterId: { type: String, required: true, trim: true, maxlength: 100 },
  month: { type: String, required: true, match: /^20\d{2}-(0[1-9]|1[0-2])$/ },
  dueDate: { type: Date, required: true },
  usageKwh: { type: Number, required: true, min: 0 },
  amountPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  breakdown: {
    _id: false,
    start: String,
    end: String,
    observations: Number,
    ratePaise: Number,
    energyPaise: Number,
    fixedPaise: Number,
    taxPaise: Number,
  },
  demoPaymentAllowed: { type: Boolean, default: false },
  demoPayment: {
    _id: false,
    reference: String,
    recordedAt: Date,
  },
}, { timestamps: true });

CustomerBill.index({ customer: 1, month: -1, meterId: 1 }, { unique: true });

module.exports = mongoose.model("CustomerBill", CustomerBill);
