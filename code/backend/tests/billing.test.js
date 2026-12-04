require("dotenv").config();

const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const app = require("../src/app");
const User = require("../src/models/User");
const Bill = require("../src/models/CustomerBill");
const BillingMeter = require("../src/models/BillingMeter");
const Meter = require("../src/models/Meter");
const mlService = require("../src/services/mlService");

describe("MeterIQ customer billing", function () {
  const jobs = {};
  let bill;
  const sample = { meterId: "HOME-101", month: "2026-11", dueDate: "2026-12-15", usageKwh: 154.5, amountPaise: 118250 };
  const savedFlag = process.env.BILLING_DEMO_PAYMENTS;
  const withToken = (action, account) => action.set("Authorization", `Bearer ${jobs[account].token}`);
  const issue = (body) => withToken(request(app).post("/api/billing/bills"), "admin").send(body);
  const pay = (id, account) => withToken(request(app).post(`/api/billing/bills/${id}/demo-payment`), account);

  before(async function () {
    const uri = process.env.MONGODB_TEST_URI;
    if (!uri) throw new Error("MONGODB_TEST_URI is required.");
    function databaseIdentity(value) {
      const parsed = new URL(value);
      return `${parsed.host}${parsed.pathname}`;
    }
    if (process.env.MONGODB_URI && databaseIdentity(uri) === databaseIdentity(process.env.MONGODB_URI)) {
      throw new Error("Unsafe test configuration: production database detected.");
    }
    await mongoose.connect(uri);
    await Promise.all([Bill.init(), BillingMeter.init(), Meter.init()]);
  });

  after(async function () {
    if (savedFlag === undefined) delete process.env.BILLING_DEMO_PAYMENTS;
    else process.env.BILLING_DEMO_PAYMENTS = savedFlag;
    await mongoose.connection.close();
  });

  beforeEach(async function () {
    await Bill.deleteMany({});
    await BillingMeter.deleteMany({});
    await Meter.deleteMany({});
    await User.deleteMany({});
    process.env.BILLING_DEMO_PAYMENTS = "true";
    for (const [account, role] of [["admin", "admin"], ["customer", "customer"], ["neighbour", "customer"]]) {
      const user = await User.create({
        fullName: account, email: `${account}@example.test`, password: "fixture-password", role,
      });
      jobs[account] = { id: String(user.id), token: jwt.sign({ id: user.id }, process.env.JWT_SECRET) };
    }
    const response = await issue({ ...sample, customerId: jobs.customer.id });
    assert.equal(response.status, 201);
    bill = response.body.bill;
  });

  it("returns only the signed-in customer's bills and disables response caching", async function () {
    const route = "/api/billing/bills";
    assert.equal((await request(app).get(route)).status, 401);
    assert.equal((await withToken(request(app).get(route), "admin")).status, 403);
    const owner = await withToken(request(app).get(route), "customer");
    assert.equal(owner.status, 200);
    assert.equal(owner.headers["cache-control"], "no-store");
    assert.equal(owner.body.bills.length, 1);
    assert.equal(owner.body.bills[0].amountPaise, sample.amountPaise);
    assert.equal(owner.body.bills[0].demoPayment, null);
    const neighbour = await withToken(request(app).get(route), "neighbour");
    assert.deepEqual(neighbour.body.bills, []);
  });

  it("keeps customers out of staff routes and blocks issuing their own bill", async function () {
    for (const route of ["/meters", "/anomalies", "/forecast/meta", "/analytics/consumption", "/investigations", "/reports/summary"]) {
      const response = await withToken(request(app).get(`/api${route}`), "customer");
      assert.equal(response.status, 403, route);
    }
    assert.equal((await withToken(request(app).post("/api/billing/bills"), "customer")
      .send({ ...sample, customerId: jobs.customer.id })).status, 403);
  });

  it("validates amounts and dates and refuses duplicate monthly bills", async function () {
    assert.equal((await issue({ ...sample, customerId: jobs.customer.id })).status, 409);
    assert.equal((await issue({ ...sample, customerId: jobs.customer.id, amountPaise: 20.1 })).status, 400);
    assert.equal((await issue({ ...sample, customerId: jobs.customer.id, dueDate: "2026-02-30" })).status, 400);
  });

  it("blocks cross-account payment and returns the same demo receipt for retries", async function () {
    assert.equal((await pay(bill.id, "neighbour")).status, 404);
    const [first, retry] = await Promise.all([pay(bill.id, "customer"), pay(bill.id, "customer")]);
    assert.equal(first.status, 200);
    assert.equal(retry.status, 200);
    assert.match(first.body.bill.demoPayment.reference, /^DEMO-/);
    assert.deepEqual(first.body.bill.demoPayment, retry.body.bill.demoPayment);
    assert.equal(first.body.bill.amountPaise, sample.amountPaise);
  });

  it("disables demo payments unless explicitly enabled", async function () {
    delete process.env.BILLING_DEMO_PAYMENTS;
    assert.equal((await pay(bill.id, "customer")).status, 403);
    assert.equal((await Bill.findById(bill.id).lean()).demoPayment, undefined);
  });
  it("downloads PDFs for the owner and offers a receipt only after demo payment", async function () {
    const document = (kind) => request(app).get(`/api/billing/bills/${bill.id}/${kind}.pdf`);
    const readBuffer = (response, done) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () => done(null, Buffer.concat(chunks)));
      response.on("error", (error) => done(error));
    };

    assert.equal((await document("bill")).status, 401);
    assert.equal((await withToken(document("bill"), "neighbour")).status, 404);
    assert.equal((await withToken(document("bill"), "admin")).status, 403);
    assert.equal((await withToken(document("receipt"), "customer")).status, 404);

    const monthly = await withToken(document("bill"), "customer").buffer(true).parse(readBuffer);
    assert.equal(monthly.status, 200);
    assert.equal(monthly.headers["content-type"], "application/pdf");
    assert.equal(monthly.headers["cache-control"], "no-store");
    assert.match(monthly.headers["content-disposition"], /meteriq-bill-2026-11-HOME-101[.]pdf/);
    assert.match(monthly.body.toString("ascii", 0, 8), /^%PDF-/);

    assert.equal((await pay(bill.id, "customer")).status, 200);
    assert.equal((await withToken(document("receipt"), "neighbour")).status, 404);
    const receipt = await withToken(document("receipt"), "customer").buffer(true).parse(readBuffer);
    assert.equal(receipt.status, 200);
    assert.equal(receipt.headers["content-type"], "application/pdf");
    assert.match(receipt.headers["content-disposition"], /meteriq-receipt-2026-11-HOME-101[.]pdf/);
    assert.match(receipt.body.toString("ascii", 0, 8), /^%PDF-/);
  });

  it("allows a controller to enable one demo bill without enabling another", async function () {
    delete process.env.BILLING_DEMO_PAYMENTS;
    const access = (customer, account, enabled) => withToken(request(app)
      .put(`/api/billing/customers/${jobs[customer].id}/bills/${bill.id}/demo-payment-access`), account).send({ enabled });
    const other = await issue({ ...sample, month: "2026-10", customerId: jobs.customer.id });
    assert.equal(other.status, 201);
    assert.equal((await access("customer", "customer", true)).status, 403);
    assert.equal((await access("neighbour", "admin", true)).status, 404);
    assert.equal((await access("customer", "admin", true)).body.bill.demoPaymentAllowed, true);
    assert.equal((await pay(other.body.bill.id, "customer")).status, 403);
    assert.equal((await pay(bill.id, "neighbour")).status, 404);
    assert.equal((await access("customer", "admin", false)).status, 200);
    assert.equal((await pay(bill.id, "customer")).status, 403);
    assert.equal((await access("customer", "admin", true)).status, 200);
    const payment = await pay(bill.id, "customer");
    assert.equal(payment.status, 200);
    assert.match(payment.body.bill.demoPayment.reference, /^DEMO-/);
    assert.equal((await access("customer", "admin", false)).status, 200);
    const retry = await pay(bill.id, "customer");
    assert.deepEqual(retry.body.bill.demoPayment, payment.body.bill.demoPayment);
  });

  describe("usage-based statements", function () {
    const meterId = "DATA-101";
    const month = "2020-02";
    const input = { meterId, month, dueDate: "2020-03-15", ratePaise: 725, fixedPaise: 8000, taxPaise: 1500 };
    const assignment = (customer, actingAs = "admin", firstMonth = month) =>
      withToken(request(app).post(`/api/billing/customers/${jobs[customer].id}/meters`), actingAs)
        .send({ meterId, firstMonth });
    const generate = (overrides = {}) =>
      withToken(request(app).post("/api/billing/bills/from-meter"), "admin")
        .send({ ...input, customerId: jobs.customer.id, ...overrides });

    let points;
    let originalFetch;
    beforeEach(async function () {
      await Meter.create({ meter_id: meterId });
      points = Array.from({ length: 29 }, (_, index) => ({
        timestamp: `2020-02-${String(index + 1).padStart(2, "0")}T00:00:00`,
        interval_count: 480,
        consumption: 4.125,
      }));
      originalFetch = mlService.fetchFromML;
      mlService.fetchFromML = async (endpoint, query) => {
        assert.equal(endpoint, `/meters/${meterId}/consumption`);
        assert.deepEqual(query, { start: "2020-02-01", end: "2020-02-29", resolution: "daily" });
        return { points };
      };
    });

    afterEach(function () {
      mlService.fetchFromML = originalFetch;
    });

    it("restricts meter assignment and prevents billing the wrong account or earlier months", async function () {
      assert.equal((await assignment("customer", "customer")).status, 403);
      assert.equal((await assignment("customer", "admin", "2020-03")).status, 201);
      assert.equal((await assignment("neighbour")).status, 409);
      assert.equal((await generate()).status, 422);
      assert.equal((await generate({ customerId: jobs.neighbour.id })).status, 422);
      assert.equal((await issue({ ...sample, meterId, customerId: jobs.neighbour.id })).status, 422);
    });

    it("previews and issues an itemized statement from a complete leap month exactly once", async function () {
      assert.equal((await assignment("customer")).status, 201);
      const preview = await generate();
      assert.equal(preview.status, 200, JSON.stringify(preview.body));
      assert.equal(preview.body.statement.usageKwh, 119.625);
      assert.equal(preview.body.statement.amountPaise, 96228);
      assert.equal(await Bill.countDocuments({ meterId }), 0);
      const issued = await generate({ approvedPreview: preview.body.preview });
      assert.equal(issued.status, 201, JSON.stringify(issued.body));
      assert.equal(issued.body.bill.breakdown.observations, 13920);
      assert.equal(issued.body.bill.breakdown.energyPaise, 86728);
      assert.equal((await generate({ approvedPreview: preview.body.preview })).status, 409);
      const route = "/api/billing/bills";
      const owner = await withToken(request(app).get(route), "customer");
      assert.deepEqual(owner.body.bills.find((bill) => bill.meterId === meterId), issued.body.bill);
      assert.deepEqual((await withToken(request(app).get(route), "neighbour")).body.bills, []);
    });

    it("blocks partial months and requires another review if readings change", async function () {
      await assignment("customer");
      points[0].interval_count -= 1;
      const incomplete = await generate();
      assert.equal(incomplete.status, 422);
      assert.match(incomplete.body.message, /28 of 29 days/);
      points[0].interval_count = 480;
      const { body } = await generate();
      points[0].consumption += 1;
      assert.equal((await generate({ approvedPreview: body.preview })).status, 409);
      assert.equal(await Bill.countDocuments({ meterId }), 0);
    });
  });

});
