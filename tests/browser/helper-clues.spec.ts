import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem("wordnifty-analytics-v1", "deny"));
});

test("conflicts identify related rounds and review focuses a tile without changing feedback", async ({ page }) => {
  await page.goto("/five-letter-word-helper/#example=repeated-letter-clues");
  await expect(page.getByRole("button", { name: "Copy APPLE", exact: true })).toBeVisible();
  await expect(page.locator(".helper-conflict")).toBeHidden();
  await page.getByLabel("Enter a five-letter guess", { exact: true }).fill("ARISE");
  await page.getByRole("button", { name: "Add round", exact: true }).click();
  const notice = page.locator(".helper-conflict");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("Round 1 places A at position 1 in green, but round 2 marks that same letter and position gray");
  await expect(page.locator(".result-title")).toHaveText("0 candidates");
  const before = await page.locator(".feedback-tile").evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute("aria-label")));
  await notice.getByRole("button", { name: "Review round 1", exact: true }).click();
  await expect(page.locator(".feedback-tile").nth(0)).toBeFocused();
  await expect(page.locator(".feedback-tile").nth(0)).toHaveAttribute("aria-describedby", "helper-conflict-message");
  await notice.getByRole("button", { name: "Review round 2", exact: true }).click();
  await expect(page.locator(".feedback-tile").nth(5)).toBeFocused();
  expect(await page.locator(".feedback-tile").evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute("aria-label")))).toEqual(before);
  // Correct ARISE to the actual feedback for APPLE, retaining all other clues.
  for (const i of [5, 9]) {
    await page.locator(".feedback-tile").nth(i).click();
    await page.locator(".feedback-tile").nth(i).click();
  }
  await expect(notice).toBeHidden();
  await expect(page.locator(".conflicting-clue")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy APPLE", exact: true })).toBeVisible();
});

test("repeated-copy order is explained without excluding valid yellow-plus-gray feedback", async ({ page }) => {
  await page.goto("/five-letter-word-helper/");
  await page.getByLabel("Enter a five-letter guess", { exact: true }).fill("SHEEP");
  await page.getByRole("button", { name: "Add round", exact: true }).click();
  await page.locator(".feedback-tile").nth(3).click();
  await expect(page.locator(".helper-conflict")).toContainText("E is gray at position 3 but yellow at position 4");
  await page.getByRole("button", { name: "Review round 1", exact: true }).click();
  await expect(page.locator(".feedback-tile").nth(2)).toBeFocused();
  // Swap to yellow, gray: one E is required, without a second copy.
  await page.locator(".feedback-tile").nth(2).click();
  await page.locator(".feedback-tile").nth(3).click();
  await page.locator(".feedback-tile").nth(3).click();
  await expect(page.locator(".helper-conflict")).toBeHidden();
  await expect(page.locator(".feedback-tile").nth(2)).toHaveClass(/yellow/);
  await expect(page.locator(".feedback-tile").nth(3)).toHaveClass(/gray/);
});

test("a dictionary miss alone does not accuse the user of contradictory colors", async ({ page }) => {
  await page.goto("/five-letter-word-helper/");
  await page.getByLabel("Enter a five-letter guess", { exact: true }).fill("ZZZZZ");
  await page.getByRole("button", { name: "Add round", exact: true }).click();
  for (let i = 0; i < 5; i++) {
    await page.locator(".feedback-tile").nth(i).click();
    await page.locator(".feedback-tile").nth(i).click();
  }
  await expect(page.locator(".result-title")).toHaveText("0 candidates");
  await expect(page.getByRole("status")).toContainText("match no dictionary entry");
  await expect(page.locator(".helper-conflict")).toBeHidden();
});

test("conflicts restore, disappear on removal, return on undo, and reset at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/five-letter-word-helper/#example=repeated-letter-clues");
  await page.getByLabel("Enter a five-letter guess", { exact: true }).fill("ARISE");
  await page.getByRole("button", { name: "Add round", exact: true }).click();
  await expect(page.locator(".helper-conflict")).toBeVisible();
  await page.reload();
  await expect(page.locator(".guess-round")).toHaveCount(2);
  await expect(page.locator(".helper-conflict")).toBeVisible();
  await page.getByRole("button", { name: "Review round 2", exact: true }).click();
  await expect(page.locator(".feedback-tile").nth(5)).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Remove round 2", exact: true }).click();
  await expect(page.locator(".helper-conflict")).toBeHidden();
  await page.getByRole("button", { name: "Undo last change", exact: true }).click();
  await expect(page.locator(".helper-conflict")).toBeVisible();
  await page.getByRole("button", { name: "Reset all rounds", exact: true }).click();
  await expect(page.locator(".helper-conflict")).toBeHidden();
  await expect(page.locator(".conflicting-clue")).toHaveCount(0);
  await expect(page.locator(".guess-round")).toHaveCount(0);
});
