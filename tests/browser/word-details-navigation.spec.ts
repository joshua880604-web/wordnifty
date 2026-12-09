import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem("wordnifty-analytics-v1", "deny");
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { (window as any).navigationCopy = text; } } });
  });
});

test("details follow the current order, stop at both ends, copy the active result and return focus", async ({ page }) => {
  await page.goto("/word-finder/");
  await page.getByLabel("Sort results", { exact: true }).selectOption("alpha");
  await page.getByLabel("Your pattern", { exact: true }).fill("C?T");
  await expect(page.locator(".word-chip")).toHaveCount(4);
  const words = await page.locator(".word-chip").allTextContents();
  const opener = page.getByRole("button", { name: `Word details for ${words[0]}`, exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog");
  const previous = dialog.getByRole("button", { name: "Previous matching result", exact: true });
  const next = dialog.getByRole("button", { name: "Next matching result", exact: true });
  await expect(previous).toBeDisabled();
  await expect(dialog.locator(".word-detail-position")).toHaveText("1 of 4");
  for (let i = 1; i < words.length; i++) {
    await next.click();
    await expect(dialog.getByRole("heading", { name: `${words[i]}: word details`, exact: true })).toBeVisible();
    await expect(dialog.locator(".word-detail-position")).toHaveText(`${i + 1} of 4`);
  }
  await expect(next).toBeDisabled();
  await expect(previous).toBeFocused();
  await dialog.getByRole("button", { name: "Copy selection", exact: true }).click();
  expect(await page.evaluate(() => (window as any).navigationCopy)).toBe(words.at(-1));
  await previous.click();
  await expect(dialog.locator(".word-detail-copy-status")).toBeEmpty();
  await expect(dialog.getByRole("heading", { name: `${words[2]}: word details`, exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue("C?T");
  expect(await page.locator(".word-chip").allTextContents()).toEqual(words);

  await page.getByLabel("Your pattern", { exact: true }).fill("MICE");
  await expect(page.locator(".word-chip")).toHaveCount(1);
  await page.getByRole("button", { name: "Word details for MICE", exact: true }).click();
  await expect(dialog.getByRole("navigation", { name: "Browse matching results", exact: true })).toBeHidden();
  await expect(dialog.getByRole("heading", { name: "MICE: word details", exact: true })).toBeVisible();
});

test("navigation can reach a matching result beyond the visible batch without changing the list", async ({ page }) => {
  await page.goto("/5-letter-words-with-o-in-the-middle/");
  await page.getByLabel("Sort results", { exact: true }).selectOption("alpha");
  await expect(page.locator(".result-panel")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator(".word-chip")).toHaveCount(120);
  const all = (await page.locator(".static-word-list li").allTextContents()).map((w) => w.toUpperCase()).sort();
  expect(all).toHaveLength(965);
  const opener = page.getByRole("button", { name: `Word details for ${all[119]}`, exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".word-detail-position")).toHaveText("120 of 965");
  await dialog.getByRole("button", { name: "Next matching result", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: `${all[120]}: word details`, exact: true })).toBeVisible();
  await expect(dialog.locator(".word-detail-position")).toHaveText("121 of 965");
  await dialog.getByRole("button", { name: "Copy selection", exact: true }).click();
  expect(await page.evaluate(() => (window as any).navigationCopy)).toBe(all[120]);
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await expect(page.locator(".word-chip")).toHaveCount(120);
  await expect(page.locator(".result-title")).toHaveText("965 words found");
});

test("a slow prior result cannot overwrite the next result in the open dialog", async ({ page }) => {
  let held = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/meanings/meanings-ca-*.json", async (route) => { held = true; await gate; await route.continue(); });
  try {
    await page.goto("/word-finder/");
    await page.getByLabel("Sort results", { exact: true }).selectOption("alpha");
    await page.getByLabel("Your pattern", { exact: true }).fill("C?T");
    await expect(page.locator(".word-chip")).toHaveCount(4);
    const words = await page.locator(".word-chip").allTextContents();
    expect(words[0]).toBe("CAT");
    await page.getByRole("button", { name: "Word details for CAT", exact: true }).click();
    await expect.poll(() => held).toBe(true);
    await page.getByRole("button", { name: "Next matching result", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: `${words[1]}: word details`, exact: true })).toBeVisible();
    const response = page.waitForResponse((r) => r.url().includes("/meanings/meanings-ca-"));
    release(); await (await response).finished();
    await expect(dialog.getByRole("heading", { name: "CAT", exact: true })).toHaveCount(0);
    await expect(dialog.locator(".word-detail-position")).toHaveText("2 of 4");
    await dialog.getByRole("button", { name: "Copy selection", exact: true }).click();
    expect(await page.evaluate(() => (window as any).navigationCopy)).toBe(words[1]);
  } finally { release(); }
});

test("pair navigation keeps meanings separate and all actions fit a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/anagram-solver/");
  await page.getByRole("button", { name: "Try a required word", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copy FAIRY TALES", exact: true })).toBeVisible();
  const pairs = await page.locator(".word-chip").allTextContents();
  const i = pairs.indexOf("FAIRY TALES");
  const direction = i < pairs.length - 1 ? 1 : -1;
  const target = pairs[i + direction];
  await page.getByRole("button", { name: "Word details for FAIRY TALES", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator(".word-details-content").evaluate((e) => { e.scrollTop = e.scrollHeight; });
  await dialog.getByRole("button", { name: direction > 0 ? "Next matching result" : "Previous matching result", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: `${target}: word details`, exact: true })).toBeVisible();
  expect(await dialog.locator(".word-details-content").evaluate((e) => e.scrollTop)).toBe(0);
  expect(await dialog.locator(".word-detail-entry > h3").allTextContents()).toEqual(target.split(" "));
  await expect(dialog).toContainText("each word separately, not the phrase");
  for (const name of ["Previous matching result", "Next matching result", "Copy selection", "Close word details"])
    await expect(dialog.getByRole("button", { name, exact: true })).toBeInViewport();
  await dialog.getByRole("button", { name: "Copy selection", exact: true }).click();
  expect(await page.evaluate(() => (window as any).navigationCopy)).toBe(target);
  expect(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Close word details", exact: true }).click();
  await expect(page.getByLabel("Required word", { exact: true })).toHaveValue("FAIRY");
});
