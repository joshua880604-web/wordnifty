import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    localStorage.setItem("wordnifty-analytics-v1", "deny"),
  );
});

test("finder examples are editable and individual clues preserve other conditions", async ({
  page,
}) => {
  await page.goto("/word-finder/");
  await page
    .getByRole("button", { name: "Positions + excluded letters", exact: true })
    .click();
  await expect(page.getByLabel("Your pattern")).toHaveValue("C?A?E");
  await expect(page.locator(".pattern-caption")).toHaveText(
    "5 positions · 2 unknown letters",
  );
  await expect(
    page.getByRole("button", { name: "Copy CHASE", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy CRANE", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Remove Exclude letters R", exact: true })
    .click();
  await expect(page.getByLabel("Your pattern")).toHaveValue("C?A?E");
  await expect(page.getByLabel("Word length", { exact: true })).toHaveValue(
    "5",
  );
  await expect(
    page.getByRole("button", { name: "Copy CRANE", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "AB together", exact: true }).click();
  await expect(page.getByLabel("Your pattern")).toHaveValue("");
  await expect(page.getByLabel("Exclude letters", { exact: true })).toHaveValue(
    "",
  );
  await expect(
    page.getByLabel("Contains sequence", { exact: true }),
  ).toHaveValue("AB");
  await expect(
    page.getByRole("button", { name: "Copy CABLE", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy BAKER", exact: true }),
  ).toHaveCount(0);
});

test("a repeated-letter conflict can be relaxed without losing the other clues", async ({
  page,
}) => {
  await page.goto("/word-finder/#example=no-repeated-letters");
  await expect(
    page.getByRole("checkbox", { name: "No repeated letters", exact: true }),
  ).toBeChecked();
  await expect(page.locator(".word-chip").first()).toBeVisible();
  const words = await page.locator(".word-chip").allTextContents();
  expect(
    words.every(
      (w) =>
        new Set(w).size === w.length && w.length === 5 && w.startsWith("C"),
    ),
  ).toBe(true);
  await page.getByLabel("Contains letters", { exact: true }).fill("AA");
  await expect(page.locator(".result-title")).toHaveText("0 words found");
  await expect(page.locator(".finder-diagnosis")).toContainText(
    "require a repeated letter",
  );
  await page
    .getByRole("button", { name: "Allow repeated letters", exact: true })
    .click();
  await expect(
    page.getByRole("checkbox", { name: "No repeated letters", exact: true }),
  ).not.toBeChecked();
  await expect(
    page.getByLabel("Contains letters", { exact: true }),
  ).toHaveValue("AA");
  await expect(page.getByLabel("Starts with", { exact: true })).toHaveValue(
    "C",
  );
  await expect(
    page.getByRole("button", { name: "Copy CABAL", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "Search suggestions" }),
  ).toBeHidden();
});

test("finder diagnoses excluded required letters and removes only the exclusion", async ({
  page,
}) => {
  await page.goto("/word-finder/#example=positions-and-exclusions");
  await page.getByLabel("Exclude letters", { exact: true }).fill("AR");
  await expect(page.locator(".result-title")).toHaveText("0 words found");
  await expect(page.locator(".finder-diagnosis")).toContainText(
    "both required and excluded: A",
  );
  await page
    .getByRole("button", { name: "Remove excluded letters", exact: true })
    .click();
  await expect(page.getByLabel("Your pattern")).toHaveValue("C?A?E");
  await expect(
    page.getByRole("button", { name: "Copy CHASE", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy CRANE", exact: true }),
  ).toBeVisible();
});

test("length recovery keeps five-letter pages fixed and never changes a pattern silently", async ({
  page,
}) => {
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern").fill("C?T");
  await page.getByLabel("Word length", { exact: true }).fill("5");
  await expect(page.getByRole("status")).toContainText(
    "Pattern length must agree",
  );
  await page
    .getByRole("button", { name: "Use 3-letter words", exact: true })
    .click();
  await expect(page.getByLabel("Your pattern")).toHaveValue("C?T");
  await expect(
    page.getByRole("button", { name: "Copy CAT", exact: true }),
  ).toBeVisible();
  await page.goto("/5-letter-words/");
  await page.getByLabel("Your pattern").fill("C?T");
  await expect(page.getByRole("status")).toContainText(
    "Pattern length must agree",
  );
  await expect(
    page.getByRole("button", { name: "Use 3-letter words", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Remove 5 letters", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Remove pattern", exact: true })
    .click();
  await expect(page.getByLabel("Word length", { exact: true })).toHaveValue(
    "5",
  );
  await expect(page.getByLabel("Word length", { exact: true })).toHaveAttribute(
    "readonly",
    "",
  );
  await expect(page.locator(".word-chip").first()).toBeVisible();
});

test("mobile controls, long clues and recovery stay within the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern").fill("A".repeat(45));
  await page.getByLabel("Exclude letters", { exact: true }).fill("A");
  await expect(
    page.getByRole("complementary", { name: "Search suggestions" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Clear all", exact: true }).click();
  await expect(page.locator(".finder-pattern")).toBeHidden();
  await expect(page.locator(".finder-clues")).toBeHidden();
  await expect(page.locator(".finder-recovery")).toBeHidden();
  await expect(
    page.getByRole("checkbox", { name: "No repeated letters", exact: true }),
  ).not.toBeChecked();
  await page
    .getByRole("button", { name: "Positions + excluded letters", exact: true })
    .click();
  await page.getByRole("button", { name: "Find words", exact: true }).click();
  await expect(page.locator(".result-title")).toBeFocused();
  await expect(page.locator(".result-title")).toBeInViewport();
});
