import { test, expect } from "@playwright/test";

// A yard can be a number or a name, and so can a hive. The log shows both, so a
// hive called "Rosie" in the Orchard yard doesn't look like a hive called "Orchard".

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("No inspections logged yet")).toBeVisible();
});

test("the yard box says it takes a number or a name", async ({ page }) => {
  await expect(page.locator("label", { hasText: "Yard #" })).toContainText("or name");
  await expect(page.getByPlaceholder(/^e\.g\. Y2 or /)).toBeVisible();
  await expect(page.getByPlaceholder(/^e\.g\. H1 or /)).toBeVisible();
});

test("a saved entry shows the yard and the hive in the log", async ({ page }) => {
  await page.getByPlaceholder("e.g. Y2").fill("Orchard");
  await page.getByPlaceholder("e.g. H1").fill("Rosie");
  await page.getByRole("button", { name: "+ Add to log" }).click();
  await page.getByRole("button", { name: "Add anyway" }).click();
  await expect(page.locator(".hive-log-title", { hasText: "Orchard · Rosie" })).toBeVisible();
});

test("an entry with no yard shows just the hive", async ({ page }) => {
  await page.getByPlaceholder("e.g. H1").fill("Solo");
  await page.getByRole("button", { name: "+ Add to log" }).click();
  await page.getByRole("button", { name: "Add anyway" }).click();
  const title = page.locator(".hive-log-title", { hasText: "Solo" });
  await expect(title).toBeVisible();
  await expect(title).not.toContainText("·");
});
