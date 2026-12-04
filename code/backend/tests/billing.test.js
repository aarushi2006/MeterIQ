require("dotenv").config();

const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const app = require("../src/app");
const User = require("../src/models/User");
const Bill = require("../src/models/CustomerBill");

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
    await Bill.init();
  });

  after(async function () {
    if (savedFlag === undefined) delete process.env.BILLING_DEMO_PAYMENTS;
    else process.env.BILLING_DEMO_PAYMENTS = savedFlag;
    await mongoose.connection.close();
  });

  beforeEach(async function () {
    await Bill.deleteMany({});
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
});
