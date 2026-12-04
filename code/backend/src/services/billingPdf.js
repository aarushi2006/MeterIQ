const { buffer } = require("node:stream/consumers");
const { PDFDocument } = require("pdfkit");

const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 6 });
const currency = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dayFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const date = (value) => dayFormat.format(new Date(value));
const money = (paise) => `INR ${currency.format(paise / 100)}`;

async function renderBillingPdf(bill, kind) {
  const isReceipt = kind === "receipt";
  const title = isReceipt ? "Demo payment receipt" : "Monthly electricity bill";
  const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: `MeterIQ | ${title}` } });
  const width = doc.page.width - 96;
  const ink = "#17253B";
  const muted = "#405470";
  const accent = "#2354A0";

  function row(label, value) {
    const y = doc.y;
    const leftWidth = 152;
    const rightWidth = width - leftWidth;
    doc.font("Helvetica").fontSize(10).fillColor(muted).text(label, 48, y, { width: leftWidth });
    const labelEnd = doc.y;
    doc.font("Helvetica").fillColor(ink).text(String(value), 48 + leftWidth, y, { width: rightWidth });
    doc.y = Math.max(labelEnd, doc.y) + 7;
  }

  function section(label) {
    const y = doc.y + 7;
    doc.strokeColor("#CFD9E8").moveTo(48, y).lineTo(48 + width, y).stroke();
    doc.font("Helvetica-Bold").fontSize(12).fillColor(ink).text(label, 48, y + 14);
    doc.moveDown(0.55);
  }

  doc.font("Helvetica-Bold").fontSize(13).fillColor(accent).text("MeterIQ");
  doc.moveDown(0.6);
  doc.fontSize(27).fillColor(ink).text(title);
  doc.font("Helvetica").fontSize(13).fillColor(muted).text(monthFormat.format(new Date(`${bill.month}-01`)));
  doc.moveDown(0.9);

  row("Meter ID", bill.meterId);
  row("Statement reference", bill.id);

  if (isReceipt) {
    row("Receipt reference", bill.demoPayment.reference);
    if (bill.demoPayment.recordedAt) row("Recorded (UTC)", date(bill.demoPayment.recordedAt));
    row("Status", "Paid (demo)");
  } else {
    row("Meter usage", `${number.format(bill.usageKwh)} kWh`);
    if (bill.issuedAt) row("Issued (UTC)", date(bill.issuedAt));
    row("Due date", date(bill.dueDate));
    row("Status", bill.demoPayment ? "Paid (demo)" : bill.amountPaise === 0 ? "No amount due" : "Unpaid");
    if (bill.breakdown) {
      const charges = bill.breakdown;
      section("How the bill was calculated");
      row("Billing period", `${date(charges.start)} to ${date(charges.end)}`);
      row("Readings used", number.format(charges.observations));
      row("Energy rate", `${money(charges.ratePaise)} per kWh`);
      row("Energy charge", money(charges.energyPaise));
      row("Fixed charge", money(charges.fixedPaise));
      row("Taxes and duties", money(charges.taxPaise));
    }
  }

  section(isReceipt ? "Simulated payment amount" : "Statement total");
  doc.font("Helvetica-Bold").fontSize(22).fillColor(accent).text(money(bill.amountPaise), 48, doc.y);
  if (isReceipt || bill.demoPayment) {
    doc.moveDown(0.8);
    doc.font("Helvetica").fontSize(10).fillColor(muted)
      .text("Demo payment only. No money was charged.", 48, doc.y);
  }

  const output = buffer(doc);
  doc.end();
  return output;
}

module.exports = { renderBillingPdf };
