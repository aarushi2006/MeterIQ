const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  meterId: { type: String, required: true, unique: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  firstMonth: { type: String, required: true },
}, { timestamps: true });

module.exports = mongoose.model("BillingMeter", schema);
