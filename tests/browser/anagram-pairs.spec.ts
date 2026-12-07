import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    localStorage.setItem("wordnifty-analytics-v1", "deny"),
  );
});

test("pair examples use all letters, avoid reversed duplicates and load only needed lengths", async ({
  page,
}) => {
  const shards: string[] = [];
  page.on("request", (r) => {
    if (/\/dictionary\/words-\d+-/.test(r.url())) shards.push(r.url());
  });
  await page.goto("/anagram-solver/");
  await page
    .getByRole("button", { name: "Try RAIL SAFETY → FAIRY TALES", exact: true })
    .click();
  await expect(
    page.getByRole("radio", { name: "Two words", exact: true }),
  ).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Copy FAIRY TALES", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Min. letters per word", { exact: true }),
  ).toHaveValue("5");
  const pairs = await page.locator(".word-chip").allTextContents();
  expect(new Set(pairs).size).toBe(pairs.length);
  expect(
    pairs.every(
      (pair) =>
        pair.split(" ").length === 2 &&
        [...pair.replace(/ /g, "")].sort().join("") === "AAEFILRSTY",
    ),
  ).toBe(true);
  expect(shards.length).toBeGreaterThan(0);
  expect(shards.every((url) => /\/words-5-/.test(url))).toBe(true);
});

test("required and excluded whole words refine pairs and editing clears stale copies", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/anagram-solver/#example=required-word-anagram");
  await expect(
    page.getByRole("button", { name: "Copy FAIRY TALES", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Copy FAIRY TALES", exact: true })
    .click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "FAIRY TALES",
  );
  await page.getByLabel("Exclude words", { exact: true }).fill("TALES");
  await expect(page.locator(".word-chip")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Copy all", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Find anagrams", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Copy FAIRY STALE", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy FAIRY TALES", exact: true }),
  ).toHaveCount(0);
  const pairs = await page.locator(".word-chip").allTextContents();
  expect(
    pairs.every(
      (pair) =>
        pair.split(" ").includes("FAIRY") && !pair.split(" ").includes("TALES"),
    ),
  ).toBe(true);
  await page.getByLabel("Min. letters per word", { exact: true }).fill("11");
  await page.getByRole("radio", { name: "One word", exact: true }).check();
  await expect(page.locator(".anagram-options")).toBeHidden();
  await expect(
    page.getByLabel("Required word", { exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Your letters", { exact: true }).fill("LISTEN");
  await page
    .getByRole("button", { name: "Find anagrams", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Copy SILENT", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".anagram-result-note")).toBeHidden();
  await page.getByRole("button", { name: "Clear all", exact: true }).click();
  await expect(
    page.getByRole("radio", { name: "One word", exact: true }),
  ).toBeChecked();
  await expect(page.getByLabel("Required word", { exact: true })).toHaveValue(
    "",
  );
});

test("invalid pair constraints explain the problem before downloading a dictionary", async ({
  page,
}) => {
  const downloads: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/dictionary/")) downloads.push(r.url());
  });
  await page.goto("/anagram-solver/");
  await page.getByRole("radio", { name: "Two words", exact: true }).check();
  await page.getByLabel("Your letters", { exact: true }).fill("RAIL SAFETY");
  await page.getByLabel("Required word", { exact: true }).fill("FAIRYY");
  await page
    .getByRole("button", { name: "Find anagrams", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("extra copies");
  expect(downloads).toEqual([]);
  await page.getByLabel("Required word", { exact: true }).fill("FAIRY");
  await page.getByLabel("Exclude words", { exact: true }).fill("FAIRY");
  await page
    .getByRole("button", { name: "Find anagrams", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("also excluded");
  expect(downloads).toEqual([]);
});

test("a bounded pair search labels the cap and copies exactly the returned set", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const permute = (s: string): string[] =>
    s
      ? [...s].flatMap((c, i) =>
          permute(s.slice(0, i) + s.slice(i + 1)).map((tail) => c + tail),
        )
      : [""];
  const words = permute("abcde");
  await page.route("**/dictionary/manifest.json", (r) =>
    r.fulfill({
      json: {
        count: words.length,
        files: { 5: { file: "fixture-5.json", count: words.length } },
      },
    }),
  );
  await page.route("**/dictionary/fixture-5.json", (r) =>
    r.fulfill({ json: words }),
  );
  await page.goto("/anagram-solver/#example=two-word-anagrams");
  await page.getByLabel("Your letters", { exact: true }).fill("ABCDEABCDE");
  await page
    .getByRole("button", { name: "Find anagrams", exact: true })
    .click();
  await expect(page.locator(".result-title")).toHaveText("1,000 pairs shown");
  await expect(page.locator(".anagram-result-note")).toContainText(
    "More matches exist",
  );
  await page
    .getByRole("button", { name: "Copy 1,000 pairs", exact: true })
    .click();
  const pairs = (
    await page.evaluate(() => navigator.clipboard.readText())
  ).split("\n");
  expect(pairs).toHaveLength(1000);
  expect(new Set(pairs).size).toBe(1000);
  expect(
    pairs.every(
      (pair) => [...pair.replace(/ /g, "")].sort().join("") === "AABBCCDDEE",
    ),
  ).toBe(true);
});

test("pair controls fit on mobile and explicit searches focus their results", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/anagram-solver/#example=two-word-anagrams");
  await expect(
    page.getByRole("button", { name: "Copy FAIRY TALES", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Find pairs", exact: true }).click();
  await expect(page.locator(".result-title")).toBeFocused();
  await expect(page.locator(".result-title")).toBeInViewport();
});
