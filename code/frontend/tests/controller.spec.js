import { expect, test } from "@playwright/test";

// All account data and meter readings in these browser tests are local fixtures.
function citySeries(value) {
  return Array.from({ length: 168 }, (_, h) => ({
    timestamp: new Date(Date.UTC(2021, 1, 14, h)).toISOString().slice(0, 19),
    consumption: h === 167 ? 2 * value : value,
  }));
}

async function openWorkspace(page, { comparison = false, role = "admin", credentials } = {}) {
  const user = { id: "operator", role, fullName: "Sample Operator" };
  const fixture = { user, unavailable: new Set(), ranges: [] };
  if (!credentials) {
    await page.addInitScript(() => {
      sessionStorage.setItem("meteriq_session", JSON.stringify({ token: "test-fixture" }));
    });
  }
  await page.route("https://*.tile.openstreetmap.org/**", route => route.fulfill({ status: 204 }));
  await page.route("**/api/**", route => {
    const url = new URL(route.request().url());
    const endpoint = url.pathname.replace(/^\/api/, "");
    if (fixture.unavailable.has(endpoint)) {
      return route.fulfill({ status: 500, json: { message: "Unavailable" } });
    }
    if (credentials && endpoint === "/auth/login") {
      const { email, password } = route.request().postDataJSON();
      if (email !== credentials.email || password !== credentials.password) {
        return route.fulfill({ status: 401, json: { message: "Invalid credentials" } });
      }
      return route.fulfill({ json: { token: "test-fixture", user } });
    }
    if (endpoint === "/analytics/consumption") {
      const range = url.searchParams.get("range");
      fixture.ranges.push(range);
      const daily = range === "30D";
      const start = daily ? "2021-10-01T00:00:00" : "2021-10-24T00:00:00";
      const end = "2021-10-31T00:00:00";
      const value = daily ? 87 : 7;
      return route.fulfill({ json: {
        city_week: comparison && !daily ? { Bareilly: citySeries(1), Mathura: citySeries(2) } : null,
        bucket: daily ? "day" : "hour",
        summary: { total_consumption: value + 3, meters_included: 2, start, end,
          peak_consumption: 7, peak_timestamp: end },
        points: [{ timestamp: start, consumption: 3 }, { timestamp: end, consumption: value }],
      } });
    }
    const payloads = {
      "/auth/me": { user },
      "/health": { status: "healthy" },
      "/anomalies/summary": {
        totalMeters: 5, metersWithSignals: 5, totalDataQualityFlags: 12,
        riskDistribution: { high: 1, review: 2, normal: 2 },
        regions: { Bareilly: { meter_count: 5, flagged_count: 3, high_risk_count: 1 } },
      },
      "/investigations": { statusCounts: { OPEN: 2, "IN PROGRESS": 2, "SUBMITTED FOR REVIEW": 1 } },
      "/analytics/consumption-leaders": { meters: [{ meter_id: "BR35", region: "Bareilly", consumption: 6 }] },
      "/anomalies": { records: [] },
      "/meters": {
        meters: [
          { meter_id: "MH01", region: "Mathura", risk_level: "REVIEW", high_risk_count: 75, total_observations: 1000 },
          { meter_id: "BR10", region: "Bareilly", risk_level: "NORMAL", high_risk_count: 0, total_observations: 0 },
          { meter_id: "BR35", region: "Bareilly", risk_level: "HIGH_RISK", high_risk_count: 12, total_observations: 100 },
        ], totalPages: 1,
      },
      "/meters/BR35": { meter_id: "BR35", risk_level: "NORMAL", region: "Bareilly" },
      "/meters/BR35/consumption": { points: [], resolution: "hourly", summary: { observations: 0 } },
      "/anomalies/meters/BR35": { records: [] },
    };
    return route.fulfill({ json: payloads[endpoint] ?? {} });
  });
  await page.goto("/");
  if (credentials) {
    const signIn = page.getByRole("link", { name: "Sign in", exact: true });
    await expect(signIn).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/Bareilly|Mathura|BR35|MH01/);
    await signIn.click();
    await page.getByLabel("Email", { exact: true }).fill(credentials.email);
    await page.getByLabel("Password", { exact: true }).fill(credentials.password);
    await page.getByRole("button", { name: "Sign in to portal" }).click();
  }
  const heading = role === "supervisor" ? "Investigation Management" :
    role === "analyst" ? "Investigation overview" : "Consumption overview";
  await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  return fixture;
}

test("shared sign-in takes staff directly to city meter records", async ({ page }) => {
  await openWorkspace(page, {
    comparison: true,
    credentials: { email: "operator@example.com", password: "fixture-only" },
  });
  const records = page.locator(".nw-list");
  await expect(records.getByRole("button", { name: /BR35.*Bareilly/ })).toBeVisible();
  await expect(records.getByRole("button", { name: /MH01.*Mathura/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "My electricity bills" })).toHaveCount(0);
});

test("supervisors can manage cases without loading network records", async ({ page, isMobile }) => {
  const requests = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (/^\/api\/(meters|anomalies|analytics|forecast|reports)/.test(path)) requests.push(path);
  });
  await openWorkspace(page, {role:"supervisor"});
  await expect(page.getByRole("button", {name:/New investigation/})).toBeVisible();
  await expect(page.locator(".nw, .mi-lookup")).toHaveCount(0);
  if (isMobile) await page.getByRole("button", {name:"Toggle navigation menu"}).tap();
  await expect(page.getByRole("button", {name:"Investigations", exact:true})).toBeVisible();
  await expect(page.getByRole("button", {name:/Dashboard|Meter Management|Reports/})).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("a denied refresh never falls back to saved readings", async ({page}) => {
  await openWorkspace(page);
  await expect(page.locator(".nw-totals strong")).toBeVisible();
  await page.route("**/anomalies/summary", route => route.fulfill({status:403, json:{message:"Access denied"}}));
  await page.getByRole("button", {name:"Refresh", exact:true}).click();
  await expect(page.getByRole("alert")).toContainText("Dashboard unavailable");
  await expect(page.locator(".nw, .nw-list")).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("meteriq_dashboard_snapshot"))).toBeNull();
});

test("switching accounts clears the network snapshot", async ({page,isMobile}) => {
  await openWorkspace(page);
  await expect(page.locator(".nw-totals strong")).toBeVisible();
  expect(await page.evaluate(() => !!sessionStorage.getItem("meteriq_dashboard_snapshot"))).toBe(true);
  if (isMobile) await page.getByRole("button", {name:"Toggle navigation menu"}).tap();
  await page.getByRole("button", {name:"Switch account"}).click();
  await expect(page.getByRole("heading", {name:"Sign in to another account"})).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("meteriq_dashboard_snapshot"))).toBeNull();
});

test("grid overview separates review counts, historical coverage and consumption ranges", async ({ page }) => {
  const fixture = await openWorkspace(page);
  await expect(page.getByLabel("Location", { exact: true })).toHaveCount(0);
  await expect(page.locator(".nw-totals")).toContainText("1 of 24 hours recorded");
  await page.getByLabel("Inspect hourly readings").press("End");
  await expect(page.locator(".nw-selected")).toContainText("No reading");
  await expect(page.getByRole("button", { name: /Flagged meters/ })).toContainText("3");
  await expect(page.getByRole("button", { name: /Active cases/ })).toContainText("4");
  await expect(page.getByText("2 of 5 meters")).toBeVisible();
  await expect(page.getByRole("img", { name: /Hourly consumption/ })).toBeVisible();
  expect(fixture.ranges).toEqual(["7D"]);
  await page.getByRole("button", { name: "30 days" }).click();
  await expect(page.getByText("90 kWh", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: /Daily consumption/ })).toBeVisible();
  const details = page.getByText("View readings");
  await details.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Consumption readings" })).toContainText("87");
  await details.click();
  await page.getByRole("button", { name: "7 days" }).click();
  await expect(page.getByText("10 kWh", { exact: true })).toBeVisible();
  expect(fixture.ranges).toEqual(["7D", "30D"]);
  await page.getByRole("button", { name: "Map", exact: true }).click();
  await expect(page.locator(".regional-map")).toBeVisible();
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.getByText("3 flagged")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("shared city dates, hourly selection, risk filtering and meter details", async ({ page, isMobile }) => {
  await openWorkspace(page, { comparison: true });
  const activate = locator => isMobile ? locator.tap() : locator.click();
  const queue = page.locator(".nw-list");
  const hour = page.getByLabel("Inspect hourly readings");
  await expect(page.locator(".nw-heat button")).toHaveCount(7);
  const dates = page.locator(".nw-heat button");
  expect(await dates.evaluateAll(rows => rows.every(row => {
    const label = document.createRange();
    label.selectNodeContents(row.firstChild);
    return label.getClientRects().length === 1;
  }))).toBe(true);
  expect(await page.getByRole("button", { name: "Combined" }).evaluate(el => el.offsetHeight)).toBeGreaterThanOrEqual(32);
  await expect(page.locator(".nw-totals strong")).toHaveText("75.00 kWh");
  await expect(hour).toHaveValue("23");
  await hour.press("Home");
  await expect(hour).toHaveAttribute("aria-valuetext", /00:00–01:00.*Bareilly 1.00 kWh.*Mathura 2.00 kWh/);
  await activate(page.getByRole("button", { name: "Combined" }));
  await expect(hour).toHaveAttribute("aria-valuetext", /Combined 3.00 kWh/);
  await activate(page.getByRole("button", { name: /14 Feb 2021,/ }));
  await expect(page.getByLabel("Reading date")).toHaveValue("0");
  await expect(page.locator(".nw-totals strong")).toHaveText("72.00 kWh");
  await expect(queue.getByRole("button").first()).toContainText("BR35");
  await expect(queue.getByRole("button").last()).toContainText("—");
  await page.getByLabel("Risk filter").selectOption("Review");
  await expect(queue.getByRole("button")).toHaveCount(1);
  await expect(queue).toContainText("MH01");
  await page.getByLabel("Location", { exact: true }).selectOption("Bareilly");
  await expect(page.locator(".nw-totals strong")).toHaveText("24.00 kWh");
  await expect(queue).toContainText("No matching meters");
  await page.getByLabel("Risk filter").selectOption("High");
  await page.getByRole("searchbox", { name: "Find meter ID" }).fill(" br35 ");
  await expect(queue.getByRole("button")).toHaveCount(1);
  await expect(queue).toContainText("12.0%");
  await activate(queue.getByRole("button"));
  await expect(page.getByRole("heading", { name: "Smart Meter BR35" })).toBeVisible();
});

test("analysts retain investigation access when the review list is unavailable", async ({ page, isMobile }) => {
  const fixture = await openWorkspace(page, { role: "analyst", comparison: true });
  fixture.unavailable.add("/meters");
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByText("Meter list unavailable.", { exact: false })).toBeVisible();
  await expect(page.locator(".nw-totals strong")).toHaveText("75.00 kWh");
  await expect(page.getByRole("button", { name: /My active cases/ })).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Toggle navigation menu" }).tap();
  await expect(page.getByRole("button", { name: "Investigations", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "User Management" })).toHaveCount(0);
});

test("workspace controls support keyboard navigation, mobile dismissal and direct meter lookup", async ({ page, isMobile }) => {
  await openWorkspace(page);
  const users = page.getByRole("button", { name: "User Management" });
  if (isMobile) {
    const toggle = page.getByRole("button", { name: "Toggle navigation menu" });
    await toggle.tap();
    await expect(users).toBeVisible();
    await expect(page.getByRole("button", { name: "Logout" })).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press("Escape");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.tap();
    await page.getByRole("button", { name: "Close navigation menu" }).tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  } else {
    const toggle = page.getByRole("button", { name: "Toggle Sidebar" });
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(users).toBeVisible();
    await toggle.click();
  }
  const search = page.getByRole("searchbox", { name: "Find meter by ID" });
  await search.fill(" br35 ");
  await search.press("Enter");
  await expect(page.getByRole("heading", { name: "Smart Meter BR35" })).toBeVisible();
});

test("failed services show a warning and saved readings are isolated by user", async ({ page }) => {
  const fixture = await openWorkspace(page);
  fixture.unavailable.add("/investigations");
  const refresh = page.getByRole("button", { name: "Refresh", exact: true });
  await refresh.click();
  await expect(page.getByText("Partial results")).toBeVisible();
  await expect(page.getByText("Counts unavailable")).toBeVisible();
  fixture.unavailable.add("/anomalies/summary");
  await refresh.click();
  await expect(page.getByText("Showing saved readings")).toBeVisible();
  fixture.user.id = "other-user";
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Dashboard unavailable");
  await expect(page.getByText("2 of 5 meters")).toHaveCount(0);
});
