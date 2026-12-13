import { test, expect } from "@playwright/test";

const entry = page => page.getByRole("link", { name: /Explore ML analytics/ });
const login = page => page.getByRole("heading", { name: "Welcome back" });

async function savedSession(page) {
  await page.addInitScript(() => {
    sessionStorage.setItem("meteriq_session", JSON.stringify({
      token: "test-fixture", user: { role: "customer", fullName: "Unverified" }
    }));
  });
}

test("guest reaches simulation without protected requests or dashboard downloads", async ({page}) => {
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.goto("/");
  await expect(entry(page)).toBeInViewport();
  await entry(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#ranking tr")).toHaveCount(4);
  await expect(page.locator("#values tr")).toHaveCount(24);
  const chart = page.getByRole("img");
  const original = await chart.getAttribute("aria-label");
  await page.getByLabel("Forecast method").selectOption("Last week");
  await page.getByLabel("Sample day").selectOption("3");
  await expect(chart).not.toHaveAttribute("aria-label", original);
  await expect(chart).toHaveAccessibleName(/Last week on Nov 04/);
  await expect(page.locator("#metrics")).not.toContainText("NaN");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(requests.filter(url => /\/api\/|BarChart-|Dashboard-|CustomerBilling-/.test(url))).toEqual([]);
});

test("direct preview ignores a stored account and works offline from the API", async ({page}) => {
  await savedSession(page);
  const calls = [];
  await page.route("**/api/**", route => { calls.push(route.request().url()); return route.abort(); });
  await page.goto("/ml-preview.html");
  await expect(page.locator("#ranking tr")).toHaveCount(4);
  await expect(page.getByText("Unverified")).toHaveCount(0);
  expect(calls).toEqual([]);
});

test("stalled validation cannot block the preview or expose cached data", async ({page}) => {
  await savedSession(page);
  await page.route("**/auth/me", () => {});
  await page.goto("/");
  await expect(entry(page)).toBeVisible({timeout: 1200});
  await expect(login(page)).toBeVisible({timeout: 3200});
  await expect(page.getByText("My electricity bills")).toHaveCount(0);
  expect(await page.evaluate(() => !!sessionStorage.getItem("meteriq_session"))).toBe(true);
});

test("expired account is cleared", async ({page}) => {
  await savedSession(page);
  await page.route("**/auth/me", route => route.fulfill({status:401, json:{}}));
  await page.goto("/");
  await expect(login(page)).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("meteriq_session"))).toBeNull();
});

test("verified customer reaches billing", async ({page}) => {
  await savedSession(page);
  await page.route("**/auth/me", route => route.fulfill({json:{user:{id:"fixture",role:"customer",fullName:"Sample"}}}));
  await page.route("**/billing/bills", route => route.fulfill({json:{bills:[]}}));
  await page.goto("/");
  await expect(page.getByText("My electricity bills")).toBeVisible();
});

test("temporary API failure preserves a retry without showing private content", async ({page}) => {
  await savedSession(page);
  await page.route("**/auth/me", route => route.abort());
  await page.goto("/");
  await expect(login(page)).toBeVisible();
  await expect(page.getByText("My electricity bills")).toHaveCount(0);
  expect(await page.evaluate(() => !!sessionStorage.getItem("meteriq_session"))).toBe(true);
});

test("landing page supports keyboard navigation, billing preview and account help", async ({page}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", {name:/From meter readings/})).toBeVisible();
  const email = page.getByLabel("Email", {exact:true});
  await page.getByRole("link", {name:"Sign in",exact:true}).click();
  await expect(email).toBeFocused();
  await email.press("Tab");
  await expect(page.getByRole("button", {name:"Need help?"})).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Contact your MeterIQ Controller/)).toBeVisible();
  await page.getByRole("button",{name:"Sign In to Portal"}).click();
  await expect(page.getByRole("alert")).toContainText("required");
  await expect(page.getByRole("table")).toContainText("8.545");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("link",{name:"Try customer billing",exact:true}).click();
  await expect(page.getByRole("heading",{name:"My electricity bills"})).toBeVisible();
});
