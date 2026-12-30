// Retakes the README screenshots in docs/screenshots/ from made-up sample data.
//
//   npx playwright install chromium   # once, if you haven't already
//   node scripts/take-screenshots.js
//
// It starts the dev server itself if one isn't already running on port 5173, loads
// the sample hives below through "Restore backup" (so your own log is never
// touched), pretends today is TODAY, and saves the PNGs over the old ones.
// Everything shown is invented: the sites, hives and people do not exist.

import { Buffer } from "node:buffer";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const BASE = "http://localhost:5173";
const OUT = fileURLToPath(new URL("../docs/screenshots/", import.meta.url));
const TODAY = new Date("2026-12-17T12:00:00");
const PHONE = { width: 390, height: 844 };

const row = (date, yard, hive, extra = {}) => ({
  Date: date,
  "Yard #": yard,
  "Hive ID": hive,
  Initials: "AB",
  Group: "Pollination",
  Notes: "",
  ...extra,
});

const SAMPLE = [
  row("2026-10-06", "Orchard", "1", { Temperament: "Calm", "Brood Coverage %": "40", Population: "Medium", "Mite Method": "Alcohol wash", "Bees Sampled": "300", "Mites Counted": "3", "Mites per 100 Bees": "1", "Honey Level": "Low", Notes: "Strong, plenty of eggs." }),
  row("2026-10-14", "Hilltop", "3", { Temperament: "Calm", "Brood Coverage %": "35", Population: "Low", Group: "Home hive" }),
  row("2026-10-20", "Orchard", "2", { Temperament: "Calm", "Brood Coverage %": "30", Population: "Medium", Feeding: "Syrup" }),
  row("2026-10-28", "Hilltop", "1", { Temperament: "Lively", "Brood Coverage %": "50", Population: "Heavy", "Mite Method": "Sugar roll", "Bees Sampled": "300", "Mites Counted": "6", "Mites per 100 Bees": "2", Group: "Home hive" }),
  row("2026-11-12", "Hilltop", "2", { Temperament: "Calm", "Brood Coverage %": "60", Population: "Heavy", Group: "Home hive" }),
  row("2026-11-24", "Orchard", "1", { Temperament: "Calm", "Brood Coverage %": "55", Population: "Heavy", "Mite Method": "Alcohol wash", "Bees Sampled": "300", "Mites Counted": "9", "Mites per 100 Bees": "3", Treatments: "Oxalic acid", Notes: "Mite count over the line, treated." }),
  row("2026-12-02", "Hilltop", "1", { Temperament: "Calm", "Brood Coverage %": "65", Population: "Heavy", Feeding: "Patties", Group: "Home hive" }),
  row("2026-12-10", "Orchard", "2", { Temperament: "Calm", "Brood Coverage %": "45", Population: "Medium", "Mite Method": "Alcohol wash", "Bees Sampled": "300", "Mites Counted": "2", "Mites per 100 Bees": "0.7" }),
  row("2026-12-15", "Hilltop", "2", { Temperament: "Lively", "Brood Coverage %": "70", Population: "Heavy", "Honey Level": "Good", Group: "Home hive" }),
];

// Is the dev server answering?
const isUp = () =>
  fetch(BASE).then(
    (r) => r.ok,
    () => false,
  );

async function startServer() {
  if (await isUp()) return () => {};
  const child = spawn("npm", ["run", "dev", "--", "--port", "5173", "--strictPort", "--host"], {
    shell: true,
    stdio: "ignore",
  });
  for (let i = 0; i < 60 && !(await isUp()); i++) await new Promise((r) => setTimeout(r, 500));
  if (!(await isUp())) throw new Error("The dev server did not start on port 5173.");
  return () => {
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
    else child.kill();
  };
}

// A fresh phone-sized browser with the sample hives restored, ready to shoot.
async function open(browser, { dark = false, seed = true } = {}) {
  const context = await browser.newContext({
    viewport: PHONE,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: dark ? "dark" : "light",
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(TODAY);
  await page.goto(BASE);
  await page.getByText("No inspections logged yet").waitFor();
  if (seed) {
    await page.locator('input[type="file"]').setInputFiles({
      name: "sample.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ app: "hive-logbook", inspections: SAMPLE })),
    });
    await page.locator(".hive-count-badge").filter({ hasText: String(SAMPLE.length) }).waitFor();
  }
  return { context, page };
}

const section = (page, title) =>
  page
    .locator(".hive-section")
    .filter({ has: page.locator(".hive-section__title", { hasText: new RegExp(`^${title}$`) }) });

async function shoot(browser, name, options, work) {
  const { context, page } = await open(browser, options);
  try {
    const target = await work(page);
    const path = `${OUT}${name}.png`;
    if (target) await target.screenshot({ path });
    else await page.screenshot({ path });
    console.log(`saved ${name}.png`);
  } finally {
    await context.close();
  }
}

mkdirSync(OUT, { recursive: true });
const stopServer = await startServer();
const browser = await chromium.launch();
try {
  // The empty form, with the Yard # and Hive ID boxes near the top.
  await shoot(browser, "form", {}, async (page) => {
    await page.locator("#field-yardNo").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.evaluate(() => window.scrollBy(0, -60));
  });

  await shoot(browser, "mite", { seed: false }, async (page) => {
    const card = section(page, "Mite check");
    await card.getByText("Alcohol wash", { exact: true }).click();
    await page.locator("#field-miteBees").fill("300");
    await page.locator("#field-miteCount").fill("9");
    return card;
  });

  await shoot(browser, "log", {}, async (page) => page.locator(".hive-log-section"));

  await shoot(browser, "edit", {}, async (page) => {
    await page.locator(".hive-log-section [aria-expanded]").first().click();
    await page.getByRole("button", { name: "Edit details" }).first().click();
    return page.locator(".hive-edit");
  });

  await shoot(browser, "checks", { seed: false }, async (page) => {
    // A Hive ID is checked first, so give one or that is the only message shown.
    await page.locator("#field-hiveId").fill("3");
    await page.locator("#field-broodPct").fill("150");
    await page.getByRole("button", { name: "+ Add to log" }).click();
    const card = section(page, "Condition");
    await card.locator(".hive-field-error").waitFor();
    return card;
  });

  await shoot(browser, "storage", { seed: false }, async (page) => {
    const card = section(page, "Additions");
    await card.getByLabel("Removed to storage").check();
    await card.locator(".hive-field", { hasText: "FD boxes" }).locator("input").fill("4");
    await card.locator(".hive-field", { hasText: "3/4 boxes" }).locator("input").fill("2");
    await card.getByLabel("Lid").check();
    await card.getByLabel("Strap").check();
    return card;
  });

  // Views added since the first set of screenshots.
  await shoot(browser, "hives", {}, async (page) => {
    await page.getByRole("button", { name: /^Hives/ }).click();
    return page.locator(".hive-status");
  });

  await shoot(browser, "season", {}, async (page) => {
    await page.getByRole("button", { name: "Season", exact: true }).click();
    await page.getByText(/checks in/).first().waitFor();
    // Page only: the graphs are long, so the top of the view is what shows.
    return null;
  });

  await shoot(browser, "gear", {}, async (page) => {
    await page.getByRole("button", { name: "Gear", exact: true }).click();
    await page.getByText("Gear checklist").waitFor();
    return null;
  });

  // The same Hives view in dark mode (the app follows the phone's setting).
  await shoot(browser, "dark", { dark: true }, async (page) => {
    await page.getByRole("button", { name: /^Hives/ }).click();
    await page.locator(".hive-status").waitFor();
    return null;
  });
} finally {
  await browser.close();
  stopServer();
}
