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
  await expect(page.getByRole("heading", {name:/Power after dark/})).toBeVisible();
  const email = page.getByLabel("Email", {exact:true});
  await page.getByRole("link", {name:"Sign in",exact:true}).click();
  await expect(email).toBeFocused();
  await email.press("Tab");
  await expect(page.getByLabel("Password", {exact:true})).toBeFocused();
  await page.getByRole("button", {name:"Need help?"}).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Contact your MeterIQ Controller/)).toBeVisible();
  await page.getByRole("button",{name:"Sign In to Portal"}).click();
  await expect(page.getByRole("alert")).toContainText("required");
  const dayAhead = page.getByRole("row", {name:/24 hours/}).getByRole("cell");
  await expect(dayAhead).toHaveText(["8.962", "8.545"]);
  await page.getByRole("button", {name:"RMSE", exact:true}).click();
  await expect(dayAhead).toHaveText(["20.150", "16.559"]);
  await page.getByRole("button", {name:"MAE", exact:true}).click();
  await expect(dayAhead).toHaveText(["8.962", "8.545"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("link",{name:"View sample bills",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Sample electricity bills"})).toBeVisible();
  await page.getByRole("link",{name:/Sign in to view my bills/}).click();
  await expect(email).toBeFocused();
});

test("public readings, heatmap and example meter details work without an account", async ({page, isMobile}) => {
  const calls = [];
  await page.route("**/api/**", route => { calls.push(route.request().url()); return route.abort(); });
  await page.goto("/");
  const activate = locator => isMobile ? locator.tap() : locator.click();
  const hour = page.getByLabel("Explore electricity use by hour");
  await expect(page.locator("#bars i")).toHaveCount(24);
  await expect(hour).toHaveAttribute("aria-valuetext", /22:00–23:00.*29.42 kWh.*Peak/);
  await hour.press("Home");
  await expect(page.locator("#stamp")).toContainText("00:00–01:00");
  if (isMobile) {
    await hour.tap({ position: { x: 75, y: 30 } });
    await expect(hour).not.toHaveValue("0");
  }
  await activate(page.getByRole("link", { name: /Explore the readings/ }));
  await expect(page.locator(".nw-summary")).toBeInViewport();
  await expect(page.locator(".nw-totals strong")).toHaveText("524.98 kWh");
  await page.getByLabel("Location", {exact:true}).selectOption("Mathura");
  await expect(page.locator(".nw-totals strong")).toHaveText("265.94 kWh");
  await page.getByLabel("Reading date").selectOption("0");
  await expect(page.locator(".nw-heat button").first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".nw-foot")).toContainText("31 of 31");
  await activate(page.getByRole("button", { name: "Data notes" }));
  await expect(page.getByRole("dialog")).toContainText("fictional IDs");
  await page.keyboard.press("Escape");
  const row = page.locator(".nw-list button").first();
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveAccessibleName(/Example meter EX/);
  await activate(page.getByRole("button", { name: "Close", exact: true }));
  await expect(row).toBeFocused();
  await page.getByLabel("Risk filter").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip meter list" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".nw-foot")).toBeFocused();
  await expect(page.locator(".nw-list")).not.toContainText("BR35");
  expect(calls).toEqual([]);
});

test("five customer bills match the chart and February receipt", async ({page}) => {
  const bills = ["2020-04","2020-03","2020-02","2020-01","2019-12"].map((month,i) => ({
    month, id:month, meterId:"Sample", usageKwh:[248,236,245,250,246][i],
    amountPaise:10000, dueDate:month+"-28",
    demoPayment:i===2 ? {reference:"SAMPLE-PAID"} : null
  }));
  await savedSession(page);
  await page.route("**/auth/me", route => route.fulfill({json:{user:{id:"fixture",role:"customer",fullName:"Sample"}}}));
  await page.route("**/billing/bills", route => route.fulfill({json:{bills}}));
  await page.goto("/");
  await expect(page.locator(".bill-history-table tbody tr")).toHaveCount(5);
  await expect(page.locator(".bill-usage-chart .recharts-bar-rectangle path")).toHaveCount(5);
  await expect(page.locator(".balance-panel strong")).toHaveText("₹400.00");
  await expect(page.locator(".bill-usage-chart .recharts-label-list text")).toHaveText(["246","250","245","236","248"]);
  await expect(page.getByRole("button",{name:"Bill PDF", exact:true})).toHaveCount(5);
  await expect(page.getByRole("button",{name:"Receipt PDF", exact:true})).toHaveCount(1);
  await page.route("**/billing/bills/2020-04/bill.pdf", route => route.fulfill({
    contentType:"application/pdf", body:"%PDF-1.4 sample bill"
  }));
  const billDownload = page.waitForEvent("download", {timeout:5000});
  await page.getByRole("row",{name:/April 2020/}).getByRole("button",{name:"Bill PDF"}).click();
  expect(await (await billDownload).failure()).toBeNull();
  await expect(page.locator(".customer-bill:visible")).toHaveCount(0);
  await page.getByRole("button", {name:"Cost (₹)"}).click();
  await expect(page.getByRole("heading", {name:"Monthly charges"})).toBeVisible();
  await expect(page.locator(".bill-history-panel [aria-live]").first()).toContainText("₹100.00");
  await page.getByRole("button", {name:"kWh"}).click();
  await page.getByRole("button", {name:"Unpaid",exact:true}).click();
  await expect(page.locator(".bill-history-table tbody tr")).toHaveCount(4);
  await page.getByRole("button", {name:"Paid",exact:true}).click();
  await expect(page.locator(".bill-history-table tbody tr")).toHaveCount(1);
  const feb = page.getByRole("row",{name:/February 2020/});
  await expect(feb).toContainText("Paid (demo)");
  await expect(feb.getByRole("button",{name:/Receipt PDF/})).toBeVisible();
  await page.route("**/billing/bills/2020-02/receipt.pdf", route => route.fulfill({
    contentType:"application/pdf", body:"%PDF-1.4 sample receipt"
  }));
  const download = page.waitForEvent("download", {timeout:5000});
  await feb.getByRole("button",{name:/Receipt PDF/}).click();
  expect(await (await download).failure()).toBeNull();
  await feb.getByRole("link").press("Enter");
  await expect(page.locator("#bill-2020-02")).toBeFocused();
  await expect(page.locator(".customer-bill:visible")).toHaveCount(1);
  await page.getByRole("link", {name:/Back to history/}).press("Enter");
  await expect(page.locator(".customer-bill:visible")).toHaveCount(0);
  await page.getByRole("button", {name:"All",exact:true}).click();
  await expect(page.locator(".bill-history-table tbody tr")).toHaveCount(5);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("portal validation, password visibility, retry and account switching", async ({page}) => {
  let attempts = 0;
  await page.route("**/auth/login", route => {
    attempts++;
    return attempts === 1
      ? route.fulfill({status:401, json:{message:"Invalid credentials"}})
      : route.fulfill({json:{token:"test-fixture", user:{id:"test",role:"customer",fullName:"Sample"}}});
  });
  await page.route("**/auth/logout", route => route.fulfill({status:204}));
  await page.route("**/billing/bills", route => route.fulfill({json:{bills:[]}}));
  await page.goto("/");
  const email = page.getByLabel("Email", {exact:true});
  const password = page.getByLabel("Password", {exact:true});
  await email.fill("incomplete");
  await password.fill("fixture-only");
  await page.getByRole("button",{name:"Show password"}).click();
  await expect(password).toHaveAttribute("type","text");
  await page.getByRole("button",{name:"Hide password"}).click();
  await expect(password).toHaveAttribute("type","password");
  await password.press("Enter");
  await expect(page.getByRole("alert")).toContainText("valid email");
  await expect(email).toBeFocused();
  expect(attempts).toBe(0);
  await email.fill("sample@example.com");
  await password.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Invalid credentials");
  await page.getByRole("button",{name:"Sign in to portal"}).click();
  await expect(page.getByText("My electricity bills")).toBeVisible();
  await page.getByRole("button",{name:"Switch account"}).click();
  await expect(email).toBeFocused();
  await expect(password).toHaveValue("");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("sample checkout can be cancelled, paid, filtered and reset", async ({page}) => {
  await page.goto("/billing-demo.html");
  await page.getByRole("link",{name:/View latest bill/}).click();
  const pay = page.getByRole("button",{name:"Try demo payment"});
  await pay.click();
  await page.getByRole("button",{name:"Cancel"}).click();
  await pay.click();
  await page.getByRole("button",{name:"Confirm demo payment"}).click();
  await expect(page.locator(".customer-bill-receipt")).toContainText("DEMO-");
  await page.getByRole("link",{name:/Back to history/}).click();
  await page.getByRole("button",{name:"Paid",exact:true}).click();
  await expect(page.locator(".bill-history-table tbody tr")).toHaveCount(1);
  await page.getByRole("button",{name:"Reset demo bills"}).click();
  await expect(page.locator(".bill-history-table tbody tr")).toHaveCount(3);
  await expect(page.locator(".bill-state.settled")).toHaveCount(0);
});
