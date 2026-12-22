import { test, expect } from "@playwright/test";
import { fiveLetterCollections } from "../../src/data/five-letter-collections";
import { fiveLetterTopics } from "../../src/data/five-letter-topics";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem("wordnifty-analytics-v1", "deny"));
});

test("ET refinements combine clues, undo and restore without leaving the collection", async ({ page }) => {
  await page.goto("/5-letter-words-ending-in-et/");
  const narrow = page.getByRole("group", { name: "Narrow current matches" });
  const heading = page.locator("#live-results");
  await expect(page.locator('[href="#clue-guide"]')).toBeInViewport();
  await expect(narrow.getByText("Starts with A · 6")).toBeInViewport();
  await expect(narrow.getByText(/Ends in E|A in the middle/)).toHaveCount(0);
  await narrow.getByText("Starts with A · 6").click();
  await expect(heading).toHaveText("6 words found");
  expect((await page.locator(".word-chip").allTextContents()).sort()).toEqual([
    "ABLET", "AGLET", "ARMET", "ARRET", "ASHET", "ASSET",
  ]);
  await expect(page.locator('[href="#live-results"]')).toBeFocused();
  await page.reload();
  await expect(heading).toHaveText("6 words found");
  await page.getByLabel("Exclude letters", { exact: true }).fill("L");
  await expect(heading).toHaveText("4 words found");
  await narrow.getByRole("button").first().click();
  await expect(page.locator('[name="excludes"]')).toHaveValue("L");
  await expect(page.locator('[name="starts"]')).toHaveValue("A");
  await expect(page.locator('[name="ends"]')).toHaveValue("ET");
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(heading).toHaveText("4 words found");
  await page.getByLabel("Your pattern").fill("??AET");
  await expect(heading).toHaveText("0 words found");
  await expect(page.locator(".collection-refine")).toBeHidden();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(heading).toHaveText("87 words found");
  await page.locator('[href="#live-results"]').click();
  await expect(heading).toBeInViewport();
  await page.locator('[href="#clue-guide"]').click();
  await expect(page.locator("#clue-guide h2").first()).toBeInViewport();
});

for (const { slug } of [...fiveLetterCollections, ...fiveLetterTopics]) {
  test(`${slug}: readable guide and additive quick filters`, async ({ page }) => {
    await page.goto(`/${slug}/`);
    const guide = page.locator("#clue-guide");
    await expect(guide).toHaveCount(1);
    const joined = await guide.locator("a, strong, em, code").evaluateAll(elements =>
      elements.flatMap(el => {
        const left = el.previousSibling?.textContent ?? "";
        const right = el.nextSibling?.textContent ?? "";
        const text = el.textContent ?? "";
        return [[left, text], [text, right]]
          .filter(([a, b]) => /[a-z0-9.?]$/i.test(a) && /^[a-z0-9?]/i.test(b))
          .map(([a, b]) => a.slice(-18) + b.slice(0, 18));
      }),
    );
    expect(joined).toEqual([]);
    const words = await page.locator(".static-word-list li").allTextContents();
    const options = page.locator(".collection-refine button");
    await expect(options.first()).toBeVisible();
    const labels = await options.allTextContents();
    for (const label of labels) {
      const [clue, count] = label.split(" · ");
      const letter = clue.startsWith("Starts") || clue.startsWith("Ends") ? clue.slice(-1) : clue[0];
      const i = clue.startsWith("Starts") ? 0 : clue.startsWith("Ends") ? 4
        : clue.includes("middle") ? 2 : Number(clue.slice(-1)) - 1;
      const expected = words.filter(word => word[i] === letter);
      expect(expected.length).toBeGreaterThan(0);
      expect(expected.length).toBeLessThan(words.length);
      expect(count).toBe(expected.length.toLocaleString("en"));
      await page.locator(".collection-refine").getByText(label, { exact: true }).click();
      await expect(page.locator("#live-results")).toHaveText(`${count} ${expected.length === 1 ? "word" : "words"} found`);
      const visible = await page.locator(".word-chip").allTextContents();
      expect(visible.length).toBeGreaterThan(0);
      expect(visible.every(w => expected.includes(w))).toBe(true);
      await page.getByRole("button", { name: "Reset filters" }).click();
      await expect(page.locator("#live-results")).toHaveText(`${words.length.toLocaleString("en")} words found`);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
}
