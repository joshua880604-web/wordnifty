import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    localStorage.setItem("wordnifty-analytics-v1", "deny"),
  );
});

test("quick filter respects gaps, group navigation and the original finder clues", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/5-letter-words-starting-with-a/");
  const form = page.locator(".search-form");
  await form.locator("[name=letters]").fill("ABOUT");
  await expect(page.locator(".result-title")).toHaveText("1 word found");
  const list = page.locator("#word-list");
  const first = list.locator(".dictionary-group").first();
  await first.locator("summary").click();
  const field = list.getByLabel("Filter this list");
  await field.fill("a??le");
  await expect(list.locator(".list-count")).toHaveText("19 of 717 words");
  await expect(list.locator(".browse-word:visible")).toHaveCount(19);
  const am = list
    .locator(".dictionary-group")
    .filter({ hasText: "Starts with AM" });
  await expect(am.locator("summary span")).toHaveText("3 words");
  await expect(am.locator(".browse-word:visible")).toHaveText([
    "AMBLE",
    "AMOLE",
    "AMPLE",
  ]);
  const opener = am.getByRole("button", { name: "AMBLE", exact: true });
  await opener.click();
  const dialog = page.locator(".word-details");
  await expect(dialog.locator(".word-detail-position")).toHaveText(
    "Group · 1 of 3",
  );
  await expect(dialog.locator(".match-reasons")).toHaveCount(0);
  await dialog.locator(".next-word-detail").click();
  await expect(dialog).toHaveAccessibleName("AMOLE: word details");
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await field.fill("apple");
  await expect(list.locator(".browse-word:visible")).toHaveText(["APPLE"]);
  await field.fill("zzzzz");
  await expect(list.locator(".list-count")).toContainText("No matches");
  await field.fill("[a]");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await list.getByRole("button", { name: "Clear filter" }).click();
  await expect(field).toBeFocused();
  await expect(list.locator(".dictionary-group[open]")).toHaveCount(1);
  await expect(first).toHaveAttribute("open", "");
  await expect(list.locator("li:not([hidden])")).toHaveCount(717);
  await expect(form.locator("[name=letters]")).toHaveValue("ABOUT");
  await expect(page.locator(".word-chip")).toHaveText(["ABOUT"]);
  await page.locator(".word-detail-button").first().click();
  await expect(dialog.locator(".match-reasons")).toHaveCount(1);
});

test("example details stay open while the asynchronous finder finishes", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/dictionary/words-5-*.json", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/5-letter-words-starting-with-a/");
    await page.locator(".collection-examples summary").click();
    const opener = page
      .locator(".word-examples")
      .getByRole("button", { name: "APPLE", exact: true });
    await opener.click();
    const dialog = page.locator(".word-details");
    await expect(dialog).toHaveAccessibleName("APPLE: word details");
    await expect(dialog.locator(".word-detail-position")).toHaveText(
      "Examples · 7 of 8",
    );
    await dialog.getByRole("button", { name: "Favorite APPLE" }).click();
    release();
    await expect(page.locator(".result-title")).toHaveText("717 words found");
    await expect(dialog).toBeVisible();
    await dialog.locator(".word-relations summary").click();
    await dialog
      .getByRole("button", { name: "Explore AMPLE", exact: true })
      .click();
    await expect(dialog).toHaveAccessibleName("AMPLE: word details");
    await dialog.locator(".back-word").click();
    await expect(dialog).toHaveAccessibleName("APPLE: word details");
    await page.keyboard.press("Escape");
    await expect(opener).toBeFocused();
    await page.locator(".word-library summary").click();
    await expect(page.locator(".favorite-words button")).toHaveText(["APPLE"]);
  } finally {
    release();
  }
});

test("a short sequence searches the entire collection even when the finder dictionary fails", async ({
  page,
}) => {
  await page.route("**/dictionary/**", (route) => route.abort());
  await page.goto("/5-letter-words-with-most-vowels/");
  await page
    .locator(".distinct-vowel-list")
    .getByRole("button", { name: "AUDIO", exact: true })
    .click();
  await expect(page.locator(".word-details")).toHaveAccessibleName(
    "AUDIO: word details",
  );
  await page.keyboard.press("Escape");
  await page.locator("#filter-list").fill("ueu");
  await page
    .locator("#word-list")
    .getByRole("button", { name: "QUEUE", exact: true })
    .click();
  await expect(page.locator(".word-details")).toHaveAccessibleName(
    "QUEUE: word details",
  );
  await expect(page.locator(".word-details-content h4").first()).toBeVisible();
});
