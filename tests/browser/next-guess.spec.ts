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
