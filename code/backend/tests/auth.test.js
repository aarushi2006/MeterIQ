
require("dotenv").config();

const mongoose = require("mongoose");
const testMongoUri = process.env.MONGODB_TEST_URI;
const productionMongoUri = process.env.MONGODB_URI;

function databaseIdentity(uri) {
  const parsed = new URL(uri);
  return `${parsed.host}${parsed.pathname}`;
}

if (!testMongoUri) {
  throw new Error("MONGODB_TEST_URI is required. Tests cannot run.");
}

if (
  productionMongoUri &&
  databaseIdentity(testMongoUri) === databaseIdentity(productionMongoUri)
) {
  throw new Error("Unsafe test configuration: production database detected.");
}

const request = require("supertest");
const { expect } = require("chai");
const app = require("../src/app");
const User = require("../src/models/User");
const mlService = require("../src/services/mlService");

describe("MeterIQ Authentication and User Management API", function () {
  let admin;
  let analyst;
  let supervisor;

  let adminToken;
  let analystToken;
  let supervisorToken;

  async function login(email, password = "password123") {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email, password });

    expect(response.status).to.equal(200);
    return response.body.token;
  }

  before(async function () {
    await mongoose.connect(testMongoUri);
    console.log("Connected to isolated test database.");
  });

  after(async function () {
    await mongoose.connection.close();
  });

  beforeEach(async function () {
    await User.deleteMany({});

    admin = await User.create({
      fullName: "Test Controller",
      email: "controller@meteriq.test",
      password: "password123",
      role: "admin",
      isActive: true
    });

    analyst = await User.create({
      fullName: "Test Analyst",
      email: "analyst@meteriq.test",
      password: "password123",
      role: "analyst",
      isActive: true
    });

    supervisor = await User.create({
      fullName: "Test Supervisor",
      email: "supervisor@meteriq.test",
      password: "password123",
      role: "supervisor",
      isActive: true
    });

    adminToken = await login("controller@meteriq.test");
    analystToken = await login("analyst@meteriq.test");
    supervisorToken = await login("supervisor@meteriq.test");
  });

  it("should block public signup", async function () {
    const response = await request(app)
      .post("/api/auth/signup")
      .send({
        fullName: "New User",
        email: "new@meteriq.test",
        password: "password123",
        role: "analyst"
      });

    expect(response.status).to.equal(403);
  });

  it("allows only Controllers and Analysts to load network readings", async function () {
    const originalFetch = mlService.fetchFromML;
    const calls = [];
    const readings = { points: [{ consumption: 2.5 }] };
    mlService.fetchFromML = async endpoint => {
      calls.push(endpoint);
      return readings;
    };

    try {
      const path = "/meters/TEST-1/consumption";
      for (const route of [
        path, "/meters", "/meters/TEST-1", "/meters/health", "/meters/pipeline/status",
        "/analytics/consumption", "/analytics/consumption-leaders", "/analytics/diurnal",
        "/analytics/regional", "/analytics/data-quality", "/anomalies", "/anomalies/summary",
        "/anomalies/status", "/anomalies/meters/TEST-1", "/forecast/meta", "/forecast?meterId=TEST-1",
        "/forecast/meters/TEST-1", "/reports/summary", "/reports/meters.csv",
        "/reports/anomalies.csv", "/reports/regional.csv", "/reports/investigations.csv",
      ]) {
        await request(app).get("/api" + route).expect(401);
        await request(app).get("/api" + route).set("Authorization", `Bearer ${supervisorToken}`).expect(403);
      }
      expect(calls).to.be.empty;
      for (const token of [adminToken, analystToken]) {
        await request(app).get("/api" + path).set("Authorization", `Bearer ${token}`)
          .expect("Cache-Control", "no-store").expect(200, readings);
      }
      expect(calls).to.deep.equal([path, path]);
    } finally {
      mlService.fetchFromML = originalFetch;
    }
  });

  it("keeps supervisor case management separate from network records", async function () {
    const auth = `Bearer ${supervisorToken}`;
    await request(app).get("/api/investigations").set("Authorization", auth).expect(200);
    await request(app).get("/api/investigations/analysts").set("Authorization", auth).expect(200);
    await request(app).get("/api/meters").set("Authorization", auth).expect(403);
  });

  it("should allow Controller to view all users", async function () {
    const response = await request(app)
      .get("/api/auth/users")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).to.equal(200);
    expect(response.body.users).to.be.an("array");
    expect(response.body.users.length).to.equal(3);
    expect(response.body.users[0]).to.not.have.property("password");
  });

  it("lets a Controller reset a customer's password without revealing credentials", async function () {
    const email = "customer-reset@meteriq.test";
    const customer = await User.create({ fullName: "Customer", email, password: "password123", role: "customer" });
    const previousToken = await login(email);
    const route = `/api/auth/users/${customer.id}/password`;
    const newPassword = "fixture-new-password";
    await request(app).put(route).set("Authorization", `Bearer ${analystToken}`).send({ newPassword }).expect(403);
    await request(app).put(route).set("Authorization", `Bearer ${adminToken}`).send({ newPassword: "é".repeat(37) }).expect(400);
    const reset = await request(app).put(route).set("Authorization", `Bearer ${adminToken}`).send({ newPassword }).expect(204);
    expect(reset.text).to.equal("");
    expect((await User.findById(customer.id)).password).not.to.equal(newPassword);
    await request(app).get("/api/auth/me").set("Authorization", `Bearer ${previousToken}`).expect(401);
    await request(app).post("/api/auth/login").send({ email, password: "password123" }).expect(401);
    const nextToken = await login(email, newPassword);
    await request(app).get("/api/auth/me").set("Authorization", `Bearer ${nextToken}`).expect(200);
    const response = await request(app).get("/api/auth/users").set("Authorization", `Bearer ${adminToken}`).expect(200);
    expect(response.body.users.find((user) => user.id === customer.id)).not.to.have.property("password");
  });

  it("requires the current password for a Controller changing their own password", async function () {
    const other = await User.create({ fullName: "Other Controller", email: "other-controller@meteriq.test", password: "password123", role: "admin" });
    const newPassword = "fixture-controller-new";
    const bearer = `Bearer ${adminToken}`;
    await request(app).put(`/api/auth/users/${other.id}/password`).set("Authorization", bearer).send({ newPassword }).expect(403);
    const route = `/api/auth/users/${admin.id}/password`;
    await request(app).put(route).set("Authorization", bearer).send({ currentPassword: "wrong", newPassword }).expect(403);
    await request(app).put(route).set("Authorization", bearer).send({ currentPassword: "password123", newPassword }).expect(204);
    await request(app).get("/api/auth/me").set("Authorization", bearer).expect(401);
    await login(admin.email, newPassword);
  });

  it("should allow Controller to create an Analyst", async function () {
    const response = await request(app)
      .post("/api/auth/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        fullName: "New Analyst",
        email: "newanalyst@meteriq.test",
        password: "password123",
        role: "analyst"
      });

    expect(response.status).to.equal(201);
    expect(response.body.user.role).to.equal("analyst");
    expect(response.body.user.isActive).to.equal(true);
  });

  it("should allow Controller to create a Supervisor", async function () {
    const response = await request(app)
      .post("/api/auth/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        fullName: "New Supervisor",
        email: "newsupervisor@meteriq.test",
        password: "password123",
        role: "supervisor"
      });

    expect(response.status).to.equal(201);
    expect(response.body.user.role).to.equal("supervisor");
  });

  it("should prevent Controller from creating another admin", async function () {
    const response = await request(app)
      .post("/api/auth/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        fullName: "Unauthorized Controller",
        email: "newadmin@meteriq.test",
        password: "password123",
        role: "admin"
      });

    expect(response.status).to.equal(400);
  });

  it("should allow Controller to change an Analyst into a Supervisor", async function () {
    const response = await request(app)
      .patch(`/api/auth/users/${analyst._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "supervisor" });

    expect(response.status).to.equal(200);
    expect(response.body.user.role).to.equal("supervisor");

    const updatedUser = await User.findById(analyst._id);
    expect(updatedUser.role).to.equal("supervisor");
    await request(app).get("/api/meters").set("Authorization", `Bearer ${analystToken}`).expect(401);
    const updatedToken = await login(analyst.email);
    await request(app).get("/api/meters").set("Authorization", `Bearer ${updatedToken}`).expect(403);
    await request(app).get("/api/investigations").set("Authorization", `Bearer ${updatedToken}`).expect(200);
  });

  it("keeps the current session valid when the role stays the same", async function () {
    await request(app).patch(`/api/auth/users/${analyst._id}`)
      .set("Authorization", `Bearer ${adminToken}`).send({ role: "analyst" }).expect(200);
    await request(app).get("/api/auth/me").set("Authorization", `Bearer ${analystToken}`).expect(200);
  });

  it("should allow Controller to deactivate a user", async function () {
    const response = await request(app)
      .patch(`/api/auth/users/${analyst._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: false });

    expect(response.status).to.equal(200);
    expect(response.body.user.isActive).to.equal(false);
  });

  it("should prevent a deactivated user from using protected routes", async function () {
    await User.findByIdAndUpdate(analyst._id, { isActive: false });

    const response = await request(app)
      .get("/api/auth/users")
      .set("Authorization", `Bearer ${analystToken}`);

    expect(response.status).to.equal(403);
  });

  it("should prevent an Analyst from accessing user management", async function () {
    const response = await request(app)
      .get("/api/auth/users")
      .set("Authorization", `Bearer ${analystToken}`);

    expect(response.status).to.equal(403);
  });

  it("should prevent a Supervisor from creating users", async function () {
    const response = await request(app)
      .post("/api/auth/users")
      .set("Authorization", `Bearer ${supervisorToken}`)
      .send({
        fullName: "Unauthorized User",
        email: "unauthorized@meteriq.test",
        password: "password123",
        role: "analyst"
      });

    expect(response.status).to.equal(403);
  });

  it("should prevent a normal user from promoting themselves to admin", async function () {
    const response = await request(app)
      .patch(`/api/auth/users/${analyst._id}`)
      .set("Authorization", `Bearer ${analystToken}`)
      .send({ role: "admin" });

    expect(response.status).to.equal(403);
  });

  it("should prevent modification of Controller accounts", async function () {
    const response = await request(app)
      .patch(`/api/auth/users/${admin._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "analyst" });

    expect(response.status).to.equal(403);
  });
});
