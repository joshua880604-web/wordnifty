import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import wordListPath from "word-list";
import { collectionSearches } from "../../src/data/collection-searches";
import { fiveLetterCollections } from "../../src/data/five-letter-collections";

const sourceWords = [
  ...new Set(
    readFileSync(wordListPath, "utf8")
      .split(/\r?\n/)
      .map((word) => word.trim().toUpperCase())
      .filter((word) => /^[A-Z]{5}$/.test(word)),
  ),
].sort();
const counts: Record<string, number> = {
  "starts:O": 260,
  "starts:E": 289,
  "starts:S": 1529,
  "starts:ST": 182,
  "ends:E": 1485,
  "ends:EE": 56,
  "ends:ER": 432,
  "ends:ET": 87,
  "ends:Y": 1252,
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
  const count = counts[`${collection.field}:${collection.value}`];
  test(`${collection.field} ${collection.value}: full static word list works without JavaScript`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:4321/${collection.slug}/`);
    const accepts = (word: string) =>
      collection.field === "starts"
        ? word.startsWith(collection.value)
        : word.endsWith(collection.value);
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
      if (collection.value === "Y") {
        const suffix = label.match(/Ends in ([A-Z]{2})/)![1];
        expect(values.every((word) => word.endsWith(suffix))).toBe(true);
      } else {
        const prefix = label.match(/^Starts with ([A-Z]+)/)![1];
        expect(values.every((word) => word.startsWith(prefix))).toBe(true);
        if (collection.value === "ST") expect(prefix.length).toBe(3);
      }
    }
    await page.locator(".dictionary-group summary").first().click();
    await expect(page.locator(".static-word-list li").first()).toBeVisible();
    await context.close();
  });

  test(`${collection.field} ${collection.value}: examples replace stale clues and reset restores the page`, async ({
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
      const matches = sourceWords.filter((word) =>
        (!example.input || [...example.input].every((letter, i) => letter === "?" || word[i] === letter)) &&
        (!example.filters.starts || word.startsWith(example.filters.starts)) &&
        (!example.filters.ends || word.endsWith(example.filters.ends)) &&
        (!example.filters.contains || [...example.filters.contains].every((letter) => word.includes(letter))),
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
    await expect(
      page.getByLabel(
        collection.field === "starts" ? "Starts with" : "Ends with",
        { exact: true },
      ),
    ).toHaveValue(collection.value);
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
        name: `5 letter words ${collection.field === "starts" ? "starting with" : "ending in"} ${collection.value}`,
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
