import { test, expect, type Page } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem("wordnifty-analytics-v1", "deny"));
  await context.route(/https:\/\/([^/]+\.)?(googletagmanager\.com|google-analytics\.com)\//, async (route) => {
    if (route.request().url().includes("/gtag/js?")) await route.fulfill({ contentType: "application/javascript", body: "/* No analytics transport in tests. */" });
    else await route.abort();
  });
});

async function openFeedback(page: Page) {
  await page.getByText("Report a problem with this tool", { exact: true }).click();
  await expect(page.locator(".feedback-interactive")).toBeVisible();
}

test("preparing feedback keeps clues private by default and does not send, save or count a tool action", async ({ page }) => {
  await page.goto("/word-finder/?trace=PRIVATE_QUERY#private=PRIVATE_FRAGMENT");
  await page.getByRole("button", { name: "Privacy preferences", exact: true }).click();
  await page.getByRole("button", { name: "Allow analytics", exact: true }).click();
  await page.getByLabel("Your pattern", { exact: true }).fill("C?T");
  await expect(page.getByRole("button", { name: "Copy CAT", exact: true })).toBeVisible();
  const before = await page.evaluate(() => JSON.stringify((window.dataLayer ?? []).map((row) => Array.from(row as ArrayLike<unknown>))));
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await openFeedback(page);
  await page.getByLabel("I couldn't find the word I need", { exact: true }).check();
  await page.getByLabel("What happened, and what did you expect?", { exact: true }).fill("FEEDBACK_PRIVATE_DESCRIPTION & <test>?");
  await expect(page.getByLabel("Include my current clues", { exact: true })).not.toBeChecked();
  await page.getByRole("button", { name: "Prepare feedback", exact: true }).click();
  const draft = await page.getByLabel("Feedback draft", { exact: true }).inputValue();
  expect(draft).toContain("FEEDBACK_PRIVATE_DESCRIPTION & <test>?");
  expect(draft).toContain("Current clues: not included.");
  expect(draft).not.toMatch(/C\?T|PRIVATE_QUERY|PRIVATE_FRAGMENT/);
  expect(new URL((await page.locator(".feedback-email").getAttribute("href"))!).searchParams.get("body")).toContain("FEEDBACK_PRIVATE_DESCRIPTION");
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify((window.dataLayer ?? []).map((row) => Array.from(row as ArrayLike<unknown>))))).toBe(before);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("FEEDBACK_PRIVATE_DESCRIPTION");
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).not.toContain("FEEDBACK_PRIVATE_DESCRIPTION");
  await expect(page.getByRole("button", { name: "Copy CAT", exact: true })).toBeVisible();
});

test("opted-in clues reflect current vowel filters, and editing invalidates the old draft", async ({ page }) => {
  await page.goto("/5-letter-words-with-most-vowels/");
  await expect(page.locator(".result-title")).toHaveText("28 words found");
  await page.getByLabel("Count vowels by", { exact: true }).selectOption("distinct");
  await expect(page.locator(".result-title")).toHaveText("9 words found");
  await openFeedback(page);
  await page.getByLabel("Results don't fit my clues", { exact: true }).check();
  await page.getByLabel("Include my current clues", { exact: true }).check();
  await page.getByRole("button", { name: "Prepare feedback", exact: true }).click();
  let draft = await page.getByLabel("Feedback draft", { exact: true }).inputValue();
  expect(draft).toContain("Vowel count (AEIOU): 4");
  expect(draft).toContain("Count vowels by: distinct");
  expect(draft).toContain("9 words found");
  await page.getByLabel("Include my current clues", { exact: true }).uncheck();
  await expect(page.locator(".feedback-preview")).toBeHidden();
  await expect(page.locator(".feedback-email")).not.toHaveAttribute("href");
  await page.getByRole("button", { name: "Prepare feedback", exact: true }).click();
  draft = await page.getByLabel("Feedback draft", { exact: true }).inputValue();
  expect(draft).not.toContain("Vowel count (AEIOU)");
  await page.getByLabel("Vowel count", { exact: true }).fill("5");
  await expect(page.locator(".feedback-preview")).toBeHidden();
  await expect(page.locator(".feedback-draft")).toHaveValue("");
  await expect(page.locator(".result-title")).toHaveText("0 words found");
  await page.getByRole("button", { name: "Prepare feedback", exact: true }).click();
  await expect(page.locator(".feedback-draft")).toHaveValue(/0 words found/);
  await page.getByRole("button", { name: "Reset filters", exact: true }).click();
  await expect(page.locator(".feedback-preview")).toBeHidden();
  await expect(page.locator(".result-title")).toHaveText("28 words found");
});

test("helper feedback includes actual rounds and colors only after opting in", async ({ page }) => {
  await page.goto("/five-letter-word-helper/");
  await page.getByLabel("Enter a five-letter guess", { exact: true }).fill("ALLEE");
  await page.getByRole("button", { name: "Add round", exact: true }).click();
  for (const [index, count] of [[0, 2], [1, 1], [4, 2]]) for (let i = 0; i < count; i++) await page.locator(".feedback-tile").nth(index).click();
  await expect(page.getByRole("button", { name: "Copy APPLE", exact: true })).toBeVisible();
  await openFeedback(page);
  await page.getByLabel("Results don't fit my clues", { exact: true }).check();
  await page.getByLabel("Include my current clues", { exact: true }).check();
  await page.getByRole("button", { name: "Prepare feedback", exact: true }).click();
  await expect(page.locator(".feedback-draft")).toHaveValue(/Round 1: ALLEE — green yellow gray gray green/);
  await page.locator(".feedback-tile").first().click();
  await expect(page.locator(".feedback-preview")).toBeHidden();
});

test("pair-mode feedback omits inactive options and captures active whole-word clues", async ({ page }) => {
  await page.goto("/anagram-solver/#example=required-word-anagram");
  await expect(page.getByRole("button", { name: "Copy FAIRY TALES", exact: true })).toBeVisible();
  await openFeedback(page);
  await page.getByLabel("Something is hard to use", { exact: true }).check();
  await page.getByLabel("Include my current clues", { exact: true }).check();
  await page.getByRole("button", { name: "Prepare feedback", exact: true }).click();
  await expect(page.locator(".feedback-draft")).toHaveValue(/Anagram mode: two/);
  await expect(page.locator(".feedback-draft")).toHaveValue(/Required word: FAIRY/);
  await page.getByLabel("One word", { exact: true }).check();
  await expect(page.locator(".feedback-preview")).toBeHidden();
  await page.getByRole("button", { name: "Prepare feedback", exact: true }).click();
  const draft = await page.locator(".feedback-draft").inputValue();
  expect(draft).toContain("Anagram mode: single");
  expect(draft).not.toContain("Required word: FAIRY");
});

test("long drafts remain complete, copy successfully and offer manual copying on failure", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { (window as any).feedbackCopy = text; } } }));
  await page.goto("/word-unscrambler/#letters=CAT%3F");
  await expect(page.getByRole("button", { name: "Copy COAT", exact: true })).toBeVisible();
  await openFeedback(page);
  await page.getByLabel("I couldn't find the word I need", { exact: true }).check();
  const description = "字".repeat(1400);
  await page.getByLabel("What happened, and what did you expect?", { exact: true }).fill(description);
  await page.getByLabel("Include my current clues", { exact: true }).check();
  await page.getByRole("button", { name: "Prepare feedback", exact: true }).click();
  const draft = await page.locator(".feedback-draft").inputValue();
  expect(draft).toContain(description);
  expect(draft).toContain("Letters / pattern / pending guess: CAT?");
  expect(new URL((await page.locator(".feedback-email").getAttribute("href"))!).searchParams.has("body")).toBe(false);
  await expect(page.locator(".feedback-delivery")).toContainText("Copy it");
  await page.getByRole("button", { name: "Copy feedback draft", exact: true }).click();
  expect(await page.evaluate(() => (window as any).feedbackCopy)).toBe(draft);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("denied"); } } }));
  await page.getByRole("button", { name: "Copy feedback draft", exact: true }).click();
  await expect(page.locator(".feedback-status")).toContainText("draft is selected");
  const selected = await page.locator(".feedback-draft").evaluate((input: HTMLTextAreaElement) => input.value.slice(input.selectionStart, input.selectionEnd));
  expect(selected).toBe(draft);
});

test("the literal letters on remain distinct from a checked option", async ({ page }) => {
  await page.goto("/word-unscrambler/");
  await page.getByLabel("Your letters", { exact: true }).fill("on");
  await page.getByLabel("Use all tiles", { exact: true }).check();
  await page.getByRole("button", { name: "Find words", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copy ON", exact: true })).toBeVisible();
  await openFeedback(page);
  await page.getByLabel("I couldn't find the word I need", { exact: true }).check();
  await page.getByLabel("Include my current clues", { exact: true }).check();
  await page.getByRole("button", { name: "Prepare feedback", exact: true }).click();
  const draft = await page.locator(".feedback-draft").inputValue();
  expect(draft).toContain("Letters / pattern / pending guess: on\n");
  expect(draft).toContain("Use all tiles: yes\n");
});

test("feedback remains usable at mobile width and has a no-JavaScript fallback", async ({ page, browser }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto("/5-letter-words-with-no-vowels/");
  await expect(page.locator(".result-title")).toHaveText("54 words found");
  await openFeedback(page);
  await page.getByLabel("Something is hard to use", { exact: true }).check();
  await page.getByLabel("What happened, and what did you expect?", { exact: true }).fill("The word list was confusing on my phone.");
  await page.getByRole("button", { name: "Prepare feedback", exact: true }).click();
  await expect(page.locator(".feedback-draft")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const fallback = await context.newPage();
  await fallback.goto("http://127.0.0.1:4321/word-finder/");
  await fallback.getByText("Report a problem with this tool", { exact: true }).click();
  await expect(fallback.locator(".feedback-form")).toBeHidden();
  await fallback.locator(".feedback-fallback a").click();
  await expect(fallback).toHaveURL(/\/contact\/#tool-feedback$/);
  await expect(fallback.locator("#tool-feedback")).toHaveText("Help us reproduce a tool issue");
  await expect(fallback.getByRole("link", { name: "joshua880604@gmail.com", exact: true })).toHaveAttribute("href", "mailto:joshua880604@gmail.com");
  await context.close();
});
