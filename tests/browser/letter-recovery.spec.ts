import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem("wordnifty-analytics-v1", "deny"));
});

test("allowing shorter rack words changes only use-all and retains the other conditions", async ({ page }) => {
  await page.goto("/word-unscrambler/");
  await page.getByLabel("Your letters", { exact: true }).fill("CAT?");
  await page.getByRole("checkbox", { name: "Use all tiles", exact: true }).check();
  await page.locator(".filters > summary").click();
  await page.getByLabel("Max. length", { exact: true }).fill("3");
  await page.getByLabel("Starts with", { exact: true }).fill("C");
  await page.getByLabel("Contains letters", { exact: true }).fill("A");
  await page.getByRole("button", { name: "Find words", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Letter search suggestions", exact: true });
  await expect(panel).toContainText("requires a 4-letter word");
  await expect(page.locator(".result-title")).toHaveText("0 words found");
  await panel.getByRole("button", { name: "Allow shorter words", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copy CAT", exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Use all tiles", exact: true })).not.toBeChecked();
  await expect(page.getByLabel("Max. length", { exact: true })).toHaveValue("3");
  await expect(page.getByLabel("Starts with", { exact: true })).toHaveValue("C");
  await expect(page.getByLabel("Contains letters", { exact: true })).toHaveValue("A");
  await expect(page.getByLabel("Your letters", { exact: true })).toHaveValue("CAT?");
  await expect(panel).toBeHidden();
});

test("a missing-copy explanation removes one condition and opens its collapsed filter for focus", async ({ page }) => {
  await page.goto("/word-unscrambler/");
  await page.getByLabel("Your letters", { exact: true }).fill("CAT?");
  await page.locator(".filters > summary").click();
  await page.getByLabel("Min. length", { exact: true }).fill("3");
  await page.getByLabel("Max. length", { exact: true }).fill("4");
  await page.getByLabel("Starts with", { exact: true }).fill("ZZ");
  await page.getByLabel("Contains letters", { exact: true }).fill("A");
  await page.getByRole("button", { name: "Find words", exact: true }).click();
  const panel = page.locator(".letter-recovery");
  await expect(panel).toContainText("2 missing copies (Z × 2)");
  await page.locator(".filters > summary").click();
  await panel.getByRole("button", { name: "Remove starting letters", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copy CAT", exact: true })).toBeVisible();
  await expect(page.locator(".filters")).toHaveAttribute("open", "");
  await expect(page.getByLabel("Starts with", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Starts with", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Min. length", { exact: true })).toHaveValue("3");
  await expect(page.getByLabel("Max. length", { exact: true })).toHaveValue("4");
  await expect(page.getByLabel("Contains letters", { exact: true })).toHaveValue("A");
});

test("dictionary download failures do not offer to relax valid constraints", async ({ page }) => {
  await page.route("**/dictionary/manifest.json", (route) => route.abort());
  await page.goto("/word-unscrambler/");
  await page.getByLabel("Your letters", { exact: true }).fill("CAT");
  await page.getByRole("button", { name: "Find words", exact: true }).click();
  await expect(page.locator(".result-title")).toHaveText("Check your search");
  await expect(page.locator(".letter-recovery")).toBeHidden();
  await expect(page.getByRole("button", { name: "Copy all", exact: true })).toBeDisabled();
});

test("anagram blanks transfer to the rack tool without restoring stale destination filters", async ({ page }) => {
  await page.goto("/word-unscrambler/");
  await page.getByLabel("Your letters", { exact: true }).fill("BOOK");
  await page.getByRole("checkbox", { name: "Use all tiles", exact: true }).check();
  await page.goto("/anagram-solver/");
  await page.getByLabel("Your letters", { exact: true }).fill("C?T");
  await page.getByRole("button", { name: "Find anagrams", exact: true }).click();
  const link = page.getByRole("link", { name: "Use blank tiles in Word Unscrambler", exact: true });
  await expect(link).toHaveAttribute("href", "/word-unscrambler/#letters=C%3FT");
  await link.click();
  await expect(page).toHaveURL(/\/word-unscrambler\/#letters=C%3FT$/);
  await expect(page.getByLabel("Your letters", { exact: true })).toHaveValue("C?T");
  await expect(page.getByRole("checkbox", { name: "Use all tiles", exact: true })).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Copy CAT", exact: true })).toBeVisible();
});

test("pair recovery removes only an excluded word and preserves the required word and word lengths", async ({ page }) => {
  await page.goto("/anagram-solver/#example=required-word-anagram");
  await expect(page.getByRole("button", { name: "Copy FAIRY TALES", exact: true })).toBeVisible();
  await page.getByLabel("Min. letters per word", { exact: true }).fill("5");
  await page.getByLabel("Max. letters per word", { exact: true }).fill("5");
  await page.getByLabel("Exclude words", { exact: true }).fill("FAIRY");
  await page.getByRole("button", { name: "Find pairs", exact: true }).click();
  const panel = page.locator(".letter-recovery");
  await expect(panel).toContainText("also excluded");
  await panel.getByRole("button", { name: "Remove excluded words", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copy FAIRY TALES", exact: true })).toBeVisible();
  await expect(page.getByLabel("Required word", { exact: true })).toHaveValue("FAIRY");
  await expect(page.getByLabel("Min. letters per word", { exact: true })).toHaveValue("5");
  await expect(page.getByLabel("Max. letters per word", { exact: true })).toHaveValue("5");
  await expect(page.getByLabel("Your letters", { exact: true })).toHaveValue("RAIL SAFETY");
  await expect(panel).toBeHidden();
});

test("a short pair rack can lower its minimum on mobile and edits invalidate old recovery actions", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/anagram-solver/");
  await page.getByRole("radio", { name: "Two words", exact: true }).check();
  await page.getByLabel("Your letters", { exact: true }).fill("INTO");
  await page.getByRole("button", { name: "Find pairs", exact: true }).click();
  const panel = page.locator(".letter-recovery");
  await expect(panel).toContainText("at least 6 letters");
  await panel.getByRole("button", { name: "Allow 2-letter words", exact: true }).click();
  await expect(page.getByLabel("Min. letters per word", { exact: true })).toHaveValue("2");
  await expect(page.getByRole("button", { name: "Copy IN TO", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByLabel("Required word", { exact: true }).fill("ZZ");
  await page.getByRole("button", { name: "Find pairs", exact: true }).click();
  await expect(panel).toBeVisible();
  await page.getByLabel("Your letters", { exact: true }).fill("ACTOR");
  await expect(panel).toBeHidden();
  await expect(page.getByRole("button", { name: "Copy all", exact: true })).toBeDisabled();
});
