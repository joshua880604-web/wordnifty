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

test("phrase order, split filters, sorting and copying share the selected pairs", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 360, height: 820 });
  const requests: string[] = [];
  page.on("request", r => { if (r.url().includes("/phrases/")) requests.push(new URL(r.url()).pathname); });
  await page.goto("/anagram-solver/#example=listed-phrase");
  const views = page.locator(".pair-views");
  const results = page.locator(".word-chip");
  await expect(results.first()).toHaveText("ICE CREAM");
  const all = await results.allTextContents();
  expect(all).not.toContain("CREAM ICE");
  await views.getByRole("button", { name: /Dictionary phrases/ }).click();
  await expect(results).toHaveText(["ICE CREAM"]);
  await page.getByRole("button", { name: "Copy 1 pair", exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("ICE CREAM");
  await page.getByLabel("Sort results").selectOption("alpha");
  await expect(views.locator('[data-view="listed"]')).toHaveAttribute("aria-pressed", "true");
  await views.getByRole("button", { name: /4 \+ 4/ }).click();
  const even = all.filter(pair => pair.indexOf(" ") === 4).sort();
  expect(await results.allTextContents()).toEqual(even);
  await page.locator(".copy-all").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(even.join("\n"));
  await views.getByRole("button", { name: /All pairs/ }).click();
  await page.getByLabel("Sort results").selectOption("length");
  await expect(results.first()).toHaveText(even[0]);
  expect((await results.allTextContents()).slice(0, even.length)).toEqual(even);
  expect(requests).toEqual(["/phrases/oewn-2025-8.json"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator("#letters").fill("CAT");
  await expect(views).toBeHidden();
  await expect(page.locator(".copy-all")).toBeDisabled();
});

test("missing optional phrase data keeps every match and retries", async ({ page }) => {
  await page.route("**/phrases/**", route => route.abort(), { times: 1 });
  await page.goto("/anagram-solver/#example=listed-phrase");
  await expect(page.locator(".anagram-result-note")).toContainText("Phrase data could not load");
  const chips = page.locator(".word-chip");
  const before = await chips.allTextContents();
  expect(before).toContain("CREAM ICE");
  await page.getByRole("button", { name: "Find pairs", exact: true }).click();
  await expect(chips.first()).toHaveText("ICE CREAM");
  const keys = (list: string[]) => list.map(pair => pair.split(" ").sort().join(" ")).sort();
  expect(keys(await chips.allTextContents())).toEqual(keys(before));
});

test("a required word explains the leftover letters and excluded partners", async ({ page }) => {
  await page.goto("/anagram-solver/");
  await page.getByRole("radio", { name: "Two words", exact: true }).check();
  await page.locator("#letters").fill("CATQQQ");
  await page.locator("[name=requiredWord]").fill("CAT");
  const submit = page.getByRole("button", { name: "Find pairs", exact: true });
  const panel = page.locator(".letter-recovery");
  await submit.click();
  await expect(panel).toContainText("CAT leaves QQQ");
  await page.locator("#letters").fill("CATDOG");
  await page.locator("[name=excludedWords]").fill("GOD, DOG");
  await submit.click();
  await expect(panel).toContainText("exclusions block");
  await panel.getByRole("button", { name: "Remove excluded words" }).click();
  await expect(page.locator(".word-chip")).toHaveCount(2);
  await expect(page.locator("[name=requiredWord]")).toHaveValue("CAT");
});
