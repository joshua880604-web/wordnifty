import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    localStorage.setItem("wordnifty-analytics-v1", "deny"),
  );
});
const example = "/five-letter-word-helper/#example=next-guess-comparison";

test("candidate comparisons are on demand and using a suggestion only fills the guess", async ({
  page,
}) => {
  await page.goto(example);
  await expect(page.locator(".word-chip").first()).toBeVisible();
  const before = await page.locator(".word-chip").allTextContents();
  await expect(page.locator(".suggestion-card")).toHaveCount(0);
  await expect(
    page.getByRole("checkbox", {
      name: "Allow exploration guesses",
      exact: true,
    }),
  ).not.toBeChecked();
  await page.getByLabel("Enter a five-letter guess").fill("VIVID");
  await page
    .getByRole("button", { name: "Compare next guesses", exact: true })
    .click();
  await expect(page.locator(".suggestion-card")).toHaveCount(3);
  const suggestions = await page
    .locator(".suggestion-card h4")
    .allTextContents();
  expect(
    suggestions.every((word) => before.includes(word) && word !== "MIGHT"),
  ).toBe(true);
  await expect(
    page.locator('[data-suggestion-kind="exploration"]'),
  ).toHaveCount(0);
  expect(await page.locator(".word-chip").allTextContents()).toEqual(before);
  await expect(page.getByLabel("Enter a five-letter guess")).toHaveValue(
    "VIVID",
  );
  await page
    .getByRole("button", { name: `Use ${suggestions[0]}`, exact: true })
    .click();
  await expect(page.getByLabel("Enter a five-letter guess")).toHaveValue(
    suggestions[0],
  );
  await expect(page.getByLabel("Enter a five-letter guess")).toBeFocused();
  await expect(page.locator(".guess-round")).toHaveCount(1);
  await expect(page.getByRole("status")).toContainText("actual feedback");
});

test("exploration is opt-in, clearly labelled and leaves candidate filtering unchanged", async ({
  page,
}) => {
  await page.goto(example);
  await expect(page.locator(".word-chip").first()).toBeVisible();
  const candidates = await page.locator(".word-chip").allTextContents();
  await page
    .getByRole("checkbox", { name: "Allow exploration guesses", exact: true })
    .check();
  await expect(
    page.getByRole("button", { name: "Compare next guesses", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Compare next guesses", exact: true })
    .click();
  const probe = page.locator('[data-suggestion-kind="exploration"]');
  await expect(probe).toHaveCount(1);
  await expect(probe).toContainText("Not a candidate");
  expect(candidates).not.toContain(await probe.locator("h4").textContent());
  const largest = Number(await probe.locator("dd").nth(1).textContent());
  const candidateLargest = Number(
    await page
      .locator('[data-suggestion-kind="candidate"]')
      .first()
      .locator("dd")
      .nth(1)
      .textContent(),
  );
  expect(largest).toBeLessThan(candidateLargest);
  expect(await page.locator(".word-chip").allTextContents()).toEqual(
    candidates,
  );
  await page
    .getByRole("checkbox", { name: "Allow exploration guesses", exact: true })
    .uncheck();
  await expect(page.locator(".suggestion-card")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Compare next guesses", exact: true })
    .click();
  await expect(page.locator(".suggestion-card")).toHaveCount(3);
  await expect(
    page.locator('[data-suggestion-kind="exploration"]'),
  ).toHaveCount(0);
});

test("one matching word, solved feedback, impossible feedback and reset have no stale recommendations", async ({
  page,
}) => {
  await page.goto("/five-letter-word-helper/#example=two-round-clues");
  await expect(page.locator(".result-title")).toHaveText("1 candidate");
  await expect(page.locator(".suggestion-summary")).toContainText(
    "APPLE is the only",
  );
  await page.getByRole("button", { name: "Use APPLE", exact: true }).click();
  await expect(page.locator(".guess-round")).toHaveCount(2);
  await page.getByRole("button", { name: "Add round", exact: true }).click();
  for (let i = 10; i < 15; i++) {
    await page.locator(".feedback-tile").nth(i).click();
    await page.locator(".feedback-tile").nth(i).click();
  }
  await expect(page.locator(".suggestion-summary")).toContainText(
    "already identifies APPLE",
  );
  await expect(
    page.getByRole("button", { name: "Use APPLE", exact: true }),
  ).toHaveCount(0);
  await page.locator(".feedback-tile").nth(10).click();
  await expect(page.locator(".result-title")).toHaveText("0 candidates");
  await expect(page.locator(".guess-suggestions")).toBeHidden();
  await expect(page.getByRole("status")).toContainText("Recheck each round");
  await page
    .getByRole("button", { name: "Reset all rounds", exact: true })
    .click();
  await expect(page.locator(".guess-round")).toHaveCount(0);
  await expect(page.locator(".guess-suggestions")).toBeHidden();
});

test("six rounds display remaining words without suggesting a seventh guess", async ({
  page,
}) => {
  await page.goto("/five-letter-word-helper/");
  for (let i = 0; i < 6; i++) {
    await page.getByLabel("Enter a five-letter guess").fill("ZZZZZ");
    await page.getByRole("button", { name: "Add round", exact: true }).click();
  }
  await expect(page.locator(".suggestion-heading")).toHaveText(
    "Review your remaining words",
  );
  await expect(
    page.getByRole("button", { name: "Compare next guesses", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".suggestion-card")).toHaveCount(0);
});

test("changing feedback invalidates a comparison and the next comparison uses the new set", async ({
  page,
}) => {
  await page.goto(example);
  await expect(
    page.getByRole("button", { name: "Compare next guesses", exact: true }),
  ).toBeEnabled();
  const before = await page.locator(".result-title").textContent();
  await page
    .getByRole("button", { name: "Compare next guesses", exact: true })
    .click();
  await page.locator(".feedback-tile").nth(1).click();
  await expect(page.locator(".result-title")).not.toHaveText(before!);
  await expect(page.locator(".word-chip").first()).toBeVisible();
  await expect(page.locator(".suggestion-card")).toHaveCount(0);
  const candidates = await page.locator(".word-chip").allTextContents();
  await page
    .getByRole("button", { name: "Compare next guesses", exact: true })
    .click();
  await expect(page.locator(".suggestion-card").first()).toBeVisible();
  const picks = await page.locator(".suggestion-card h4").allTextContents();
  expect(picks.every((word) => candidates.includes(word))).toBe(true);
  await expect(page.locator(".suggestion-summary")).toContainText(
    `all ${candidates.length} matching words`,
  );
});

test("mobile comparison controls and cards fit, and a selected guess is focused", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(example);
  await page
    .getByRole("checkbox", { name: "Allow exploration guesses", exact: true })
    .check();
  await page
    .getByRole("button", { name: "Compare next guesses", exact: true })
    .click();
  await expect(page.locator(".suggestion-card")).toHaveCount(3);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const first = await page.locator(".suggestion-card h4").first().textContent();
  await page.getByRole("button", { name: `Use ${first}`, exact: true }).click();
  await expect(page.getByLabel("Enter a five-letter guess")).toBeFocused();
  await expect(page.getByLabel("Enter a five-letter guess")).toHaveValue(
    first!,
  );
  await expect(page.locator(".guess-round")).toHaveCount(1);
});

test("round counts, copy limits and hard mode follow the edited history", async ({ page }) => {
  await page.goto("/five-letter-word-helper/#example=two-round-clues");
  const trail = page.locator(".candidate-trail strong");
  await expect(trail).toHaveText(["12,578", "17", "1"]);
  await expect(page.locator(".copy-limits")).toContainText("L appears exactly once");
  await expect(page.locator(".copy-limits")).toContainText("2 copies of P");
  await page.getByRole("button", { name: "Remove round 2" }).click();
  await expect(trail).toHaveText(["12,578", "17"]);
  await expect(page.locator(".copy-limits")).not.toContainText("copies of P");
  const mode = page.locator("[name=hardMode]");
  const input = page.getByLabel("Enter a five-letter guess");
  await mode.check();
  await input.fill("ALIEN");
  await page.getByRole("button", { name: "Add round", exact: true }).click();
  await expect(page.locator(".guess-round")).toHaveCount(1);
  await expect(page.locator("#hard-mode-message")).toContainText("Move L out of position 2");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("APPLE");
  await expect(page.locator("#hard-mode-message")).toContainText("Fits");
  await page.reload();
  await expect(mode).toBeChecked();
  await expect(trail).toHaveText(["12,578", "17"]);
  await input.fill("APPLE");
  await page.getByRole("button", { name: "Add round", exact: true }).click();
  await expect(page.locator(".guess-round")).toHaveCount(2);
  await page.getByRole("button", { name: "Reset all rounds" }).click();
  await expect(page.locator(".clue-review")).toBeHidden();
});

test("hard mode discards exploration cards and disables exploration", async ({ page }) => {
  await page.goto(example);
  const exploration = page.locator("[name=exploration]");
  await exploration.check();
  await page.locator(".compare-guesses").click();
  await expect(page.locator('[data-suggestion-kind="exploration"]')).toHaveCount(1);
  await page.locator("[name=hardMode]").check();
  await expect(exploration).toBeDisabled();
  await expect(exploration).not.toBeChecked();
  await expect(page.locator(".suggestion-card")).toHaveCount(0);
  await page.locator(".compare-guesses").click();
  await expect(page.locator('[data-suggestion-kind="candidate"]')).toHaveCount(3);
});

test("previews count the full list and the last guess offers only candidates", async ({ page }) => {
  await page.goto("/five-letter-word-helper/");
  async function addRound() {
    await page.getByLabel("Enter a five-letter guess").fill("ZZZZZ");
    await page.getByRole("button", { name: "Add round", exact: true }).click();
  }
  await addRound();
  await page.locator("[name=exploration]").check();
  await page.locator(".compare-guesses").click();
  const preview = page.locator(".feedback-preview").first();
  await preview.locator("summary").click();
  await expect(preview.locator("li").first()).toBeVisible();
  const number = (text: string) => Number(text.replaceAll(",", ""));
  const total = number(await page.locator(".candidate-trail strong").last().innerText());
  expect(total).toBeGreaterThan(256);
  expect((await preview.locator("li strong").allTextContents()).map(number)
    .reduce((sum, n) => sum + n, 0)).toBe(total);
  for (let i = 1; i < 5; i++) await addRound();
  await expect(page.locator(".suggestion-heading")).toHaveText("One guess left");
  await expect(page.locator(".compare-guesses")).toBeHidden();
  await expect(page.locator('[data-suggestion-kind="exploration"]')).toHaveCount(0);
  await expect(page.locator('[data-suggestion-kind="candidate"]')).toHaveCount(3);
});
