import { test, expect } from "@playwright/test";

// The Season tab: graphs of checks, brood, population, mites, treatments and
// feeding (and honey once there is some), with filters, a readout and a table.

const TODAY = new Date("2026-12-17T12:00:00");

const row = (date, yard, hive, extra = {}) => ({
  Date: date,
  "Yard #": yard,
  "Hive ID": hive,
  Initials: "",
  Group: "",
  Notes: "",
  ...extra,
});

const ROWS = [
  row("2026-10-05", "Amb", "1", { "Brood Coverage %": "20", Population: "Low", "Mites per 100 Bees": "1.5", Treatments: "Oxalic acid", Initials: "MG", Group: "Pollination" }),
  row("2026-10-20", "Amb", "2", { "Brood Coverage %": "30", Population: "Medium", Feeding: "Syrup", Initials: "MG", Group: "Pollination" }),
  row("2026-11-02", "Wnd", "1", { Population: "Heavy", "Mites per 100 Bees": "4.2", "Other Treatment": "Thyme", Initials: "JB", Group: "Home hive" }),
  row("2026-11-15", "Wnd", "2", { "Brood Coverage %": "50", Population: "Heavy", Feeding: "Patties", Initials: "JB", Group: "Home hive" }),
  row("2025-11-15", "Wnd", "2", { "Brood Coverage %": "10", Population: "Low", Initials: "JB", Group: "Home hive" }),
];

async function start(page, rows = ROWS) {
  await page.clock.setFixedTime(TODAY);
  await page.goto("/");
  await expect(page.getByText("No inspections logged yet")).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ app: "hive-logbook", inspections: rows })),
  });
  await expect(page.locator(".hive-count-badge")).toHaveText(String(rows.length));
  await page.getByRole("button", { name: "Season", exact: true }).click();
}

const chart = (page, name) => page.locator(".hive-chart", { has: page.getByRole("heading", { name }) });
const tableOf = async (page, name) => {
  const c = chart(page, name);
  await c.locator("summary").click();
  return c.locator("tbody tr");
};

test("there is a Season tab, and it shows the current season's checks", async ({ page }) => {
  await start(page);
  await expect(page.getByRole("button", { name: "Season", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("4 checks in 2026/27.")).toBeVisible();
});

test("every graph has a title, and the honey graph is absent until there is honey", async ({ page }) => {
  await start(page);
  for (const name of ["Checks per month", "Brood coverage", "Population", "Mites per 100 bees", "Treatments and feeding"]) {
    await expect(page.getByRole("heading", { name })).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "Honey taken" })).toHaveCount(0);
});

test("the honey graph appears once honey is recorded", async ({ page }) => {
  await start(page, [...ROWS, row("2026-12-10", "Amb", "1", { "Honey (kg)": "12.5" })]);
  await expect(page.getByRole("heading", { name: "Honey taken" })).toBeVisible();
  const rows = await tableOf(page, "Honey taken");
  await expect(rows.filter({ hasText: "Dec" })).toContainText("12.5");
});

test("checks per month: the table matches the log", async ({ page }) => {
  await start(page);
  const rows = await tableOf(page, "Checks per month");
  await expect(rows).toHaveCount(12);
  await expect(rows.filter({ hasText: "Oct" })).toContainText("2");
  await expect(rows.filter({ hasText: "Nov" })).toContainText("2");
  await expect(rows.filter({ hasText: "Jul" })).toContainText("0");
});

test("brood coverage shows the monthly average", async ({ page }) => {
  await start(page);
  const rows = await tableOf(page, "Brood coverage");
  await expect(rows.filter({ hasText: "Oct" })).toContainText("25");
  await expect(rows.filter({ hasText: "Nov" })).toContainText("50");
});

test("population counts Low, Medium and Heavy", async ({ page }) => {
  await start(page);
  const rows = await tableOf(page, "Population");
  await expect(rows.filter({ hasText: "Nov" }).locator("td").nth(3)).toHaveText("2");
  await expect(rows.filter({ hasText: "Oct" }).locator("td").nth(1)).toHaveText("1");
});

test("treatments and feeding are counted separately", async ({ page }) => {
  await start(page);
  const rows = await tableOf(page, "Treatments and feeding");
  const oct = rows.filter({ hasText: "Oct" }).locator("td");
  await expect(oct.nth(1)).toHaveText("1");
  await expect(oct.nth(2)).toHaveText("1");
  const nov = rows.filter({ hasText: "Nov" }).locator("td");
  await expect(nov.nth(1)).toHaveText("1"); // the thyme
  await expect(nov.nth(2)).toHaveText("1"); // the patties
});

test("mites: the treatment line is labelled and the high result is a diamond with a warning", async ({ page }) => {
  await start(page);
  const c = chart(page, "Mites per 100 bees");
  await expect(c.getByText("Treat at 3 per 100")).toBeVisible();
  await expect(c.locator("circle.hive-dot")).toHaveCount(1);
  await expect(c.locator("path.hive-dot")).toHaveCount(1);
  const rows = await tableOf(page, "Mites per 100 bees");
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: "4.2" })).toContainText("Yes");
  await expect(rows.filter({ hasText: "1.5" })).toContainText("No");
});

test("focusing a month shows its numbers in words", async ({ page }) => {
  await start(page);
  const c = chart(page, "Checks per month");
  await expect(c.locator(".hive-chart__readout")).toContainText("Tap or hover");
  await c.getByRole("img", { name: "Oct: 2 checks" }).focus();
  await expect(c.locator(".hive-chart__readout")).toHaveText("Oct: 2 checks");
});

test("the hover areas are big enough to tap", async ({ page }) => {
  await start(page);
  const box = await chart(page, "Checks per month").getByRole("img", { name: /^Oct/ }).boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(24);
  expect(box.height).toBeGreaterThanOrEqual(24);
});

test("filters narrow the graphs and keep the colours", async ({ page }) => {
  await start(page);
  await page.getByLabel("Site").selectOption("Amb");
  await expect(page.getByText("2 checks in 2026/27.")).toBeVisible();
  await page.getByLabel("Site").selectOption("");
  await page.getByLabel("Group").selectOption("Home hive");
  await expect(page.getByText("2 checks in 2026/27.")).toBeVisible();
  await page.getByLabel("Group").selectOption("");
  await page.getByLabel("Whose").selectOption("MG");
  await expect(page.getByText("2 checks in 2026/27.")).toBeVisible();
});

test("the earlier season can be picked", async ({ page }) => {
  await start(page);
  await page.getByLabel("Season").selectOption({ label: "2025/26" });
  await expect(page.getByText("1 check in 2025/26.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mites per 100 bees" })).toBeVisible();
  await expect(page.getByText("No mite checks recorded in this season yet.")).toBeVisible();
});

test("with no entries, each graph says so instead of drawing nothing", async ({ page }) => {
  await page.clock.setFixedTime(TODAY);
  await page.goto("/");
  await page.getByRole("button", { name: "Season", exact: true }).click();
  await expect(page.getByText("No checks logged in this season yet.")).toBeVisible();
  await expect(page.getByText("No treatments or feeding logged in this season yet.")).toBeVisible();
});

test("the page does not scroll sideways on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await start(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const scheme of ["light", "dark"]) {
  test.describe(`${scheme} mode`, () => {
    test.use({ colorScheme: scheme });

    test("the charts take the right colours for the mode", async ({ page }) => {
      await start(page);
      const bar = chart(page, "Checks per month").locator("path.hive-fill-c1").first();
      const fill = await bar.evaluate((el) => getComputedStyle(el).fill);
      expect(fill).toBe(scheme === "light" ? "rgb(42, 120, 214)" : "rgb(57, 135, 229)");
      const card = await chart(page, "Checks per month").evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(card).toBe(scheme === "light" ? "rgb(255, 255, 255)" : "rgb(31, 29, 24)");
    });
  });
}
