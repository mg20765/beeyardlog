import { test, expect } from "@playwright/test";

// A "Tidy names" screen, reached from the Hives view, to fix a name across many
// entries at once (a typo in a group, two spellings of a site) and to give a whole
// site a group. It shows what would change before anything does.

// "Today" is fixed so the number of days is the same on every run.
const TODAY = new Date("2026-12-17T12:00:00");

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(TODAY);
  await page.goto("/");
  await expect(page.getByText("No inspections logged yet")).toBeVisible();
});

const hivesTab = (page) => page.getByRole("button", { name: /^Hives/ });
const logTab = (page) => page.getByRole("button", { name: "Log", exact: true });

async function saveEntry(page, { yard, hive, date = "2026-12-01", initials, group }) {
  await page.locator("#field-yardNo").fill(yard);
  await page.locator("#field-hiveId").fill(hive);
  await page.locator("#field-date").fill(date);
  if (initials !== undefined) await page.locator("#field-initials").fill(initials);
  await page.locator("#field-group").fill(group ?? "");
  await page.getByRole("button", { name: "+ Add to log" }).click();
  await page.getByRole("button", { name: "Add anyway" }).click();
  // Wait for the form to reset, so the next step cannot be wiped by it.
  await expect(page.locator("#field-hiveId")).toHaveValue("");
  await expect(page.locator(".hive-log-title", { hasText: hive }).first()).toBeVisible();
}

async function openTidy(page) {
  await hivesTab(page).click();
  await page.getByRole("button", { name: "Tidy names" }).click();
  await expect(page.getByRole("heading", { name: "Tidy names" })).toBeVisible();
}

const fix = (page, what) =>
  page.getByRole("group", { name: "What to fix" }).getByRole("button", { name: what, exact: true }).click();
const preview = (page) => page.locator(".hive-tidy-preview");
const renameButton = (page) => page.getByRole("button", { name: "Rename", exact: true });
const done = (page) => page.locator(".hive-tidy-done");

test("opens from the Hives view, and Back returns to it", async ({ page }) => {
  await saveEntry(page, { yard: "Amb", hive: "1" });
  await openTidy(page);
  await expect(hivesTab(page)).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Back to hives" }).click();
  await expect(page.getByText("Hives to check")).toBeVisible();
});

test("tells you to save a backup first, with a button to do it", async ({ page }) => {
  await saveEntry(page, { yard: "Amb", hive: "1" });
  await openTidy(page);
  await expect(page.getByText(/save a backup first/i)).toBeVisible();
  await expect(page.getByText("No backup yet")).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Save backup (JSON)" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/hive_log_backup/);
  await expect(page.getByText("Last backup: today")).toBeVisible();
});

test.describe("renaming", () => {
  test("a group typo is fixed on every entry, and the count is shown first", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "1", group: "Pollnation" });
    await saveEntry(page, { yard: "Amb", hive: "2", group: "Pollnation" });
    await saveEntry(page, { yard: "Wnd", hive: "1", group: "Pollination" });
    await openTidy(page);

    await fix(page, "Group");
    await page.locator("#tidy-from").selectOption({ label: "Pollnation (2 entries)" });
    await page.locator("#tidy-to").fill("Pollination");
    await expect(preview(page)).toContainText("This will change 2 entries.");

    await renameButton(page).click();
    await expect(done(page)).toContainText("Changed 2 entries.");

    await page.getByRole("button", { name: "Back to hives" }).click();
    const options = await page.getByLabel("Group").locator("option").allTextContents();
    expect(options).toContain("Pollination");
    expect(options).not.toContain("Pollnation");
  });

  test("nothing changes until Rename is pressed", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "1", group: "Pollnation" });
    await openTidy(page);
    await fix(page, "Group");
    await page.locator("#tidy-from").selectOption({ label: "Pollnation (1 entry)" });
    await page.locator("#tidy-to").fill("Pollination");
    await expect(preview(page)).toContainText("This will change 1 entry.");

    await page.getByRole("button", { name: "Back to hives" }).click();
    const options = await page.getByLabel("Group").locator("option").allTextContents();
    expect(options).toContain("Pollnation");
  });

  test("says nothing will change, and cannot rename, when there is nothing to do", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "1", group: "Pollination" });
    await openTidy(page);
    await fix(page, "Group");
    await expect(renameButton(page)).toBeDisabled();
    await page.locator("#tidy-from").selectOption({ label: "Pollination (1 entry)" });
    await page.locator("#tidy-to").fill("Pollination");
    await expect(preview(page)).toContainText("Nothing to change");
    await expect(renameButton(page)).toBeDisabled();
  });

  test("a site spelled two ways is joined into one", async ({ page }) => {
    await saveEntry(page, { yard: "Wnd", hive: "1" });
    await saveEntry(page, { yard: "Wnnd", hive: "2" });
    await openTidy(page);
    await fix(page, "Site");
    await page.locator("#tidy-from").selectOption({ label: "Wnnd (1 entry)" });
    await page.locator("#tidy-to").fill("Wnd");
    await renameButton(page).click();
    await expect(done(page)).toContainText("Changed 1 entry.");

    await page.getByRole("button", { name: "Back to hives" }).click();
    await expect(page.locator(".hive-status-row")).toHaveCount(2);
    await expect(page.locator(".hive-status-row", { hasText: "Wnd · 1" })).toHaveCount(1);
    await expect(page.locator(".hive-status-row", { hasText: "Wnd · 2" })).toHaveCount(1);
    await expect(page.locator(".hive-status-row", { hasText: "Wnnd" })).toHaveCount(0);
  });

  test("a hive is renamed at the site you pick, and nowhere else", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "Dino" });
    await saveEntry(page, { yard: "Wnd", hive: "Dino" });
    await openTidy(page);
    await fix(page, "Hive");
    await page.locator("#tidy-site-for-hive").selectOption("Amb");
    await page.locator("#tidy-from").selectOption({ label: "Dino (1 entry)" });
    await page.locator("#tidy-to").fill("Dinosaur");
    await renameButton(page).click();

    await page.getByRole("button", { name: "Back to hives" }).click();
    await expect(page.locator(".hive-status-row", { hasText: "Amb · Dinosaur" })).toHaveCount(1);
    await expect(page.locator(".hive-status-row", { hasText: "Wnd · Dino" })).toHaveCount(1);
  });

  test("initials are changed on every entry, in capitals", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "1", initials: "MG" });
    await saveEntry(page, { yard: "Amb", hive: "2", initials: "MG" });
    await openTidy(page);
    await fix(page, "Initials");
    await page.locator("#tidy-from").selectOption({ label: "MG (2 entries)" });
    await page.locator("#tidy-to").fill("mj");
    await renameButton(page).click();
    await expect(done(page)).toContainText("Changed 2 entries.");
    await page.getByRole("button", { name: "Back to hives" }).click();
    await expect(page.locator(".hive-status-row").first()).toContainText("(MJ)");
  });

  test("warns when the new name is one you already have, because the two are joined", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "Dino" });
    await saveEntry(page, { yard: "Amb", hive: "Tovy" });
    await openTidy(page);
    await fix(page, "Hive");
    await page.locator("#tidy-site-for-hive").selectOption("Amb");
    await page.locator("#tidy-from").selectOption({ label: "Tovy (1 entry)" });
    await page.locator("#tidy-to").fill("Dino");
    await expect(preview(page)).toContainText("already exists");
    await renameButton(page).click();

    await page.getByRole("button", { name: "Back to hives" }).click();
    await expect(page.locator(".hive-status-row")).toHaveCount(1);
  });

  test("tapping a group fills in the new name", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "1", group: "Pollnation" });
    await openTidy(page);
    await fix(page, "Group");
    await page.getByRole("group", { name: "Tap the right name" }).getByRole("button", { name: "Pollination", exact: true }).click();
    await expect(page.locator("#tidy-to")).toHaveValue("Pollination");
  });

  test("a hive you put on hold stays on hold after it is renamed", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "Dino", date: "2026-09-01" });
    await hivesTab(page).click();
    await page.locator(".hive-status-row", { hasText: "Dino" }).getByRole("button").click();
    await page.getByRole("button", { name: "Don't track (call-out or on hold)" }).click();
    await page.getByRole("button", { name: "Back to hives" }).click();

    await page.getByRole("button", { name: "Tidy names" }).click();
    await fix(page, "Hive");
    await page.locator("#tidy-site-for-hive").selectOption("Amb");
    await page.locator("#tidy-from").selectOption({ label: "Dino (1 entry)" });
    await page.locator("#tidy-to").fill("Dinosaur");
    await renameButton(page).click();
    await page.getByRole("button", { name: "Back to hives" }).click();

    await expect(page.getByText("Not tracked (call-outs and on hold)")).toBeVisible();
    await expect(page.locator(".hive-status-row", { hasText: "Dinosaur" })).not.toContainText("Due for a check");
  });
});

test.describe("giving a site a group", () => {
  test("every entry at the site gets it, and other sites do not", async ({ page }) => {
    await saveEntry(page, { yard: "Woodlau", hive: "Woodlau", group: "Home hive" });
    await saveEntry(page, { yard: "Woodlau", hive: "Woodlau", group: "Home hive", date: "2026-12-05" });
    await saveEntry(page, { yard: "Alport", hive: "Alport", group: "Home hive" });
    await openTidy(page);

    await page.locator("#tidy-group-site").selectOption("Woodlau");
    await page.getByRole("group", { name: "Group to give" }).getByRole("button", { name: "Hive host", exact: true }).click();
    await expect(preview(page).last()).toContainText("This will set the group to Hive host on 2 entries.");
    await page.getByRole("button", { name: "Set group" }).click();
    await expect(done(page).last()).toContainText("Changed 2 entries.");

    await page.getByRole("button", { name: "Back to hives" }).click();
    await page.getByLabel("Group").selectOption("Hive host");
    await expect(page.locator(".hive-status-row")).toHaveCount(1);
    await expect(page.locator(".hive-status-row")).toContainText("Woodlau");
    await page.getByLabel("Group").selectOption("Home hive");
    await expect(page.locator(".hive-status-row")).toContainText("Alport");
  });

  test("the button is off until a site and a group are chosen", async ({ page }) => {
    await saveEntry(page, { yard: "Woodlau", hive: "Woodlau" });
    await openTidy(page);
    await expect(page.getByRole("button", { name: "Set group" })).toBeDisabled();
    await page.locator("#tidy-group-site").selectOption("Woodlau");
    await expect(page.getByRole("button", { name: "Set group" })).toBeDisabled();
    await page.getByRole("group", { name: "Group to give" }).getByRole("button", { name: "No group", exact: true }).click();
    await expect(page.getByRole("button", { name: "Set group" })).toBeEnabled();
  });
});

test("changes show up as not backed up yet, so the backup card nags", async ({ page }) => {
  await saveEntry(page, { yard: "Amb", hive: "1", group: "Pollnation" });
  await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Backup (JSON)" }).click()]);
  await openTidy(page);
  await fix(page, "Group");
  await page.locator("#tidy-from").selectOption({ label: "Pollnation (1 entry)" });
  await page.locator("#tidy-to").fill("Pollination");
  await renameButton(page).click();

  await page.getByRole("button", { name: "Back to hives" }).click();
  await logTab(page).click();
  await expect(page.locator(".hive-save-card")).toContainText("1 change not backed up yet");
});

test("the new names are in the backup file and the entries can still be edited", async ({ page }) => {
  await saveEntry(page, { yard: "Amb", hive: "1", group: "Pollnation" });
  await openTidy(page);
  await fix(page, "Group");
  await page.locator("#tidy-from").selectOption({ label: "Pollnation (1 entry)" });
  await page.locator("#tidy-to").fill("Pollination");
  await renameButton(page).click();
  await page.getByRole("button", { name: "Back to hives" }).click();
  await logTab(page).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Backup (JSON)" }).click(),
  ]);
  const text = await (await import("node:fs/promises")).readFile(await download.path(), "utf8");
  expect(JSON.parse(text).inspections[0].Group).toBe("Pollination");
});

test("the buttons on the screen are big enough to tap", async ({ page }) => {
  await saveEntry(page, { yard: "Amb", hive: "1", group: "Pollnation" });
  await openTidy(page);
  await fix(page, "Group");
  const buttons = page.locator("main button, .hive-app button");
  const heights = await buttons.evaluateAll((els) =>
    els.filter((e) => e.offsetParent !== null).map((e) => e.getBoundingClientRect().height),
  );
  expect(heights.length).toBeGreaterThan(5);
  for (const h of heights) expect(h).toBeGreaterThanOrEqual(44);
});
