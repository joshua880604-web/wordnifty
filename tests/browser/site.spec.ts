import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import wordListPath from "word-list";

// Functional tests do not send test traffic to the production GA4 property.
// Consent and analytics are exercised separately with a stubbed Google tag.
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    try {
      localStorage.setItem("wordnifty-analytics-v1", "deny");
    } catch {}
  });
});

const routes = [
  "/",
  "/tools/",
  "/word-unscrambler/",
  "/anagram-solver/",
  "/word-finder/",
  "/5-letter-words/",
  "/5-letter-words-ending-in-or/",
  "/5-letter-words-ending-in-ot/",
  "/5-letter-words-ending-in-te/",
  "/5-letter-words-ending-in-en/",
  "/5-letter-words-starting-with-re/",
  "/5-letter-words-starting-with-ca/",
  "/5-letter-words-ending-in-h/",
  "/5-letter-words-ending-in-it/",
  "/5-letter-words-starting-with-d/",
  "/5-letter-words-starting-with-g/",
  "/5-letter-words-ending-in-se/",
  "/5-letter-words-starting-with-i/",
  "/5-letter-words-starting-with-u/",
  "/5-letter-words-ending-in-el/",
  "/5-letter-words-with-z/",
  "/5-letter-words-with-no-repeating-letters/",
  "/5-letter-words-starting-with-a/",
  "/5-letter-words-starting-with-c/",
  "/5-letter-words-starting-with-s/",
  "/5-letter-words-starting-with-sh/",
  "/5-letter-words-starting-with-s-and-ending-with-e/",
  "/5-letter-words-starting-with-st/",
  "/5-letter-words-starting-with-o/",
  "/5-letter-words-starting-with-e/",
  "/5-letter-words-starting-with-t/",
  "/5-letter-words-starting-with-m/",
  "/5-letter-words-starting-with-r/",
  "/5-letter-words-ending-in-ly/",
  "/5-letter-words-with-e-in-the-middle/",
  "/5-letter-words-ending-in-al/",
  "/5-letter-words-ending-in-e/",
  "/5-letter-words-ending-in-ee/",
  "/5-letter-words-ending-in-er/",
  "/5-letter-words-ending-in-et/",
  "/5-letter-words-ending-in-le/",
  "/5-letter-words-ending-in-t/",
  "/5-letter-words-ending-in-y/",
  "/5-letter-words-with-most-vowels/",
  "/5-letter-words-with-no-vowels/",
  "/5-letter-words-with-a-in-the-middle/",
  "/5-letter-words-with-i-in-the-middle/",
  "/5-letter-words-with-o-in-the-middle/",
  "/guides/",
  "/guides/how-to-unscramble-words/",
  "/guides/word-finder-patterns-and-filters/",
  "/guides/repeated-letters-and-color-clues/",
  "/five-letter-word-helper/",
  "/about/",
  "/contact/",
  "/dictionary/",
  "/privacy-policy/",
  "/terms/",
  "/disclaimer/",
];

test("pages, metadata, internal links, structured data, and sitemap", async ({
  page,
  request,
}) => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  const internal = new Set<string>();
  for (const route of routes) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    const title = await page.title();
    expect(titles.has(title)).toBe(false);
    titles.add(title);
    const description = await page
      .locator('meta[name="description"]')
      .getAttribute("content");
    expect(description!.length).toBeGreaterThan(50);
    expect(descriptions.has(description!)).toBe(false);
    descriptions.add(description!);
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      `https://wordnifty.com${route}`,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://wordnifty.com/social-card.png",
    );
    const structured = JSON.parse(
      await page.locator('script[type="application/ld+json"]').innerText(),
    );
    expect(
      structured["@graph"].some(
        (node: Record<string, unknown>) => node["@type"] === "BreadcrumbList",
      ),
    ).toBe(true);
    if (/^\/5-letter-words-/.test(route)) {
      const breadcrumb = structured["@graph"].find(
        (node: Record<string, unknown>) => node["@type"] === "BreadcrumbList",
      );
      expect(
        breadcrumb.itemListElement.map((item: { item: string }) => item.item),
      ).toEqual([
        "https://wordnifty.com/",
        "https://wordnifty.com/5-letter-words/",
        `https://wordnifty.com${route}`,
      ]);
      await expect(
        page
          .getByRole("navigation", { name: "Breadcrumb", exact: true })
          .getByRole("link", { name: "5 Letter Words", exact: true }),
      ).toHaveAttribute("href", "/5-letter-words/");
    }
    if (route.startsWith("/guides/") && route !== "/guides/") {
      expect(
        structured["@graph"].some(
          (node: Record<string, unknown>) => node["@type"] === "TechArticle",
        ),
      ).toBe(true);
      const breadcrumb = structured["@graph"].find(
        (node: Record<string, unknown>) => node["@type"] === "BreadcrumbList",
      );
      expect(
        breadcrumb.itemListElement.map((item: { item: string }) => item.item),
      ).toEqual([
        "https://wordnifty.com/",
        "https://wordnifty.com/guides/",
        `https://wordnifty.com${route}`,
      ]);
      for (const href of await page
        .getByRole("navigation", { name: "On this page", exact: true })
        .locator("a")
        .evaluateAll((links) =>
          links.map((link) => link.getAttribute("href")!),
        ))
        await expect(page.locator(href)).toHaveCount(1);
    }
    if (
      !route.startsWith("/guides/") &&
      (route.includes("solver") ||
        route.includes("finder") ||
        route.includes("helper") ||
        route.includes("unscrambler") ||
        route.startsWith("/5-letter-words"))
    ) {
      expect(
        structured["@graph"].some(
          (node: Record<string, unknown>) => node["@type"] === "WebApplication",
        ),
      ).toBe(true);
    }
    const links = await page
      .locator("a[href]")
      .evaluateAll((elements) =>
        elements.map((element) => element.getAttribute("href")!),
      );
    for (const href of links)
      if (href.startsWith("/") && !href.startsWith("//"))
        internal.add(href.split(/[?#]/)[0]);
    expect(await page.locator('script[src*="google"]').count()).toBe(0);
    expect(await page.locator(".ad-container").count()).toBe(0);
  }
  for (const href of internal)
    expect((await request.get(href)).status(), href).toBe(200);
  const xml = await (await request.get("/sitemap.xml")).text();
  expect([...xml.matchAll(/<loc>/g)]).toHaveLength(routes.length);
  for (const route of routes)
    expect(xml).toContain(`<loc>https://wordnifty.com${route}</loc>`);
  expect(xml).not.toContain("/404/");
  expect((await request.get("/404/")).status()).toBe(200);
  expect((await request.get("/robots.txt")).status()).toBe(200);
  expect((await request.get("/this-page-does-not-exist/")).status()).toBe(404);
  const image = await request.get("/social-card.png");
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toContain("image/png");
});

test("home entry passes letters in fragment and finds words", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("What letters do you have?").fill("TAC");
  await page.getByRole("button", { name: "Unscramble letters" }).click();
  await expect(page).toHaveURL(/word-unscrambler\/#letters=TAC/);
  await expect(
    page.getByRole("button", { name: "Copy ACT", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy CAT", exact: true }),
  ).toBeVisible();
});

test("unscrambler filters, wildcard, copy, invalid input, and reset", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/word-unscrambler/");
  await page.getByLabel("Your letters", { exact: true }).fill("C?T");
  await page.locator(".filters summary").click();
  await page.getByLabel("Min. length").fill("3");
  await page.getByLabel("Starts with").fill("C");
  await page.getByLabel("Ends with").fill("T");
  await page.getByRole("button", { name: "Find words" }).click();
  await expect(
    page.getByRole("button", { name: "Copy CAT", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Copy CAT", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("CAT copied.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("CAT");
  await page.getByRole("button", { name: "Copy all", exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "CAT",
  );
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page.locator(".word-chip")).toHaveCount(0);
  await page.getByLabel("Your letters", { exact: true }).fill("CAT123");
  await page.getByRole("button", { name: "Find words" }).click();
  await expect(page.getByRole("status")).toContainText("Use English letters");
});

test("anagram uses every letter and displays no partial words", async ({
  page,
}) => {
  await page.goto("/anagram-solver/");
  await page.getByLabel("Your letters", { exact: true }).fill("LISTEN");
  await page.getByRole("button", { name: "Find anagrams" }).click();
  await expect(
    page.getByRole("button", { name: "Copy SILENT", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy ENLIST", exact: true }),
  ).toBeVisible();
  const values = await page.locator(".word-chip").allTextContents();
  expect(values.every((word) => [...word].sort().join("") === "EILNST")).toBe(
    true,
  );
});

test("finder updates live and combines filters", async ({ page }) => {
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern").fill("C?T");
  await expect(
    page.getByRole("button", { name: "Copy CAT", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy COT", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Exclude letters").fill("OU");
  await expect(
    page.getByRole("button", { name: "Copy COT", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Copy CAT", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Word length", { exact: true }).fill("5");
  await expect(page.getByRole("status")).toContainText(
    "Pattern length must agree",
  );
});

test("worker skips matching queries superseded during a shard download", async ({
  page,
}) => {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/dictionary/words-5-*.json", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/");
  const file = readdirSync("dist/_astro").find((name) =>
    /^search\.worker-.*\.js$/.test(name),
  )!;
  const fiveRequested = page.waitForRequest(/\/dictionary\/words-5-/);
  await page.evaluate((url) => {
    const worker = new Worker(url);
    const responses: { id: number; words: string[] }[] = [];
    const state = window as unknown as {
      workerProbe: Worker;
      workerResponses: typeof responses;
    };
    state.workerProbe = worker;
    state.workerResponses = responses;
    worker.onmessage = (event) => responses.push(event.data);
    worker.postMessage({
      id: 1,
      tool: "word-finder",
      input: "",
      filters: { min: 5, max: 5, starts: "A" },
      rounds: [],
    });
  }, `/_astro/${file}`);
  await fiveRequested;
  await page.evaluate(() =>
    (window as unknown as { workerProbe: Worker }).workerProbe.postMessage({
      id: 2,
      tool: "word-finder",
      input: "C?T",
      filters: {},
      rounds: [],
    }),
  );
  await page.waitForFunction(() =>
    (
      window as unknown as { workerResponses: { id: number }[] }
    ).workerResponses.some((entry) => entry.id === 2),
  );
  await page.evaluate(() =>
    (window as unknown as { workerProbe: Worker }).workerProbe.postMessage({
      id: 3,
      tool: "word-finder",
      input: "APPLE",
      filters: {},
      rounds: [],
    }),
  );
  release();
  await page.waitForFunction(() =>
    (
      window as unknown as { workerResponses: { id: number }[] }
    ).workerResponses.some((entry) => entry.id === 3),
  );
  const responses = await page.evaluate(
    () =>
      (
        window as unknown as {
          workerResponses: { id: number; words: string[] }[];
        }
      ).workerResponses,
  );
  expect(responses.map((entry) => entry.id)).toEqual([2, 3]);
  expect(responses[0].words).toEqual(["cat", "cit", "cot", "cut"]);
  expect(responses[1].words).toEqual(["apple"]);
  await page.evaluate(() =>
    (window as unknown as { workerProbe: Worker }).workerProbe.terminate(),
  );
});

test("five-letter finder fixes length and supports sequence filtering", async ({
  page,
}) => {
  await page.goto("/5-letter-words/");
  await expect(page.getByLabel("Word length", { exact: true })).toHaveValue(
    "5",
  );
  await expect(page.getByLabel("Word length", { exact: true })).toHaveAttribute(
    "readonly",
  );
  await page
    .getByRole("button", { name: "A in the middle", exact: true })
    .click();
  await expect(page.getByLabel("Your pattern")).toHaveValue("??A??");
  await expect(page.locator(".result-title")).toHaveText("1,219 words found");
  await page.getByLabel("Your pattern").fill("??A??");
  await page.getByLabel("Ends with", { exact: true }).fill("E");
  await expect(page.locator(".result-panel")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await expect(page.locator(".result-title")).toContainText("words found");
  await expect(page.locator(".word-chip").first()).toBeVisible();
  const values = await page.locator(".word-chip").allTextContents();
  expect(
    values.every(
      (word) => word.length === 5 && word[2] === "A" && word.endsWith("E"),
    ),
  ).toBe(true);
  await page.getByLabel("Your pattern").fill("");
  await page.getByLabel("Ends with", { exact: true }).fill("");
  await page.getByLabel("Contains sequence", { exact: true }).fill("AB");
  await expect(page.locator(".result-panel")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  const sequenceValues = await page.locator(".word-chip").allTextContents();
  expect(sequenceValues.length).toBeGreaterThan(0);
  expect(sequenceValues.every((word) => word.includes("AB"))).toBe(true);
});

test("condition lists are complete and usable without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const sourceWords = [
    ...new Set(
      readFileSync(wordListPath, "utf8")
        .split("\n")
        .map((word) => word.trim().toLowerCase()),
    ),
  ]
    .filter((word) => /^[a-z]{5}$/.test(word))
    .sort();
  for (const [route, accepts] of [
    [
      "/5-letter-words-starting-with-a/",
      (word: string) => word.startsWith("a"),
    ],
    ["/5-letter-words-ending-in-e/", (word: string) => word.endsWith("e")],
    [
      "/5-letter-words-starting-with-s/",
      (word: string) => word.startsWith("s"),
    ],
    ["/5-letter-words-ending-in-er/", (word: string) => word.endsWith("er")],
  ] as const) {
    const response = await page.goto(`http://127.0.0.1:4321${route}`);
    expect(response?.status()).toBe(200);
    const expected = sourceWords
      .filter(accepts)
      .map((word) => word.toUpperCase());
    expect(
      await page.locator(".static-word-list li").allTextContents(),
    ).toEqual(expected);
    await expect(page.locator(".collection-summary strong")).toHaveText(
      `${expected.length.toLocaleString("en")} matching words`,
    );
    await page.locator(".dictionary-group summary").first().click();
    await expect(page.locator(".static-word-list li").first()).toBeVisible();
  }
  await page.goto("http://127.0.0.1:4321/5-letter-words/");
  await expect(page.locator(".collection-summary strong")).toHaveText(
    "12,578 five-letter entries",
  );
  await expect(
    page.getByRole("link", { name: "Starting with A →", exact: true }),
  ).toBeVisible();
  await context.close();
});

for (const condition of [
  {
    route: "/5-letter-words-starting-with-a/",
    field: "Starts with",
    value: "A",
    count: "717",
    example: "A??LE",
    word: "APPLE",
  },
  {
    route: "/5-letter-words-ending-in-e/",
    field: "Ends with",
    value: "E",
    count: "1,485",
    example: "??A?E",
    word: "CRANE",
  },
  {
    route: "/5-letter-words-starting-with-s/",
    field: "Starts with",
    value: "S",
    count: "1,529",
    example: "S?A?E",
    word: "SHARE",
  },
  {
    route: "/5-letter-words-ending-in-er/",
    field: "Ends with",
    value: "ER",
    count: "432",
    example: "?A?ER",
    word: "WATER",
  },
]) {
  test(`${condition.route} applies defaults, refines a pattern, and resets`, async ({
    page,
  }) => {
    await page.goto(condition.route);
    await expect(page.getByLabel(condition.field, { exact: true })).toHaveValue(
      condition.value,
    );
    await expect(page.locator(".result-title")).toHaveText(
      `${condition.count} words found`,
    );
    await page
      .getByRole("button", { name: `Try ${condition.example}`, exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: `Copy ${condition.word}`, exact: true }),
    ).toBeVisible();
    const quick = page.getByRole("group", { name: "Narrow current matches" });
    const option = quick.getByRole("button").first();
    const count = (await option.innerText()).split(" · ")[1];
    await option.click();
    await expect(page.getByLabel(condition.field, { exact: true })).toHaveValue(condition.value);
    await expect(page.locator(".result-title")).toHaveText(
      `${count} ${count === "1" ? "word" : "words"} found`,
    );
    const pattern = await page.getByLabel("Your pattern").inputValue();
    expect([...condition.example].every((c, i) => c === "?" || c === pattern[i])).toBe(true);
    await page
      .getByRole("button", { name: "Reset filters", exact: true })
      .click();
    await expect(page.getByLabel(condition.field, { exact: true })).toHaveValue(
      condition.value,
    );
    await expect(page.getByLabel("Your pattern")).toHaveValue("");
    await expect(page.locator(".result-title")).toHaveText(
      `${condition.count} words found`,
    );
  });
}

test("the unrestricted five-letter finder still switches between searches", async ({ page }) => {
  await page.goto("/5-letter-words/");
  await page
    .getByRole("button", { name: "A in the middle", exact: true })
    .click();
  await expect(page.getByLabel("Starts with", { exact: true })).toHaveValue(
    "",
  );
  await expect(page.getByLabel("Ends with", { exact: true })).toHaveValue("");
  await expect(page.locator(".result-title")).toHaveText("1,219 words found");
  await page.getByRole("button", { name: "Ends in E", exact: true }).click();
  await expect(page.getByLabel("Your pattern")).toHaveValue("");
  await expect(page.getByLabel("Ends with", { exact: true })).toHaveValue(
    "E",
  );
  await expect(page.locator(".result-title")).toHaveText("1,485 words found");
  await page
    .getByRole("button", { name: "Starts with A", exact: true })
    .click();
  await expect(page.getByLabel("Ends with", { exact: true })).toHaveValue("");
  await expect(page.locator(".result-title")).toHaveText("717 words found");
});

test("mobile five-letter tools keep the input and alternate clues within reach", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/5-letter-words/");
  const modes = page.getByRole("navigation", { name: "Five-letter tools" });
  const finder = modes.getByRole("link", { name: "Letter finder" });
  const helper = modes.getByRole("link", { name: "Tile colors" });
  const lists = modes.getByRole("link", { name: "Word lists" });
  await expect(finder).toHaveAttribute("aria-current", "page");
  await expect(page.getByLabel("Your pattern")).toBeInViewport({ ratio: 1 });
  await expect(modes).toBeInViewport({ ratio: 1 });
  await page.getByLabel("Your pattern").fill("A??LE");
  await expect(page.getByRole("button", { name: "Copy APPLE", exact: true })).toBeVisible();
  await helper.click();
  await expect(page).toHaveURL(/\/five-letter-word-helper\/$/);
  await expect(helper).toHaveAttribute("aria-current", "page");
  const guess = page.getByLabel("Enter a five-letter guess");
  await expect(guess).toBeInViewport({ ratio: 1 });
  await expect(guess).toHaveValue("");
  await finder.click();
  await expect(page).toHaveURL(/\/5-letter-words\/$/);
  await expect(page.getByLabel("Your pattern")).toHaveValue("A??LE");
  await helper.click();
  await lists.click();
  await expect(page).toHaveURL(/\/5-letter-words\/#browse-heading$/);
  await expect(page.getByLabel("Your pattern")).toHaveValue("A??LE");
  await expect(page.locator(".result-panel")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator("#browse-heading")).toBeInViewport();
  await page.getByRole("link", { name: "Use the finder ↑" }).click();
  await expect(page.getByLabel("Your pattern")).toBeInViewport();
});

for (const navigation of ["click", "direct", "lists"] as const) {
test(`${navigation} section jump waits for delayed result layout before scrolling`, async ({ page }) => {
  let held = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/dictionary/words-5-*.json", async (route) => {
    held = true;
    await gate;
    await route.continue();
  });
  try {
    await page.goto(`/5-letter-words/${navigation === "direct" ? "#ending-letters" : ""}`);
    await expect.poll(() => held).toBe(true);
    if (navigation === "click") await page.getByRole("navigation", { name: "Five-letter page sections", exact: true })
      .getByRole("link", { name: "Ending letters ↓", exact: true }).click();
    const target = navigation === "lists" ? "#browse-heading" : "#ending-letters";
    if (navigation === "lists") {
      await page.getByRole("navigation", { name: "Five-letter tools" })
        .getByRole("link", { name: "Word lists" }).click();
      await expect(page.locator(target)).toBeInViewport();
    }
    release();
    await expect(page.locator(".result-title")).toHaveText("12,578 words found");
    await expect(page.locator(navigation === "lists" ? target : "#ending-letters-heading")).toBeInViewport();
    expect(new URL(page.url()).hash).toBe(target);
  } finally { release(); }
});
}

test("five-letter navigation connects categories, collections, and the finder", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Main navigation", exact: true })
    .getByRole("link", { name: "5 Letter Words", exact: true })
    .click();
  await expect(page).toHaveURL(/\/5-letter-words\/$/);
  const collections = page.getByRole("navigation", {
    name: "Five-letter word collections",
    exact: true,
  });
  const collectionRoutes = routes.filter((route) => route.startsWith("/5-letter-words-"));
  const links = collections.getByRole("link");
  await expect(links).toHaveCount(collectionRoutes.length);
  const destinations = await links.evaluateAll((anchors) =>
    anchors.map((anchor) => anchor.getAttribute("href")).sort(),
  );
  expect(destinations).toEqual(collectionRoutes.sort());
  const combinedPath = "/5-letter-words-starting-with-s-and-ending-with-e/";
  await expect(page.locator(`#first-and-last a[href="${combinedPath}"]`)).toHaveCount(1);
  await expect(page.locator(`#starting-letters a[href="${combinedPath}"]`)).toHaveCount(0);
  await expect(
    page.locator(".word-collection-card").filter({ has: page.locator(`a[href="${combinedPath}"]`) }),
  ).toContainText("196 matches");
  await collections
    .getByRole("link", { name: "5 letter words ending in ER", exact: true })
    .click();
  await expect(page).toHaveURL(/\/5-letter-words-ending-in-er\/$/);
  await expect(
    page.locator(".five-letter-navigation a[aria-current=page]"),
  ).toHaveAttribute("href", "/5-letter-words-ending-in-er/");
  await collections
    .getByRole("link", { name: "5 letter words starting with S", exact: true })
    .click();
  await expect(page.locator(".result-title")).toHaveText("1,529 words found");
  await page
    .getByRole("navigation", { name: "Breadcrumb", exact: true })
    .getByRole("link", { name: "5 Letter Words", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Five-letter page sections", exact: true })
    .getByRole("link", { name: "Ending letters ↓", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Ending letters", exact: true }),
  ).toBeInViewport();
  await page
    .getByRole("button", {
      name: "Find words with A in the middle",
      exact: true,
    })
    .click();
  await expect(page.getByLabel("Your pattern")).toHaveValue("??A??");
  await expect(page.getByLabel("Your pattern")).toBeFocused();
  await expect(page.locator(".result-title")).toHaveText("1,219 words found");
});

test("unscrambling guide loads tile, blank, and exact-anagram examples", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Main navigation", exact: true })
    .getByRole("link", { name: "Guides", exact: true })
    .click();
  await page
    .getByRole("link", { name: "How to Unscramble Words →", exact: true })
    .click();
  await page
    .getByRole("link", {
      name: "Try BOOK with three- to four-letter results",
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(/word-unscrambler\/#example=book-tiles$/);
  await expect(page.getByLabel("Your letters", { exact: true })).toHaveValue(
    "BOOK",
  );
  await expect(
    page.getByRole("button", { name: "Copy BOO", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "How to Unscramble Words →", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Try CT? with the C-to-T filters", exact: true })
    .click();
  await expect(page.getByLabel("Your letters", { exact: true })).toHaveValue(
    "CT?",
  );
  await expect(page.locator(".result-title")).toHaveText("4 words found");
  expect((await page.locator(".word-chip").allTextContents()).sort()).toEqual([
    "CAT",
    "CIT",
    "COT",
    "CUT",
  ]);
  await page
    .getByRole("link", { name: "How to Unscramble Words →", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Try exact LISTEN anagrams", exact: true })
    .click();
  await expect(page).toHaveURL(/anagram-solver\/#example=listen-anagrams$/);
  await expect(
    page.getByRole("button", { name: "Copy SILENT", exact: true }),
  ).toBeVisible();
});

test("pattern guide examples load positions and replace filters on hash changes", async ({
  page,
}) => {
  await page.goto("/guides/word-finder-patterns-and-filters/");
  await page
    .getByRole("link", { name: "Try the C?T pattern", exact: true })
    .click();
  await expect(page.getByLabel("Your pattern")).toHaveValue("C?T");
  await expect(
    page.getByRole("button", { name: "Copy CAT", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", {
      name: "Word Finder Patterns and Filters →",
      exact: true,
    })
    .click();
  await page
    .getByRole("link", {
      name: "Try A and B in any order",
      exact: true,
    })
    .click();
  await expect(page.getByLabel("Word length", { exact: true })).toHaveValue(
    "5",
  );
  await expect(
    page.getByLabel("Contains letters", { exact: true }),
  ).toHaveValue("AB");
  await expect(page.locator(".result-title")).toHaveText("601 words found");
  await expect(
    page.getByRole("button", { name: "Copy BAKER", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Starts with", { exact: true }).fill("A");
  await page.goto("/word-finder/#example=contains-sequence");
  await expect(page.getByLabel("Starts with", { exact: true })).toHaveValue("");
  await expect(
    page.getByLabel("Contains letters", { exact: true }),
  ).toHaveValue("");
  await expect(
    page.getByLabel("Contains sequence", { exact: true }),
  ).toHaveValue("AB");
  await expect(page.locator(".result-title")).toHaveText("155 words found");
  await expect(
    page.getByRole("button", { name: "Copy CABLE", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy BAKER", exact: true }),
  ).toHaveCount(0);
});

test("color guide examples keep feedback labels and editable rounds consistent", async ({
  page,
}) => {
  await page.goto("/guides/repeated-letters-and-color-clues/");
  expect(
    await page.locator(".feedback-example-label").allTextContents(),
  ).toEqual([
    "green",
    "yellow",
    "gray",
    "gray",
    "green",
    "yellow",
    "yellow",
    "green",
    "yellow",
    "gray",
  ]);
  await page
    .getByRole("link", { name: "Load the ALLEE feedback example", exact: true })
    .click();
  await expect(page.locator(".guess-round")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Copy APPLE", exact: true }),
  ).toBeVisible();
  await page.locator(".feedback-tile").first().click();
  await expect(
    page.getByRole("button", { name: "Copy APPLE", exact: true }),
  ).toHaveCount(0);
  await page.goto("/five-letter-word-helper/#example=two-round-clues");
  await expect(page.locator(".guess-round")).toHaveCount(2);
  await expect(page.locator(".feedback-tile").first()).toHaveClass(/green/);
  await expect(page.locator(".feedback-tile").nth(7)).toHaveClass(/green/);
  await expect(
    page.getByRole("button", { name: "Copy APPLE", exact: true }),
  ).toBeVisible();
  await page.goto("/five-letter-word-helper/#example=repeated-letter-clues");
  await expect(page.locator(".guess-round")).toHaveCount(1);
  await expect(page.locator(".feedback-tile").first()).toHaveClass(/green/);
  await page
    .getByRole("button", { name: "Reset all rounds", exact: true })
    .click();
  await expect(page.locator(".guess-round")).toHaveCount(0);
  await expect(page.locator(".word-chip")).toHaveCount(0);
});

test("example fragments ignore unknown IDs, other tools, and conflicting fixed lengths", async ({
  page,
}) => {
  await page.goto("/anagram-solver/#example=blank-tile");
  await expect(page.getByLabel("Your letters", { exact: true })).toHaveValue(
    "",
  );
  await expect(page.locator(".word-chip")).toHaveCount(0);
  await page.goto("/word-finder/#example=__proto__");
  await expect(page.getByLabel("Your pattern")).toHaveValue("");
  await expect(page.locator(".word-chip")).toHaveCount(0);
  await page.goto("/5-letter-words/#example=known-positions");
  await expect(page.getByLabel("Your pattern")).toHaveValue("");
  await expect(page.getByLabel("Word length", { exact: true })).toHaveValue(
    "5",
  );
  await expect(page.locator(".result-title")).toHaveText("12,578 words found");
});

test("multi-round colored clues handle duplicates and reset", async ({
  page,
}) => {
  await page.goto("/five-letter-word-helper/");
  await page.getByLabel("Enter a five-letter guess").fill("ALLEE");
  await page.getByRole("button", { name: "Add round" }).click();
  for (const [index, clicks] of [
    [0, 2],
    [1, 1],
    [4, 2],
  ]) {
    for (let i = 0; i < clicks; i++)
      await page.locator(".feedback-tile").nth(index).click();
  }
  await expect(
    page.getByRole("button", { name: "Copy APPLE", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Enter a five-letter guess").fill("APPLE");
  await page.getByRole("button", { name: "Add round" }).click();
  for (let index = 5; index < 10; index++) {
    await page.locator(".feedback-tile").nth(index).click();
    await page.locator(".feedback-tile").nth(index).click();
  }
  await expect(page.locator(".word-chip")).toHaveCount(1);
  await expect(page.locator(".word-chip")).toHaveText("APPLE");
  await page.getByRole("button", { name: "Remove round 2" }).click();
  await expect(page.locator(".guess-round")).toHaveCount(1);
  await page.getByRole("button", { name: "Reset all rounds" }).click();
  await expect(page.locator(".guess-round")).toHaveCount(0);
  await expect(page.locator(".word-chip")).toHaveCount(0);
});

for (const width of [360, 768, 820, 1024, 1280]) {
  test(`responsive layout and navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const route of [
      "/",
      "/word-unscrambler/",
      "/five-letter-word-helper/",
      "/5-letter-words/",
      "/5-letter-words-starting-with-a/",
      "/5-letter-words-starting-with-s/",
      "/5-letter-words-ending-in-e/",
      "/5-letter-words-ending-in-er/",
      "/guides/",
      "/guides/how-to-unscramble-words/",
      "/guides/word-finder-patterns-and-filters/",
      "/guides/repeated-letters-and-color-clues/",
    ]) {
      await page.goto(route);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
    await page.goto("/");
    if (width <= 780) {
      await page.locator(".mobile-nav summary").click();
      await page
        .getByRole("navigation", { name: "Mobile navigation" })
        .getByRole("link", { name: "Anagram Solver" })
        .click();
    } else {
      const brand = await page.locator(".site-header .brand").boundingBox();
      const nav = await page
        .getByRole("navigation", { name: "Main navigation", exact: true })
        .boundingBox();
      const cta = await page.locator(".nav-cta").boundingBox();
      expect(brand!.x + brand!.width).toBeLessThanOrEqual(nav!.x);
      expect(nav!.x + nav!.width).toBeLessThanOrEqual(cta!.x);
      await page
        .getByRole("navigation", { name: "Main navigation" })
        .getByRole("link", { name: "Anagram Solver" })
        .click();
    }
    await expect(page).toHaveURL(/\/anagram-solver\/$/);
    await page.getByLabel("Your letters", { exact: true }).focus();
    await page.keyboard.type("LISTEN");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("button", { name: "Copy SILENT", exact: true }),
    ).toBeVisible();
  });
}
