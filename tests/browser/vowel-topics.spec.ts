import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import wordListPath from "word-list";
import { fiveLetterTopics } from "../../src/data/five-letter-topics";
import { collectionSearches } from "../../src/data/collection-searches";
import type { Filters } from "../../src/lib/filters";

const source = [...new Set(readFileSync(wordListPath, "utf8").split(/\r?\n/).map((word) => word.trim().toUpperCase()).filter((word) => /^[A-Z]{5}$/.test(word)))].sort();
function accepts(word: string, pattern = "", f: Filters = {}) {
  const vowelLetters = [...word].filter((letter) => /[AEIOU]/.test(letter));
  return (!pattern || [...pattern].every((letter, i) => letter === "?" || word[i] === letter.toUpperCase())) &&
    (!f.starts || word.startsWith(f.starts.toUpperCase())) &&
    (!f.ends || word.endsWith(f.ends.toUpperCase())) &&
    (!f.contains || [...f.contains.toUpperCase()].every((letter) => word.includes(letter))) &&
    (!f.excludes || ![...f.excludes.toUpperCase()].some((letter) => word.includes(letter))) &&
    (!f.excludeY || !word.includes("Y")) &&
    (!f.unique || new Set(word).size === word.length) &&
    (f.vowels === undefined || (f.vowelMode === "distinct" ? new Set(vowelLetters).size : vowelLetters.length) === f.vowels);
}
const countTitle = (n: number) => `${n.toLocaleString("en")} ${n === 1 ? "word found" : "words found"}`;

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem("wordnifty-analytics-v1", "deny"));
});

for (const topic of fiveLetterTopics) {
  const expected = source.filter((word) => accepts(word, topic.pattern, topic.filters));
  test(`${topic.slug}: complete static list without JavaScript`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:4321/${topic.slug}/`);
    const actual = await page.locator("#word-list .static-word-list li").allTextContents();
    expect([...actual].sort()).toEqual(expected);
    expect(new Set(actual).size).toBe(expected.length);
    await expect(page.locator(".collection-summary strong")).toHaveText(`${expected.length.toLocaleString("en")} matching words`);
    if (topic.filters.vowels === 4) {
      expect((await page.locator(".distinct-vowel-list li").allTextContents()).sort()).toEqual(source.filter((word) => accepts(word, "", { vowels: 4, vowelMode: "distinct" })));
    }
    if (topic.filters.vowels === 0) {
      expect((await page.locator(".no-y-list li").allTextContents()).sort()).toEqual(source.filter((word) => accepts(word, "", { vowels: 0, excludeY: true })));
    }
    await context.close();
  });

  test(`${topic.slug}: examples, persistence, and reset agree`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`/${topic.slug}/`);
    await expect(page.locator(".result-title")).toHaveText(countTitle(expected.length));
    await expect(page.getByLabel("Contains letters", { exact: true })).toHaveValue(topic.filters.contains ?? "");
    if (topic.filters.unique) await expect(page.getByLabel("No repeated letters", { exact: true })).toBeChecked();
    else await expect(page.getByLabel("No repeated letters", { exact: true })).not.toBeChecked();
    for (const id of topic.searches) {
      await page.getByLabel("Exclude letters", { exact: true }).fill("Z");
      await page.getByLabel("Exclude Y", { exact: true }).check();
      const example = collectionSearches.find((entry) => entry.id === id)!;
      await page.getByRole("button", { name: example.label, exact: true }).click();
      await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(example.input ?? "");
      await expect(page.getByLabel("Exclude letters", { exact: true })).toHaveValue(example.filters.excludes ?? "");
      await expect(page.getByLabel("Contains letters", { exact: true })).toHaveValue(example.filters.contains ?? "");
      await expect(page.getByLabel("Vowel count", { exact: true })).toHaveValue(example.filters.vowels === undefined ? "" : String(example.filters.vowels));
      await expect(page.getByLabel("Count vowels by", { exact: true })).toHaveValue(example.filters.vowelMode ?? "occurrences");
      if (example.filters.excludeY) await expect(page.getByLabel("Exclude Y", { exact: true })).toBeChecked();
      else await expect(page.getByLabel("Exclude Y", { exact: true })).not.toBeChecked();
      if (example.filters.unique) await expect(page.getByLabel("No repeated letters", { exact: true })).toBeChecked();
      else await expect(page.getByLabel("No repeated letters", { exact: true })).not.toBeChecked();
      const matches = source.filter((word) => accepts(word, example.input, example.filters));
      await expect(page.locator(".result-title")).toHaveText(countTitle(matches.length));
      for (const word of example.words) {
        const button = page.getByRole("button", { name: `Copy ${word}`, exact: true });
        while (await button.count() === 0 && await page.locator(".more-results").isVisible()) {
          const previousCount = await page.locator(".word-chip").count();
          await page.locator(".more-results").click();
          await expect(page.locator(".word-chip")).not.toHaveCount(previousCount);
        }
        await expect(button).toBeVisible();
      }
      expect((await page.locator(".word-chip").allTextContents()).every((word) => matches.includes(word))).toBe(true);
    }
    const last = collectionSearches.find((entry) => entry.id === topic.searches.at(-1))!;
    const lastMatches = source.filter((word) => accepts(word, last.input, last.filters));
    await page.reload();
    await expect(page.locator(".result-title")).toHaveText(countTitle(lastMatches.length));
    await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(last.input ?? "");
    await page.getByRole("button", { name: "Reset filters", exact: true }).click();
    await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(topic.pattern ?? "");
    await expect(page.getByLabel("Vowel count", { exact: true })).toHaveValue(topic.filters.vowels === undefined ? "" : String(topic.filters.vowels));
    await expect(page.getByLabel("Count vowels by", { exact: true })).toHaveValue("occurrences");
    await expect(page.getByLabel("Exclude Y", { exact: true })).not.toBeChecked();
    await expect(page.getByLabel("Contains letters", { exact: true })).toHaveValue(topic.filters.contains ?? "");
    if (topic.filters.unique) await expect(page.getByLabel("No repeated letters", { exact: true })).toBeChecked();
    else await expect(page.getByLabel("No repeated letters", { exact: true })).not.toBeChecked();
    await expect(page.locator(".result-title")).toHaveText(countTitle(expected.length));
    await page.reload();
    await expect(page.locator(".result-title")).toHaveText(countTitle(expected.length));
    expect(errors).toEqual([]);
  });
}

for (const rule of ["z", "unique"] as const) {
  test(`${rule}: an editable page rule survives undo and reset without dropping other clues`, async ({ page }) => {
    const slug = rule === "z" ? "5-letter-words-with-z" : "5-letter-words-with-no-repeating-letters";
    await page.goto(`/${slug}/`);
    await page.getByLabel("Starts with", { exact: true }).fill("S");
    const defaultFilter: Filters = rule === "z" ? { contains: "Z", starts: "S" } : { unique: true, starts: "S" };
    const narrowed = source.filter((word) => accepts(word, "", defaultFilter));
    await expect(page.locator(".result-title")).toHaveText(countTitle(narrowed.length));
    if (rule === "z") await page.getByLabel("Contains letters", { exact: true }).fill("");
    else await page.getByLabel("No repeated letters", { exact: true }).uncheck();
    await expect(page.locator(".result-title")).toHaveText("1,529 words found");
    await expect(page.getByLabel("Starts with", { exact: true })).toHaveValue("S");
    await page.getByRole("button", { name: "Undo last change", exact: true }).click();
    await expect(page.locator(".result-title")).toHaveText(countTitle(narrowed.length));
    await expect(page.getByLabel("Starts with", { exact: true })).toHaveValue("S");
    await page.reload();
    await expect(page.locator(".result-title")).toHaveText(countTitle(narrowed.length));
    await page.getByRole("button", { name: "Reset filters", exact: true }).click();
    await expect(page.getByLabel("Starts with", { exact: true })).toHaveValue("");
    await expect(page.locator(".result-title")).toHaveText(rule === "z" ? "371 words found" : "8,079 words found");
    if (rule === "z") await expect(page.getByLabel("Contains letters", { exact: true })).toHaveValue("Z");
    else await expect(page.getByLabel("No repeated letters", { exact: true })).toBeChecked();
  });
}

test("vowel counts, copied results, undo and saved controls stay consistent", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { (window as any).copiedWords = text; } } });
  });
  await page.goto("/5-letter-words-with-most-vowels/");
  await expect(page.locator(".result-title")).toHaveText("28 words found");
  await expect(page.locator(".vowel-result").filter({ has: page.getByRole("button", { name: "Copy QUEUE", exact: true }) }).locator(".vowel-counts")).toHaveText("4 occurrences · 2 kinds");
  await page.getByLabel("Count vowels by", { exact: true }).selectOption("distinct");
  await expect(page.locator(".result-title")).toHaveText("9 words found");
  await expect(page.getByRole("button", { name: "Copy QUEUE", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Copy all", exact: true }).click();
  const copied = await page.evaluate(() => (window as any).copiedWords);
  expect(copied.split("\n").sort()).toEqual(source.filter((word) => accepts(word, "", { vowels: 4, vowelMode: "distinct" })));
  await page.reload();
  await expect(page.getByLabel("Count vowels by", { exact: true })).toHaveValue("distinct");
  await expect(page.locator(".result-title")).toHaveText("9 words found");
  await page.getByLabel("Count vowels by", { exact: true }).selectOption("occurrences");
  await expect(page.locator(".result-title")).toHaveText("28 words found");
  await page.getByRole("button", { name: "Undo last change", exact: true }).click();
  await expect(page.locator(".result-title")).toHaveText("9 words found");
  await page.getByLabel("Vowel count", { exact: true }).fill("5");
  await expect(page.locator(".result-title")).toHaveText("0 words found");
  await page.getByRole("button", { name: "Remove 5 different vowel letters (AEIOU)", exact: false }).click();
  await expect(page.getByLabel("Vowel count", { exact: true })).toHaveValue("");
  await expect(page.locator(".result-title")).toHaveText("12,578 words found");
});

test("no-vowels Y switch is editable, restored and removable", async ({ page }) => {
  await page.goto("/5-letter-words-with-no-vowels/");
  await expect(page.locator(".result-title")).toHaveText("54 words found");
  await page.getByLabel("Exclude Y", { exact: true }).check();
  await expect(page.locator(".result-title")).toHaveText("5 words found");
  expect((await page.locator(".word-chip").allTextContents()).sort()).toEqual(["CRWTH", "CWTCH", "GRRLS", "GRRRL", "PHPHT"]);
  await page.reload();
  await expect(page.getByLabel("Exclude Y", { exact: true })).toBeChecked();
  await expect(page.locator(".result-title")).toHaveText("5 words found");
  await page.getByRole("button", { name: "Remove Exclude Y", exact: false }).click();
  await expect(page.locator(".result-title")).toHaveText("54 words found");
  await page.getByLabel("Ends with", { exact: true }).fill("E");
  await expect(page.locator(".result-title")).toHaveText("0 words found");
  await expect(page.getByRole("button", { name: "Copy all", exact: true })).toBeDisabled();
  await expect(page.locator(".finder-recovery")).toBeVisible();
});

test("a zero vowel count works as the only clue on the general finder", async ({ page }) => {
  await page.goto("/word-finder/");
  await page.getByLabel("Vowel count", { exact: true }).fill("0");
  await expect(page.locator(".result-title")).toHaveText(/words found/);
  expect((await page.locator(".word-chip").allTextContents()).every((word) => !/[AEIOU]/.test(word))).toBe(true);
  await expect(page.locator(".word-chip").first()).toBeVisible();
});

test("new topics link from the hub and work at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto("/5-letter-words/");
  for (const topic of fiveLetterTopics) {
    await page.getByRole("navigation", { name: "Five-letter word collections", exact: true }).getByRole("link", { name: `5 letter words with ${topic.label}`, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${topic.slug}/$`));
    await expect(page.getByRole("navigation", { name: "Five-letter word collections", exact: true }).locator('a[aria-current="page"]')).toHaveCount(1);
    await expect(page.locator(".result-title")).toHaveText(countTitle(source.filter((word) => accepts(word, topic.pattern, topic.filters)).length));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
