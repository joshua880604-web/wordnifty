import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    localStorage.setItem("wordnifty-analytics-v1", "deny"),
  );
});

test("common ordering preserves every match and A–Z is still available", async ({
  page,
}) => {
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern", { exact: true }).fill("C?T");
  await expect(page.locator(".word-chip")).toHaveCount(4);
  await expect(page.getByLabel("Sort results", { exact: true })).toHaveValue(
    "common",
  );
  expect(await page.locator(".word-chip").allTextContents()).toEqual([
    "CUT",
    "CAT",
    "COT",
    "CIT",
  ]);
  await page.getByLabel("Sort results", { exact: true }).selectOption("alpha");
  await expect(page.locator(".word-chip").nth(1)).toHaveText("CIT");
  expect(await page.locator(".word-chip").allTextContents()).toEqual([
    "CAT",
    "CIT",
    "COT",
    "CUT",
  ]);
  await expect(page.locator(".frequency-note")).toBeHidden();
});

test("missing optional frequency data falls back without losing valid words", async ({
  page,
}) => {
  await page.route("**/frequency/**", (route) => route.abort());
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern", { exact: true }).fill("C?T");
  await expect(page.locator(".result-title")).toHaveText("4 words found");
  await expect(page.locator(".frequency-note")).toContainText("could not load");
  expect(await page.locator(".word-chip").allTextContents()).toEqual([
    "CAT",
    "CIT",
    "COT",
    "CUT",
  ]);
});

test("blank letters, unused tiles, full-rack filtering and copying agree", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/word-unscrambler/");
  await page.getByLabel("Your letters", { exact: true }).fill("CAT?");
  await page.getByRole("button", { name: "Find words", exact: true }).click();
  const coat = page
    .locator(".rack-result")
    .filter({
      has: page.getByRole("button", { name: "Copy COAT", exact: true }),
    });
  await expect(coat.locator(".blank-letter")).toHaveText("O");
  await expect(coat.locator(".rack-info")).toHaveText("Blank: O · Left: none");
  const at = page
    .locator(".rack-result")
    .filter({
      has: page.getByRole("button", { name: "Copy AT", exact: true }),
    });
  await expect(at.locator(".rack-info")).toHaveText("Blank: none · Left: C?");
  await coat.getByRole("button", { name: "Copy COAT", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("COAT");
  await page
    .getByRole("checkbox", { name: "Use all tiles", exact: true })
    .check();
  await expect(page.locator(".word-chip")).toHaveCount(0);
  await page.getByRole("button", { name: "Find words", exact: true }).click();
  await expect(page.locator(".word-chip").first()).toBeVisible();
  expect(
    (await page.locator(".word-chip").allTextContents()).every(
      (word) => word.length === 4,
    ),
  ).toBe(true);
  await expect(
    page.getByRole("button", { name: "Copy AT", exact: true }),
  ).toHaveCount(0);
});

test("finder restores filters and sort; undo reverses one edit; clear resets the saved copy", async ({
  page,
}) => {
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern", { exact: true }).fill("C?T");
  await expect(page.locator(".word-chip")).toHaveCount(4);
  await page.getByLabel("Exclude letters", { exact: true }).fill("OU");
  await expect(page.locator(".result-title")).toHaveText("2 words found");
  await page.getByLabel("Sort results", { exact: true }).selectOption("alpha");
  await expect(page.locator(".result-panel")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await page.reload();
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(
    "C?T",
  );
  await expect(page.getByLabel("Exclude letters", { exact: true })).toHaveValue(
    "OU",
  );
  await expect(page.getByLabel("Sort results", { exact: true })).toHaveValue(
    "alpha",
  );
  await expect(page.locator(".result-title")).toHaveText("2 words found");
  await page.getByLabel("Exclude letters", { exact: true }).fill("O");
  await expect(page.locator(".result-title")).toHaveText("3 words found");
  await page
    .getByRole("button", { name: "Undo last change", exact: true })
    .click();
  await expect(page.getByLabel("Exclude letters", { exact: true })).toHaveValue(
    "OU",
  );
  await expect(page.locator(".result-title")).toHaveText("2 words found");
  await page.getByRole("button", { name: "Clear all", exact: true }).click();
  await page.reload();
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(
    "",
  );
  await expect(page.locator(".word-chip")).toHaveCount(0);
});

test("turning saving off deletes the saved copy and keeps new edits out of storage", async ({
  page,
}) => {
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern", { exact: true }).fill("C?T");
  await expect(page.locator(".word-chip")).toHaveCount(4);
  await page
    .getByRole("checkbox", {
      name: "Save progress on this device",
      exact: true,
    })
    .uncheck();
  await page.getByLabel("Your pattern", { exact: true }).fill("C?R");
  expect(
    await page.evaluate(() =>
      localStorage.getItem("wordnifty-progress-v1:/word-finder/"),
    ),
  ).toBeNull();
  await page.reload();
  await expect(
    page.getByRole("checkbox", {
      name: "Save progress on this device",
      exact: true,
    }),
  ).not.toBeChecked();
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(
    "",
  );
});

test("clear saved progress keeps the current page but prevents restoration", async ({
  page,
}) => {
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern", { exact: true }).fill("C?T");
  await expect(page.locator(".word-chip")).toHaveCount(4);
  await page
    .getByRole("button", { name: "Clear saved progress", exact: true })
    .click();
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(
    "C?T",
  );
  await page.reload();
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(
    "",
  );
});

test("five-letter progress restores pending input without adding a fictional round", async ({
  page,
}) => {
  await page.goto("/five-letter-word-helper/");
  await page.getByRole("button", { name: "Try CRANE", exact: true }).click();
  await expect(page.locator(".guess-round")).toHaveCount(1);
  await page
    .getByLabel("Enter a five-letter guess", { exact: true })
    .fill("VIVID");
  const colors = await page
    .locator(".feedback-tile")
    .first()
    .getAttribute("aria-label");
  await page.reload();
  await expect(
    page.getByLabel("Enter a five-letter guess", { exact: true }),
  ).toHaveValue("VIVID");
  await expect(page.locator(".guess-round")).toHaveCount(1);
  await expect(page.locator(".feedback-tile").first()).toHaveAttribute(
    "aria-label",
    colors!,
  );
  await expect(page.locator(".word-chip").first()).toBeVisible();
  await expect(page.locator(".suggestion-card")).toHaveCount(0);
});

test("two-word settings restore and explicit example links override a saved query", async ({
  page,
}) => {
  await page.goto("/anagram-solver/");
  await page
    .getByRole("button", { name: "Try a required word", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Copy FAIRY TALES", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Exclude words", { exact: true }).fill("TALES");
  await page.reload();
  await expect(
    page.getByRole("radio", { name: "Two words", exact: true }),
  ).toBeChecked();
  await expect(page.getByLabel("Required word", { exact: true })).toHaveValue(
    "FAIRY",
  );
  await expect(page.getByLabel("Exclude words", { exact: true })).toHaveValue(
    "TALES",
  );
  await expect(page.locator(".result-title")).toHaveText("11 pairs found");
  await page.goto("/anagram-solver/#example=required-word-anagram");
  await expect(page.getByLabel("Exclude words", { exact: true })).toHaveValue(
    "",
  );
  await expect(
    page.getByRole("button", { name: "Copy FAIRY TALES", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Exclude words", { exact: true }).fill("TALES");
  await expect(page).toHaveURL(/\/anagram-solver\/$/);
  await page.reload();
  await expect(page.getByLabel("Exclude words", { exact: true })).toHaveValue(
    "TALES",
  );
  await expect(page.locator(".result-title")).toHaveText("11 pairs found");
});

test("blocked browser storage does not prevent searching or undo", async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    Object.defineProperty(Storage.prototype, "getItem", {
      value: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    Object.defineProperty(Storage.prototype, "setItem", {
      value: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await page.goto("/word-finder/");
  await expect(page.locator(".progress-status")).toContainText(
    "storage is unavailable",
  );
  await page.getByLabel("Your pattern", { exact: true }).fill("C?T");
  await expect(page.locator(".word-chip")).toHaveCount(4);
  await page
    .getByRole("button", { name: "Undo last change", exact: true })
    .click();
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(
    "",
  );
});

test("saved progress is isolated by page and respects a fixed five-letter route", async ({
  page,
}) => {
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern", { exact: true }).fill("C?T");
  await expect(page.locator(".word-chip")).toHaveCount(4);
  await page.goto("/5-letter-words/");
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(
    "",
  );
  await expect(page.getByLabel("Word length", { exact: true })).toHaveValue(
    "5",
  );
  await page.getByLabel("Your pattern", { exact: true }).fill("C?A?E");
  await expect(page.locator(".word-chip").first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(
    "C?A?E",
  );
  await expect(page.getByLabel("Word length", { exact: true })).toHaveValue(
    "5",
  );
  await expect(page.getByLabel("Word length", { exact: true })).toHaveAttribute(
    "readonly",
  );
});

test("mobile result explanations and progress controls do not overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/word-unscrambler/");
  await page.getByLabel("Your letters", { exact: true }).fill("CAT??");
  await page
    .getByRole("checkbox", { name: "Use all tiles", exact: true })
    .check();
  await page.getByRole("button", { name: "Find words", exact: true }).click();
  await expect(page.locator(".word-chip").first()).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByRole("button", { name: "Undo last change", exact: true }),
  ).toBeEnabled();
});
