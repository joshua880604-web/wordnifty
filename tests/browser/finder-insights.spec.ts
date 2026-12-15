import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    localStorage.setItem("wordnifty-analytics-v1", "deny"),
  );
});
const example = "/word-finder/#example=positions-and-exclusions";

test("one-position previews match the next search and preserve exclusions through undo", async ({
  page,
}) => {
  await page.goto(example);
  const excluded = page.locator("[name=excludes]");
  const title = page.locator(".result-title");
  await excluded.fill("AR");
  await expect(title).toHaveText("0 words found");
  const relax = page.getByRole("button", {
    name: "Replace A at position 3 with ?",
    exact: true,
  });
  await expect(relax).toHaveAccessibleDescription("50 words");
  await expect(
    page.getByRole("button", { name: "Remove excluded letters", exact: true }),
  ).toHaveAccessibleDescription("20 words");
  await expect(page.locator("[name=letters]")).toHaveValue("C?A?E");
  await relax.click();
  await expect(title).toHaveText("50 words found");
  await expect(page.locator("[name=letters]")).toHaveValue("C???E");
  await expect(excluded).toHaveValue("AR");
  await page.locator(".undo-progress").click();
  await expect(title).toHaveText("0 words found");
  await expect(page.locator("[name=letters]")).toHaveValue("C?A?E");
  await expect(excluded).toHaveValue("AR");
});

test("sequence can switch to any order without overwriting an independent clue", async ({
  page,
}) => {
  await page.goto("/5-letter-words/");
  const together = page.locator("[name=sequence]");
  const any = page.locator("[name=contains]");
  await page.locator("[name=letters]").fill("C?A?E");
  await together.fill("EC");
  const order = page.getByRole("button", {
    name: "Allow any order",
    exact: true,
  });
  await expect(order).toHaveAccessibleDescription("20 words");
  await order.click();
  await expect(page.locator(".result-title")).toHaveText("20 words found");
  await expect(together).toHaveValue("");
  await expect(any).toHaveValue("EC");
  await page.getByRole("button", { name: "Require EC together" }).click();
  await expect(together).toHaveValue("EC");
  await expect(page.locator(".result-title")).toHaveText("0 words found");
  await any.fill("AA");
  await expect(page.locator(".switch-order")).toBeHidden();
  await expect(order).toBeHidden();
  await expect(page.locator("[name=length]")).toHaveAttribute("readonly", "");
});

test("details explain the current clues even if meanings cannot load", async ({
  page,
}) => {
  await page.route("**/meanings/**", (route) => route.abort());
  await page.goto(example);
  await page
    .getByRole("button", { name: "Word details for CHASE", exact: true })
    .click();
  await page.locator(".match-reasons summary").click();
  await expect(page.locator(".match-reasons")).toContainText(
    "C at 1 · A at 3 · E at 5",
  );
  await expect(page.locator(".match-reasons")).toContainText("No R");
  await page.keyboard.press("Escape");
  await page.locator("[name=contains]").fill("EE");
  await page
    .getByRole("button", { name: "Word details for CEASE", exact: true })
    .click();
  await page.locator(".match-reasons summary").click();
  await expect(page.locator(".match-reasons")).toContainText(
    "E in positions 2, 5",
  );
});

test("comparison on mobile survives sorting, caps selections, and resets on a clue edit", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(example);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Compare words").click();
  await button("Select CHASE").click();
  await expect(button("Compare (1)")).toBeDisabled();
  await button("Select CEASE").click();
  await button("Select CHAFE").click();
  await expect(button("Select CLADE")).toBeDisabled();
  await page.locator("[name=sort]").selectOption("alpha");
  await expect(button("Select CHASE")).toHaveAttribute("aria-pressed", "true");
  await button("Compare (3)").click();
  const table = page.locator(".comparison-content");
  await expect(table.locator("th[scope=col]")).toHaveText([
    "Position",
    "CHASE",
    "CEASE",
    "CHAFE",
  ]);
  await expect(table.locator(".different-position th")).toHaveText([
    "2 *",
    "4 *",
  ]);
  expect(await table.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(
    true,
  );
  await page.keyboard.press("Escape");
  await expect(button("Compare (3)")).toBeFocused();
  await button("Deselect CHAFE").click();
  await expect(button("Compare (2)")).toBeEnabled();
  await button("Exit comparison").click();
  await button("Copy CHASE").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "CHASE",
  );
  await button("Compare words").click();
  await button("Select CHASE").click();
  await page.locator("[name=excludes]").fill("H");
  await expect(button("Copy CEASE")).toBeVisible();
  await expect(button("Deselect CHASE")).toHaveCount(0);
  await expect(page.locator(".compare-toggle")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});
