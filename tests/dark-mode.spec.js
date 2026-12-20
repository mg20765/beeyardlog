import { test, expect } from "@playwright/test";

// The app follows the phone's light or dark setting, and the Appearance choice in
// the Gear view can override it. Everything stays readable in both.

// "Today" is fixed so the number of days is the same on every run.
const TODAY = new Date("2026-12-17T12:00:00");

// How bright a colour is, 0 (black) to 1 (white).
const brightness = (rgb) => {
  const [r, g, b] = rgb.match(/[\d.]+/g).map(Number);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

const pageBackground = (page) => page.locator(".hive-app").evaluate((el) => getComputedStyle(el).backgroundColor);
const pageText = (page) => page.locator(".hive-app").evaluate((el) => getComputedStyle(el).color);

// The contrast ratio between an element's text and what is behind it, worked out in
// the page from the real colours on screen.
async function contrast(locator) {
  return locator.first().evaluate((el) => {
    const parse = (c) => {
      const p = c.match(/[\d.]+/g).map(Number);
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const lum = ({ r, g, b }) => {
      const f = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    // Paint the layers behind the text, from the first solid one down to the element.
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const bg = parse(getComputedStyle(n).backgroundColor);
      if (bg.a > 0) layers.unshift(bg);
      if (bg.a >= 0.99) break;
    }
    let base = layers.length && layers[0].a >= 0.99 ? layers.shift() : { r: 255, g: 255, b: 255, a: 1 };
    for (const l of layers) {
      base = {
        r: l.r * l.a + base.r * (1 - l.a),
        g: l.g * l.a + base.g * (1 - l.a),
        b: l.b * l.a + base.b * (1 - l.a),
        a: 1,
      };
    }
    const fg = parse(getComputedStyle(el).color);
    const [hi, lo] = [lum(fg), lum(base)].sort((a, b) => b - a);
    return (hi + 0.05) / (lo + 0.05);
  });
}

async function saveEntry(page, { yard = "Amb", hive = "1", date = "2026-12-01", group = "" } = {}) {
  await page.locator("#field-yardNo").fill(yard);
  await page.locator("#field-hiveId").fill(hive);
  await page.locator("#field-date").fill(date);
  await page.locator("#field-group").fill(group);
  await page.getByRole("button", { name: "+ Add to log" }).click();
  await page.getByRole("button", { name: "Add anyway" }).click();
  // Wait for the form to reset, so the next step cannot be wiped by it.
  await expect(page.locator("#field-hiveId")).toHaveValue("");
  await expect(page.locator(".hive-log-title", { hasText: hive }).first()).toBeVisible();
}

const openGear = (page) => page.getByRole("button", { name: "Gear", exact: true }).click();
const appearance = (page, name) =>
  page.getByRole("group", { name: "Appearance" }).getByRole("button", { name, exact: true });

async function start(page) {
  await page.clock.setFixedTime(TODAY);
  await page.goto("/");
  await expect(page.getByText("No inspections logged yet")).toBeVisible();
}

test.describe("following the phone", () => {
  test.describe("when the phone is in dark mode", () => {
    test.use({ colorScheme: "dark" });

    test("the app is dark, with light text", async ({ page }) => {
      await start(page);
      expect(brightness(await pageBackground(page))).toBeLessThan(0.25);
      expect(brightness(await pageText(page))).toBeGreaterThan(0.7);
      await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.*/);
    });

    test("the phone's own controls (dates, drop-downs) are dark too", async ({ page }) => {
      await start(page);
      const scheme = await page.locator("html").evaluate((el) => getComputedStyle(el).colorScheme);
      expect(scheme).toContain("dark");
    });
  });

  test.describe("when the phone is in light mode", () => {
    test.use({ colorScheme: "light" });

    test("the app is light, as it always was", async ({ page }) => {
      await start(page);
      expect(brightness(await pageBackground(page))).toBeGreaterThan(0.85);
      expect(brightness(await pageText(page))).toBeLessThan(0.3);
    });
  });
});

test.describe("the Appearance choice", () => {
  test.use({ colorScheme: "light" });

  test("is in the Gear view, with Match my phone chosen to begin with", async ({ page }) => {
    await start(page);
    await openGear(page);
    await expect(page.getByRole("group", { name: "Appearance" })).toBeVisible();
    await expect(appearance(page, "Match my phone")).toHaveAttribute("aria-pressed", "true");
    await expect(appearance(page, "Dark")).toHaveAttribute("aria-pressed", "false");
  });

  test("Dark makes the app dark even when the phone is light, and is remembered", async ({ page }) => {
    await start(page);
    await openGear(page);
    await appearance(page, "Dark").click();
    expect(brightness(await pageBackground(page))).toBeLessThan(0.25);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.reload();
    expect(brightness(await pageBackground(page))).toBeLessThan(0.25);
    await openGear(page);
    await expect(appearance(page, "Dark")).toHaveAttribute("aria-pressed", "true");
  });

  test("Match my phone goes back to following it", async ({ page }) => {
    await start(page);
    await openGear(page);
    await appearance(page, "Dark").click();
    await appearance(page, "Match my phone").click();
    expect(brightness(await pageBackground(page))).toBeGreaterThan(0.85);
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.*/);
  });

  test("the buttons are easy to tap", async ({ page }) => {
    await start(page);
    await openGear(page);
    for (const name of ["Match my phone", "Light", "Dark"]) {
      expect((await appearance(page, name).boundingBox()).height).toBeGreaterThanOrEqual(48);
    }
  });
});

test.describe("Light chosen while the phone is dark", () => {
  test.use({ colorScheme: "dark" });

  test("makes the app light", async ({ page }) => {
    await start(page);
    await openGear(page);
    await appearance(page, "Light").click();
    expect(brightness(await pageBackground(page))).toBeGreaterThan(0.85);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});

// Every coloured message must be readable in both modes.
for (const scheme of ["light", "dark"]) {
  test.describe(`readability in ${scheme} mode`, () => {
    test.use({ colorScheme: scheme });

    test("the red backup warning", async ({ page }) => {
      await start(page);
      await saveEntry(page);
      const ratio = await contrast(page.locator(".hive-save-status--alert"));
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    test("the green, up-to-date backup line", async ({ page }) => {
      await start(page);
      await saveEntry(page);
      await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Backup (JSON)" }).click()]);
      expect(await contrast(page.locator(".hive-save-status--ok"))).toBeGreaterThanOrEqual(4.5);
    });

    test("the amber 'Did you mean' hint", async ({ page }) => {
      await start(page);
      await page.locator("#field-group").fill("Pollnation");
      expect(await contrast(page.locator(".hive-did-you-mean"))).toBeGreaterThanOrEqual(4.5);
    });

    test("the blue message about missing details", async ({ page }) => {
      await start(page);
      await page.locator("#field-hiveId").fill("1");
      await page.getByRole("button", { name: "+ Add to log" }).click();
      expect(await contrast(page.locator(".hive-missing-warning p").first())).toBeGreaterThanOrEqual(4.5);
    });

    test("the due warnings in the Hives view", async ({ page }) => {
      await start(page);
      await saveEntry(page, { date: "2026-09-01" });
      await page.getByRole("button", { name: /^Hives/ }).click();
      expect(await contrast(page.locator(".hive-status-banner--due"))).toBeGreaterThanOrEqual(4.5);
      expect(await contrast(page.locator(".hive-status-flag"))).toBeGreaterThanOrEqual(4.5);
    });

    test("the expiry warning at the top", async ({ page }) => {
      await start(page);
      await openGear(page);
      await page.getByLabel("I carry an EpiPen").check();
      await page.getByLabel("EpiPen expiry date").fill("2026-11-01");
      expect(await contrast(page.locator(".hive-expiry-banner--expired .hive-expiry-title"))).toBeGreaterThanOrEqual(4.5);
    });

    test("the Tidy names result message", async ({ page }) => {
      await start(page);
      await saveEntry(page, { group: "Pollnation" });
      await page.getByRole("button", { name: /^Hives/ }).click();
      await page.getByRole("button", { name: "Tidy names" }).click();
      await page.getByRole("group", { name: "What to fix" }).getByRole("button", { name: "Group", exact: true }).click();
      await page.locator("#tidy-from").selectOption({ label: "Pollnation (1 entry)" });
      await page.locator("#tidy-to").fill("Pollination");
      expect(await contrast(page.locator(".hive-tidy-preview"))).toBeGreaterThanOrEqual(4.5);
      await page.getByRole("button", { name: "Rename", exact: true }).click();
      expect(await contrast(page.locator(".hive-tidy-done"))).toBeGreaterThanOrEqual(4.5);
    });
  });
}

test.describe("everyday text in dark mode", () => {
  test.use({ colorScheme: "dark" });

  test("labels, hints and the main text are easy to read", async ({ page }) => {
    await start(page);
    expect(await contrast(page.locator(".hive-section__title").first())).toBeGreaterThanOrEqual(4.5);
    expect(await contrast(page.locator(".hive-label").first())).toBeGreaterThanOrEqual(4.5);
    expect(await contrast(page.locator(".hive-btn-hint").first())).toBeGreaterThanOrEqual(4.5);
    expect(await contrast(page.locator(".hive-input").first())).toBeGreaterThanOrEqual(4.5);
  });

  test("the tap-to-pick buttons are readable, chosen or not", async ({ page }) => {
    await start(page);
    await page.locator("#field-group").fill("Pollination");
    const chosen = page.getByRole("group", { name: "Groups" }).getByRole("button", { name: "Pollination", exact: true });
    const other = page.getByRole("group", { name: "Groups" }).getByRole("button", { name: "Home hive", exact: true });
    expect(await contrast(chosen)).toBeGreaterThanOrEqual(3);
    expect(await contrast(other)).toBeGreaterThanOrEqual(4.5);
  });
});
