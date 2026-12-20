import { test, expect } from "@playwright/test";

// Under the Site, Hive, Initials and Group boxes there are buttons to tap, built
// from what has been logged, so names are picked rather than typed. A box can
// still be typed in for something new, and a near-miss shows "Did you mean...?".

// "Today" is fixed so the number of days is the same on every run.
const TODAY = new Date("2026-12-17T12:00:00");

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(TODAY);
  await page.goto("/");
  await expect(page.getByText("No inspections logged yet")).toBeVisible();
});

const yardBox = (page) => page.locator("#field-yardNo");
const hiveBox = (page) => page.locator("#field-hiveId");
const initialsBox = (page) => page.locator("#field-initials");
const groupBox = (page) => page.locator("#field-group");
const chipsFor = (page, name) => page.getByRole("group", { name });
const chip = (page, group, name) => chipsFor(page, group).getByRole("button", { name, exact: true });

async function saveEntry(page, { yard, hive, date = "2026-12-01", initials, group }) {
  await yardBox(page).fill(yard);
  await hiveBox(page).fill(hive);
  await page.locator("#field-date").fill(date);
  if (initials !== undefined) await initialsBox(page).fill(initials);
  if (group !== undefined) await groupBox(page).fill(group);
  await page.getByRole("button", { name: "+ Add to log" }).click();
  await page.getByRole("button", { name: "Add anyway" }).click();
  // Wait for the form to reset, so the next step cannot be wiped by it.
  await expect(page.locator("#field-hiveId")).toHaveValue("");
  await expect(page.locator(".hive-log-title", { hasText: hive }).first()).toBeVisible();
}

test.describe("sites", () => {
  test("show the sites already used, newest first, and tapping one fills the box", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "1", date: "2026-11-01" });
    await saveEntry(page, { yard: "Wnd", hive: "1", date: "2026-12-01" });
    const buttons = chipsFor(page, "Sites").getByRole("button");
    await expect(buttons).toHaveText(["Wnd", "Amb"]);

    await chip(page, "Sites", "Amb").click();
    await expect(yardBox(page)).toHaveValue("Amb");
  });

  test("the button for the site in the box shows as chosen", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "1" });
    await yardBox(page).fill("Amb");
    await expect(chip(page, "Sites", "Amb")).toHaveAttribute("aria-pressed", "true");
    await yardBox(page).fill("Other");
    await expect(chip(page, "Sites", "Amb")).toHaveAttribute("aria-pressed", "false");
  });

  test("there are no site buttons before anything has been logged", async ({ page }) => {
    await expect(chipsFor(page, "Sites")).toHaveCount(0);
  });
});

test.describe("hives", () => {
  test("show only the hives at the chosen site, and tapping one fills the box", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "Dino", date: "2026-11-01" });
    await saveEntry(page, { yard: "Amb", hive: "Tovy", date: "2026-12-01" });
    await saveEntry(page, { yard: "Wnd", hive: "1", date: "2026-12-02" });

    await expect(chipsFor(page, "Hives at this site")).toHaveCount(0); // no site chosen yet
    await chip(page, "Sites", "Amb").click();
    await expect(chipsFor(page, "Hives at this site").getByRole("button")).toHaveText(["Tovy", "Dino"]);

    await chip(page, "Hives at this site", "Dino").click();
    await expect(hiveBox(page)).toHaveValue("Dino");
  });

  test("change when the site changes", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "Dino" });
    await saveEntry(page, { yard: "Wnd", hive: "1" });
    await yardBox(page).fill("Wnd");
    await expect(chipsFor(page, "Hives at this site").getByRole("button")).toHaveText(["1"]);
  });
});

test.describe("initials", () => {
  test("show who has used the app, and tapping one switches to them", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "1", initials: "MG", date: "2026-11-01" });
    await saveEntry(page, { yard: "Amb", hive: "2", initials: "JB", date: "2026-12-01" });
    await expect(chipsFor(page, "People").getByRole("button")).toHaveText(["JB", "MG"]);
    await chip(page, "People", "MG").click();
    await expect(initialsBox(page)).toHaveValue("MG");
  });

  test("there are no people buttons when nobody uses initials", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "1", initials: "" });
    await expect(chipsFor(page, "People")).toHaveCount(0);
  });
});

test.describe("groups", () => {
  test("offer No group and the usual groups from the start", async ({ page }) => {
    await expect(chipsFor(page, "Groups").getByRole("button")).toHaveText([
      "No group",
      "Pollination",
      "Home hive",
      "Hive host",
      "Early sites",
      "Late sites",
    ]);
  });

  test("tapping one fills the Group box, and the one in the box shows as chosen", async ({ page }) => {
    await chip(page, "Groups", "Hive host").click();
    await expect(groupBox(page)).toHaveValue("Hive host");
    await expect(chip(page, "Groups", "Hive host")).toHaveAttribute("aria-pressed", "true");
    await expect(chip(page, "Groups", "Pollination")).toHaveAttribute("aria-pressed", "false");
  });

  test("a group you made up is offered next time, after the usual ones", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "1", group: "Orchard" });
    const names = await chipsFor(page, "Groups").getByRole("button").allTextContents();
    expect(names.slice(0, 6)).toEqual(["No group", "Pollination", "Home hive", "Hive host", "Early sites", "Late sites"]);
    expect(names[6]).toBe("Orchard");
  });

  test("No group is saved on the entry, and is a choice in the Hives view", async ({ page }) => {
    await chip(page, "Groups", "No group").click();
    await saveEntry(page, { yard: "Amb", hive: "1", date: "2026-12-10", group: "No group" });
    await saveEntry(page, { yard: "Amb", hive: "2", date: "2026-12-10", group: "Pollination" });

    // Newest first, so hive 2 (saved last) is the top row and hive 1 is the second.
    await page.locator(".hive-log-row").nth(1).click();
    await expect(page.locator(".hive-log-detail").first()).toContainText("No group");

    await page.getByRole("button", { name: /^Hives/ }).click();
    const options = await page.getByLabel("Group").locator("option").allTextContents();
    expect(options).toContain("No group");
    expect(options).toContain("Pollination");
    await page.getByLabel("Group").selectOption("No group");
    await expect(page.locator(".hive-status-row")).toHaveCount(1);
    await expect(page.locator(".hive-status-row")).toContainText("Amb · 1");
  });

  test("follow the hive: picking a hive fills in that hive's group", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "Dino", group: "Pollination", date: "2026-11-01" });
    await saveEntry(page, { yard: "Amb", hive: "Moustache", group: "Home hive", date: "2026-11-02" });

    await chip(page, "Sites", "Amb").click();
    await chip(page, "Hives at this site", "Dino").click();
    await expect(groupBox(page)).toHaveValue("Pollination");
    await chip(page, "Hives at this site", "Moustache").click();
    await expect(groupBox(page)).toHaveValue("Home hive");
  });

  test("a hive marked No group is not given its site's group", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "Dino", group: "Pollination", date: "2026-11-01" });
    await saveEntry(page, { yard: "Amb", hive: "Plain", group: "No group", date: "2026-11-02" });
    await yardBox(page).fill("Amb");
    await hiveBox(page).fill("Plain");
    await expect(groupBox(page)).toHaveValue("No group");
  });
});

test.describe("did you mean", () => {
  const hint = (page) => page.locator(".hive-did-you-mean");

  test("a near-miss group offers the right one, and one tap fixes it", async ({ page }) => {
    await groupBox(page).fill("Pollnation");
    await expect(hint(page)).toContainText("Did you mean Pollination?");
    await page.getByRole("button", { name: "Use Pollination" }).click();
    await expect(groupBox(page)).toHaveValue("Pollination");
    await expect(hint(page)).toHaveCount(0);
  });

  test("a near-miss site offers one you have used", async ({ page }) => {
    await saveEntry(page, { yard: "Wnd", hive: "1" });
    await yardBox(page).fill("Wnnd");
    await expect(hint(page)).toContainText("Did you mean Wnd?");
    await page.getByRole("button", { name: "Use Wnd" }).click();
    await expect(yardBox(page)).toHaveValue("Wnd");
  });

  test("a near-miss hive offers one used at that site", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "Moustache" });
    await yardBox(page).fill("Amb");
    await hiveBox(page).fill("Moustach");
    await expect(hint(page)).toContainText("Did you mean Moustache?");
  });

  test("says nothing for a name that is already right, in any capitals", async ({ page }) => {
    await groupBox(page).fill("pollination");
    await expect(hint(page)).toHaveCount(0);
    await saveEntry(page, { yard: "Wnd", hive: "1" });
    await yardBox(page).fill("WND");
    await expect(hint(page)).toHaveCount(0);
  });

  test("says nothing for a brand-new name, or for another number", async ({ page }) => {
    await groupBox(page).fill("Orchard");
    await expect(hint(page)).toHaveCount(0);
    await saveEntry(page, { yard: "Amb", hive: "1" });
    await yardBox(page).fill("Amb");
    await hiveBox(page).fill("12");
    await expect(hint(page)).toHaveCount(0);
  });

  test("the suggestion does not stop you saving what you typed", async ({ page }) => {
    await groupBox(page).fill("Pollnation");
    await saveEntry(page, { yard: "Amb", hive: "1", group: "Pollnation" });
    await page.locator(".hive-log-row").first().click();
    await expect(page.locator(".hive-log-detail").first()).toContainText("Pollnation");
  });
});

test.describe("the buttons are easy to tap", () => {
  test("every button is at least 48 pixels tall", async ({ page }) => {
    await saveEntry(page, { yard: "Amb", hive: "Dino", initials: "MG", group: "Pollination" });
    await yardBox(page).fill("Amb");
    await groupBox(page).fill("Pollnation");
    const buttons = page.locator(".hive-chips button, .hive-did-you-mean button");
    const count = await buttons.count();
    expect(count).toBeGreaterThan(5);
    for (let i = 0; i < count; i++) {
      expect((await buttons.nth(i).boundingBox()).height).toBeGreaterThanOrEqual(48);
    }
  });

  test("the buttons wrap, so the page never scrolls sideways", async ({ page }) => {
    for (let i = 1; i <= 8; i++) {
      await saveEntry(page, { yard: `Site number ${i}`, hive: "1", date: `2026-12-0${i}` });
    }
    const wider = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(wider).toBe(false);
  });
});
