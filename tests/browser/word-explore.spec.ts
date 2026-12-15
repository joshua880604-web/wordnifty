import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    localStorage.setItem("wordnifty-analytics-v1", "deny"),
  );
});

test("exploring a spelling change keeps the original match, navigation and search intact", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 710 });
  await page.goto("/word-finder/#example=positions-and-exclusions");
  const trigger = page.getByRole("button", {
    name: "Word details for CHASE",
    exact: true,
  });
  await trigger.click();
  const dialog = page.locator(".word-details");
  await expect(dialog.locator(".meaning-example").first()).toBeVisible();
  await dialog.locator(".word-relations summary").click();
  const neighbor = page.getByRole("button", { name: "Explore CHAFE" });
  await expect(neighbor.locator("mark")).toHaveText("F");
  await expect(neighbor).toHaveAccessibleDescription("4 · S → F");
  await neighbor.click();
  await expect(dialog).toHaveAccessibleName("CHAFE: word details");
  await expect(dialog.locator(".match-reasons")).toHaveCount(0);
  await expect(dialog.locator(".next-word-detail")).toBeHidden();
  await dialog.locator(".back-word").click();
  await expect(dialog.locator(".match-reasons")).toHaveCount(1);
  await expect(dialog.locator(".word-relations summary")).toBeFocused();
  await expect(dialog.locator(".next-word-detail")).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page.locator("[name=letters]")).toHaveValue("C?A?E");
});

test("favorites cross tools and opting out clears only recent words", async ({
  page,
}) => {
  await page.goto("/anagram-solver/#example=listen-anagrams");
  const shelf = page.locator(".word-library");
  await shelf.locator("summary").click();
  await expect(shelf.locator(".save-recent")).not.toBeChecked();
  await shelf.locator(".save-recent").check();
  await page
    .getByRole("button", { name: "Word details for LISTEN", exact: true })
    .click();
  await expect(page.locator(".meaning-example mark").first()).toHaveText(
    /^listen$/i,
  );
  await page.locator(".word-relations summary").click();
  await page
    .getByRole("button", { name: "Explore SILENT", exact: true })
    .click();
  const favorite = page.getByRole("button", {
    name: "Favorite SILENT",
    exact: true,
  });
  await favorite.click();
  await page.keyboard.press("Escape");
  await page.goto("/word-finder/");
  await shelf.locator("summary").click();
  await expect(shelf.locator(".recent-words button")).toHaveText([
    "SILENT",
    "LISTEN",
  ]);
  await shelf.locator(".save-recent").uncheck();
  await page.reload();
  await shelf.locator("summary").click();
  await expect(shelf.locator(".recent-words button")).toHaveCount(0);
  await shelf.locator(".favorite-words button").click();
  await expect(favorite).toHaveAttribute("aria-pressed", "true");
  await favorite.click();
  await page.keyboard.press("Escape");
  await expect(shelf.locator("summary")).toBeFocused();
  expect(
    await page.evaluate(() => localStorage.getItem("wordnifty-library-v1")),
  ).toBeNull();
});

test("a saved word loads relations only on demand and retries a failed dictionary download", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "wordnifty-library-v1",
      JSON.stringify({ favorites: ["listen"] }),
    ),
  );
  let attempts = 0;
  await page.route("**/dictionary/words-6-*.json", (route) =>
    ++attempts === 1 ? route.abort() : route.continue(),
  );
  await page.goto("/word-finder/");
  await page.locator(".word-library summary").click();
  await page.locator(".favorite-words button").click();
  expect(attempts).toBe(0);
  await page.locator(".word-relations summary").click();
  await page.getByRole("button", { name: "Retry related words" }).click();
  await expect(
    page.getByRole("button", { name: "Explore SILENT" }),
  ).toBeVisible();
  expect(attempts).toBe(2);
  await page.keyboard.press("Escape");
  await expect(page.locator("[name=letters]")).toHaveValue("");
});

test("each half of a two-word result can be saved independently", async ({
  page,
}) => {
  await page.goto("/anagram-solver/");
  await page
    .getByRole("button", { name: "Try a required word", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Word details for FAIRY TALES", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Favorite TALES", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Favorite FAIRY", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Escape");
  await page.locator(".word-library summary").click();
  await expect(page.locator(".favorite-words button")).toHaveText(["TALES"]);
});
