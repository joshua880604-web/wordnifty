import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem("wordnifty-analytics-v1", "deny");
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { (window as any).detailCopy = text; } } });
  });
});

test("meanings load only on demand; details preserve clues, copying and keyboard focus", async ({ page }) => {
  const files: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/meanings/")) files.push(r.url()); });
  await page.goto("/5-letter-words-with-o-in-the-middle/");
  await expect(page.locator(".result-title")).toHaveText("965 words found");
  expect(files).toEqual([]);
  const opener = page.getByRole("button", { name: "Word details for STONE", exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "STONE: word details", exact: true });
  await expect(dialog.getByRole("heading", { name: "Noun", exact: true })).toBeVisible();
  await expect(dialog.getByLabel("O in position 3", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Open English Wordnet 2025", exact: true })).toHaveAttribute("href", "/dictionary/#meanings");
  expect(files).toHaveLength(2);
  expect(files.every((url) => !url.includes("STONE") && !url.includes("stone"))).toBe(true);
  await dialog.getByRole("button", { name: "Copy selection", exact: true }).click();
  await expect(dialog.locator(".word-detail-copy-status")).toHaveText("STONE copied.");
  expect(await page.evaluate(() => (window as any).detailCopy)).toBe("STONE");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue("??O??");
  await expect(page.locator(".result-title")).toHaveText("965 words found");
  await opener.click();
  await expect(dialog.getByRole("heading", { name: "Noun", exact: true })).toBeVisible();
  expect(files).toHaveLength(2);
});

test("missing exact definitions keep the word and spelling details available", async ({ page }) => {
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern", { exact: true }).fill("CRWTH");
  await expect(page.locator(".result-title")).toHaveText("1 word found");
  await page.getByRole("button", { name: "Word details for CRWTH", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".meaning-unavailable")).toContainText("It remains a match in our word list");
  await expect(dialog.locator(".word-spelling")).toContainText("5 letters · 0 AEIOU occurrences");
  await dialog.getByRole("button", { name: "Close word details", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copy CRWTH", exact: true })).toBeVisible();
});

test("failed optional downloads can retry without changing the result set", async ({ page }) => {
  let tries = 0;
  await page.route("**/meanings/meanings-st-*.json", async (route) => {
    if (++tries === 1) await route.abort();
    else await route.continue();
  });
  await page.goto("/5-letter-words-with-o-in-the-middle/");
  await page.getByRole("button", { name: "Word details for STONE", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Retry meanings", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Noun", exact: true })).toBeVisible();
  await expect(page.locator(".result-title")).toHaveText("965 words found");
  expect(tries).toBe(2);
});

test("a late response for a closed detail cannot replace the next selection", async ({ page }) => {
  let held = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/meanings/meanings-st-*.json", async (route) => { held = true; await gate; await route.continue(); });
  await page.goto("/5-letter-words-with-o-in-the-middle/");
  await page.getByRole("button", { name: "Word details for STONE", exact: true }).click();
  await expect.poll(() => held).toBe(true);
  await page.getByRole("button", { name: "Close word details", exact: true }).click();
  await page.getByLabel("Your pattern", { exact: true }).fill("EPOCH");
  await page.getByRole("button", { name: "Word details for EPOCH", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "EPOCH: word details", exact: true });
  await expect(dialog.getByRole("heading", { name: "Noun", exact: true })).toBeVisible();
  const response = page.waitForResponse((r) => r.url().includes("/meanings/meanings-st-"));
  release();
  await response;
  await expect(dialog.getByRole("heading", { name: "EPOCH", exact: true })).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "STONE", exact: true })).toHaveCount(0);
});

test("pair details show separate word meanings and fit a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto("/anagram-solver/");
  await page.getByRole("button", { name: "Try RAIL SAFETY → FAIRY TALES", exact: true }).click();
  await page.getByRole("button", { name: "Word details for FAIRY TALES", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("each word separately, not the phrase");
  await expect(dialog.locator(".word-detail-entry")).toHaveCount(2);
  await expect(dialog.getByRole("heading", { name: "FAIRY", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close word details", exact: true })).toBeInViewport();
  await expect(dialog.getByRole("button", { name: "Copy selection", exact: true })).toBeInViewport();
  await dialog.locator(".word-details-content").evaluate((e) => { e.scrollTop = e.scrollHeight; });
  await expect(dialog.getByRole("button", { name: "Close word details", exact: true })).toBeInViewport();
  await dialog.getByRole("button", { name: "Copy selection", exact: true }).click();
  expect(await page.evaluate(() => (window as any).detailCopy)).toBe("FAIRY TALES");
  expect(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
