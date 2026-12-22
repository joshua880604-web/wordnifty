import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import wordListPath from "word-list";
import { collectionSearches } from "../../src/data/collection-searches";
import { fiveLetterCollections, collectionFilters, collectionNavigationLabel } from "../../src/data/five-letter-collections";

const sourceWords = [
  ...new Set(
    readFileSync(wordListPath, "utf8")
      .split(/\r?\n/)
      .map((word) => word.trim().toUpperCase())
      .filter((word) => /^[A-Z]{5}$/.test(word)),
  ),
].sort();
const counts: Record<string, number> = {
  "5-letter-words-starting-with-a": 717,
  "5-letter-words-ending-in-or": 63,
  "5-letter-words-ending-in-ot": 51,
  "5-letter-words-ending-in-te": 114,
  "5-letter-words-ending-in-en": 103,
  "5-letter-words-starting-with-re": 179,
  "5-letter-words-starting-with-ca": 166,
  "5-letter-words-ending-in-h": 356,
  "5-letter-words-ending-in-it": 71,
  "5-letter-words-starting-with-d": 656,
  "5-letter-words-starting-with-g": 621,
  "5-letter-words-ending-in-se": 151,
  "5-letter-words-starting-with-i": 161,
  "5-letter-words-starting-with-u": 183,
  "5-letter-words-ending-in-el": 107,
  "5-letter-words-starting-with-r": 609,
  "5-letter-words-ending-in-ly": 129,
  "5-letter-words-starting-with-t": 790,
  "5-letter-words-starting-with-m": 672,
  "5-letter-words-ending-in-al": 165,
  "5-letter-words-starting-with-c": 898,
  "5-letter-words-starting-with-o": 260,
  "5-letter-words-starting-with-e": 289,
  "5-letter-words-starting-with-s": 1529,
  "5-letter-words-starting-with-sh": 144,
  "5-letter-words-starting-with-st": 182,
  "5-letter-words-ending-in-e": 1485,
  "5-letter-words-ending-in-ee": 56,
  "5-letter-words-ending-in-er": 432,
  "5-letter-words-ending-in-et": 87,
  "5-letter-words-ending-in-le": 147,
  "5-letter-words-ending-in-t": 715,
  "5-letter-words-ending-in-y": 1252,
  "5-letter-words-starting-with-s-and-ending-with-e": 196,
};
const collections = fiveLetterCollections.filter(
  (entry) => entry.searches?.length,
);
const resultTitle = (n: number) => `${n.toLocaleString("en")} ${n === 1 ? "word found" : "words found"}`;
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    localStorage.setItem("wordnifty-analytics-v1", "deny"),
  );
});

for (const collection of collections) {
  const count = counts[collection.slug];
  const defaults = collectionFilters(collection);
  test(`${collection.slug}: full static word list works without JavaScript`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:4321/${collection.slug}/`);
    const accepts = (word: string) =>
      (!defaults.starts || word.startsWith(defaults.starts)) &&
      (!defaults.ends || word.endsWith(defaults.ends));
    const actual = await page.locator(".static-word-list li").allTextContents();
    expect(actual.length).toBe(count);
    expect(new Set(actual).size).toBe(actual.length);
    expect([...actual].sort()).toEqual(sourceWords.filter(accepts));
    await expect(page.locator(".collection-summary strong")).toHaveText(
      `${count.toLocaleString("en")} matching words`,
    );
    for (const group of await page.locator(".dictionary-group").all()) {
      const label = await group.locator("summary").innerText();
      const values = await group.locator("li").allTextContents();
      expect(values).toEqual([...values].sort());
      if (collection.groupBy === "suffix") {
        const suffix = label.match(/Ends in ([A-Z]+)/)![1];
        expect(suffix.length).toBe(collection.groupLength ?? 2);
        expect(values.every((word) => word.endsWith(suffix))).toBe(true);
      } else {
        const prefix = label.match(/^Starts with ([A-Z]+)/)![1];
        expect(values.every((word) => word.startsWith(prefix))).toBe(true);
        if (["ST", "SH"].includes(collection.value)) expect(prefix.length).toBe(3);
      }
    }
    await page.locator(".dictionary-group summary").first().click();
    await expect(page.locator(".static-word-list li").first()).toBeVisible();
    await context.close();
  });

  test(`${collection.slug}: examples replace stale clues and reset restores the page`, async ({
    page,
  }) => {
    await page.goto(`/${collection.slug}/`);
    await expect(page.locator(".result-title")).toHaveText(
      `${count.toLocaleString("en")} words found`,
    );
    await expect(page.getByLabel("Word length", { exact: true })).toHaveValue(
      "5",
    );
    await expect(
      page.getByLabel("Word length", { exact: true }),
    ).toHaveAttribute("readonly");
    for (const id of collection.searches!) {
      await page.getByLabel("Exclude letters", { exact: true }).fill("AEIOU");
      const example = collectionSearches.find((entry) => entry.id === id)!;
      await page
        .getByRole("button", { name: example.label, exact: true })
        .click();
      await expect(
        page.getByLabel("Exclude letters", { exact: true }),
      ).toHaveValue("");
      await expect(
        page.getByLabel("Your pattern", { exact: true }),
      ).toHaveValue(example.input ?? "");
      await expect(page.getByLabel("Starts with", { exact: true })).toHaveValue(
        example.filters.starts ?? "",
      );
      await expect(page.getByLabel("Ends with", { exact: true })).toHaveValue(
        example.filters.ends ?? "",
      );
      await expect(
        page.getByLabel("Contains letters", { exact: true }),
      ).toHaveValue(example.filters.contains ?? "");
      if (example.filters.unique)
        await expect(page.getByLabel("No repeated letters", { exact: true })).toBeChecked();
      else
        await expect(page.getByLabel("No repeated letters", { exact: true })).not.toBeChecked();
      const matches = sourceWords.filter((word) =>
        (!example.input || [...example.input].every((letter, i) => letter === "?" || word[i] === letter)) &&
        (!example.filters.starts || word.startsWith(example.filters.starts)) &&
        (!example.filters.ends || word.endsWith(example.filters.ends)) &&
        (!example.filters.contains || [...example.filters.contains].every((letter) =>
            word.split(letter).length >= example.filters.contains!.split(letter).length)) &&
        (!example.filters.unique || new Set(word).size === word.length),
      );
      await expect(page.locator(`#count-${id}`)).toHaveText(
        `${matches.length.toLocaleString("en")} ${matches.length === 1 ? "match" : "matches"}`,
      );
      await expect(page.locator(".result-title")).toHaveText(resultTitle(matches.length));
      for (const word of example.words)
        await expect(
          page.getByRole("button", { name: `Copy ${word}`, exact: true }),
        ).toBeVisible();
      const shown = await page.locator(".word-chip").allTextContents();
      expect(
        shown.every(
          (word) =>
            word.length === 5 &&
            matches.includes(word),
        ),
      ).toBe(true);
    }
    await page.reload();
    const last = collectionSearches.find(
      (entry) => entry.id === collection.searches!.at(-1),
    )!;
    for (const word of last.words)
      await expect(
        page.getByRole("button", { name: `Copy ${word}`, exact: true }),
      ).toBeVisible();
    await page
      .getByRole("button", { name: "Reset filters", exact: true })
      .click();
    await expect(page.getByLabel("Starts with", { exact: true })).toHaveValue(defaults.starts ?? "");
    await expect(page.getByLabel("Ends with", { exact: true })).toHaveValue(defaults.ends ?? "");
    await expect(page.getByLabel("No repeated letters", { exact: true })).not.toBeChecked();
    await expect(page.locator(".result-title")).toHaveText(
      `${count.toLocaleString("en")} words found`,
    );
    await page.reload();
    await expect(page.locator(".result-title")).toHaveText(
      `${count.toLocaleString("en")} words found`,
    );
  });
}

test("new collections connect through hub navigation and remain usable on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto("/5-letter-words/");
  for (const collection of collections) {
    await page
      .getByRole("navigation", {
        name: "Five-letter word collections",
        exact: true,
      })
      .getByRole("link", {
        name: collectionNavigationLabel(collection),
        exact: true,
      })
      .click();
    await expect(page).toHaveURL(new RegExp(`/${collection.slug}/$`));
    await expect(page.locator(".collection-searches")).toBeVisible();
    const example = collectionSearches.find(
      (entry) => entry.id === collection.searches![0],
    )!;
    await page
      .getByRole("button", { name: example.label, exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: `Copy ${example.words[0]}`,
        exact: true,
      }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(
      page
        .getByRole("navigation", {
          name: "Five-letter word collections",
          exact: true,
        })
        .locator('a[aria-current="page"]'),
    ).toHaveCount(1);
  }
});

test("EN, RE and CA shortcuts let a solver remove the extra clue and keep the pair", async ({ page }) => {
  const title = page.locator(".result-title");
  const choose = (name: string) => page.getByRole("button", { name, exact: true }).click();

  await page.goto("/5-letter-words-ending-in-en/");
  await choose("Ends in EEN");
  await expect(title).toHaveText("9 words found");
  await choose("Remove Pattern ??EEN");
  await expect(title).toHaveText("103 words found");
  await choose("Ends in EN, includes A");
  await expect(title).toHaveText("28 words found");
  await expect(page.locator("[name=ends]")).toHaveValue("EN");

  await page.goto("/5-letter-words-starting-with-re/");
  await choose("Starts with REC");
  await expect(title).toHaveText("13 words found");
  await choose("Remove Pattern REC??");
  await expect(title).toHaveText("179 words found");
  await page.locator("[name=letters]").fill("RE?CT");
  await expect(title).toHaveText("1 word found");
  await expect(page.locator(".word-chip")).toHaveText("REACT");

  await page.goto("/5-letter-words-starting-with-ca/");
  await choose("CA first, I last");
  await expect(title).toHaveText("4 words found");
  await choose("Remove Ends with I");
  await expect(title).toHaveText("166 words found");
  await choose("Starts with CAN");
  await page.locator("[name=ends]").fill("E");
  await expect(title).toHaveText("1 word found");
  await expect(page.locator(".word-chip")).toHaveText("CANOE");
  await choose("Remove Ends with E");
  await expect(title).toHaveText("18 words found");
});

test("OR, OT and TE distinguish repeated letters, positions and removable clues", async ({ page }) => {
  const title = page.locator(".result-title");
  const choose = (name: string) => page.getByRole("button", { name, exact: true }).click();

  await page.goto("/5-letter-words-ending-in-or/");
  await choose("Ends in OOR");
  await expect(title).toHaveText("4 words found");
  await expect(page.locator(".word-chip")).not.toContainText(["MOTOR"]);
  await choose("Remove Pattern ??OOR");
  await page.locator("[name=contains]").fill("OO");
  await expect(page.getByRole("button", { name: "Copy MOTOR", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy FLOOR", exact: true })).toBeVisible();

  await page.goto("/5-letter-words-ending-in-ot/");
  await choose("AB first, OT last");
  await expect(title).toHaveText("1 word found");
  await expect(page.locator(".word-chip")).toHaveText("ABBOT");
  await choose("Remove Pattern AB?OT");
  await expect(title).toHaveText("7 words found");
  await expect(page.locator("[name=starts]")).toHaveValue("A");
  await expect(page.locator("[name=ends]")).toHaveValue("OT");
  await page.getByLabel("No repeated letters", { exact: true }).check();
  await expect(title).toHaveText("3 words found");
  await expect(page.locator(".word-chip")).toContainText(["ASCOT"]);

  await page.goto("/5-letter-words-ending-in-te/");
  await choose("Ends in ATE");
  await page.locator("[name=starts]").fill("S");
  await expect(title).toHaveText("4 words found");
  await page.locator('.collection-guide a[href="/5-letter-words-ending-in-et/"]').click();
  await expect(page.locator("[name=ends]")).toHaveValue("ET");
  await expect(title).toHaveText("87 words found");
});
