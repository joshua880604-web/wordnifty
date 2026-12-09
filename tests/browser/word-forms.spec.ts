import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem("wordnifty-analytics-v1", "deny");
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { (window as any).formCopy = text; } } });
  });
});

test("a form-only spelling shows a labelled headword while copying the selected form", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern", { exact: true }).fill("MICE");
  await page.getByRole("button", { name: "Word details for MICE", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "MICE: word details", exact: true });
  const ref = dialog.locator(".word-form-reference").filter({ hasText: "MOUSE · Noun headword" });
  await expect(ref).toHaveAttribute("open", "");
  await expect(ref.locator(".headword-label")).toHaveText("Meanings of MOUSE");
  await expect(ref.getByRole("heading", { name: "Noun", exact: true })).toBeVisible();
  await expect(ref).toContainText("rodents");
  await expect(dialog.getByRole("button", { name: "Copy selection", exact: true })).toBeInViewport();
  await dialog.getByRole("button", { name: "Copy selection", exact: true }).click();
  expect(await page.evaluate(() => (window as any).formCopy)).toBe("MICE");
  expect(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Close word details", exact: true }).click();
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue("MICE");
  await expect(page.locator(".result-title")).toHaveText("1 word found");
});

test("independent SAW meanings remain first and SEE references expose only their source verb senses", async ({ page }) => {
  const headwordRequests: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/meanings/meanings-se-")) headwordRequests.push(r.url()); });
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern", { exact: true }).fill("SAW");
  await page.getByRole("button", { name: "Word details for SAW", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Noun", exact: true })).toBeVisible();
  await expect(dialog).toContainText("cut with a saw");
  const ref = dialog.locator(".word-form-reference").filter({ hasText: "SEE · Verb headword" });
  await expect(ref).not.toHaveAttribute("open", "");
  expect(headwordRequests).toEqual([]);
  await ref.locator("summary").first().click();
  await expect(ref.locator(".headword-label")).toHaveText("Meanings of SEE");
  await expect(ref.getByRole("heading", { name: "Verb", exact: true })).toBeVisible();
  await expect(ref.getByRole("heading", { name: "Noun", exact: true })).toHaveCount(0);
  await expect(dialog).toContainText("cut with a saw");
  expect(headwordRequests).toHaveLength(1);
  await expect(dialog.getByRole("heading", { name: "SAW: word details", exact: true })).toBeVisible();
});

test("failed form information can retry without hiding independent definitions", async ({ page }) => {
  let attempts = 0;
  await page.route("**/meanings/forms-sa-*.json", async (route) => {
    if (++attempts === 1) await route.abort(); else await route.continue();
  });
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern", { exact: true }).fill("SAW");
  await page.getByRole("button", { name: "Word details for SAW", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Noun", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Retry form information", exact: true }).click();
  await expect(dialog.locator(".word-form-reference")).toContainText("SEE · Verb headword");
  await expect(dialog).toContainText("cut with a saw");
  expect(attempts).toBe(2);
});

test("headword downloads retry independently and a late closed reference cannot replace a new selection", async ({ page }) => {
  let attempts = 0;
  let held = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/meanings/meanings-mo-*.json", async (route) => {
    if (++attempts === 1) await route.abort();
    else { held = true; await gate; await route.continue(); }
  });
  try {
    await page.goto("/word-finder/");
    await page.getByLabel("Your pattern", { exact: true }).fill("MICE");
    await page.getByRole("button", { name: "Word details for MICE", exact: true }).click();
    await page.getByRole("button", { name: "Retry headword meanings", exact: true }).click();
    await expect.poll(() => held).toBe(true);
    await page.getByRole("button", { name: "Close word details", exact: true }).click();
    await page.getByLabel("Your pattern", { exact: true }).fill("STONE");
    await page.getByRole("button", { name: "Word details for STONE", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "STONE: word details", exact: true });
    await expect(dialog.getByRole("heading", { name: "Noun", exact: true })).toBeVisible();
    const response = page.waitForResponse((r) => r.url().includes("/meanings/meanings-mo-"));
    release(); await response;
    await expect(dialog.getByRole("heading", { name: "STONE", exact: true })).toBeVisible();
    await expect(dialog).not.toContainText("Meanings of MOUSE");
    expect(attempts).toBe(2);
  } finally { release(); }
});
