import { test, expect, type Page } from "@playwright/test";

const measurementId = "G-Q7MFDDPF03";
async function commands(page: Page) {
  return page.evaluate(() =>
    (window.dataLayer ?? []).map((entry) =>
      Array.from(entry as ArrayLike<unknown>),
    ),
  );
}
async function events(page: Page, name: string) {
  return (await commands(page)).filter(
    (entry) => entry[0] === "event" && entry[1] === name,
  );
}

test.beforeEach(async ({ context }) => {
  await context.route(
    /https:\/\/([^/]+\.)?(googletagmanager\.com|google-analytics\.com)\//,
    async (route) => {
      if (route.request().url().includes("/gtag/js?"))
        await route.fulfill({
          contentType: "application/javascript",
          body: "/* Isolated test tag: no analytics transport. */",
        });
      else await route.abort();
    },
  );
});

test("analytics waits for consent, persists a decline, and redacts URLs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 900 });
  const requests: string[] = [];
  page.on("request", (request) => {
    if (/googletagmanager|google-analytics/.test(request.url()))
      requests.push(request.url());
  });
  await page.goto("/word-unscrambler/?letters=TAC#letters=CAT", {
    referer: "http://127.0.0.1:4321/guides/?referrer_secret=PRIVATE_REFERRER",
  });
  await expect(
    page.getByRole("button", { name: "Copy CAT", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Analytics preferences", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Allow analytics", exact: true }),
  ).toBeInViewport();
  await expect(
    page.getByRole("button", { name: "Decline", exact: true }),
  ).toBeInViewport();
  expect(requests).toEqual([]);
  expect(await commands(page)).toEqual([]);
  await page.getByRole("button", { name: "Decline", exact: true }).click();
  await page.reload();
  await expect(page.locator(".consent-banner")).toBeHidden();
  expect(
    await page.evaluate(() => localStorage.getItem("wordnifty-analytics-v1")),
  ).toBe("deny");
  expect(requests).toEqual([]);
  await page
    .getByRole("button", { name: "Privacy preferences", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Allow analytics", exact: true })
    .click();
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]).toBe(
    `https://www.googletagmanager.com/gtag/js?id=${measurementId}`,
  );
  const configured = (await commands(page)).find(
    (entry) => entry[0] === "config",
  );
  expect(configured?.[1]).toBe(measurementId);
  expect(configured?.[2]).toMatchObject({
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  expect(await events(page, "page_view")).toHaveLength(1);
  const pageView = (await events(page, "page_view"))[0][2] as Record<
    string,
    unknown
  >;
  expect(pageView.page_location).toBe(
    "http://127.0.0.1:4321/word-unscrambler/",
  );
  expect(String(pageView.page_referrer)).not.toMatch(/[?#]/);
  expect(JSON.stringify(await commands(page))).not.toContain(
    "PRIVATE_REFERRER",
  );
  expect(JSON.stringify(await commands(page))).not.toContain("letters=");
  expect(await events(page, "tool_search")).toEqual([]);
});

test("tool events contain only allowed aggregates and do not count sorting twice", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/word-finder/#private=PRIVATE_FRAGMENT");
  await page
    .getByRole("button", { name: "Allow analytics", exact: true })
    .click();
  await page.getByLabel("Your pattern").fill("C?T");
  await expect(
    page.getByRole("button", { name: "Copy CAT", exact: true }),
  ).toBeVisible();
  expect(await events(page, "tool_search")).toHaveLength(1);
  expect((await events(page, "tool_search"))[0][2]).toMatchObject({
    tool_name: "word-finder",
    result_group: "2_to_10",
  });
  await page.getByRole("button", { name: "Word details for CAT", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Noun", exact: true })).toBeVisible();
  const nextResult = page.getByRole("button", { name: "Next matching result", exact: true });
  const previousResult = page.getByRole("button", { name: "Previous matching result", exact: true });
  await (await nextResult.isEnabled() ? nextResult : previousResult).click();
  const viewedWord = (await page.getByRole("dialog").locator(".word-detail-entry > h3").textContent())!;
  expect(viewedWord).not.toBe("CAT");
  expect(await events(page, "tool_search")).toHaveLength(1);
  expect(await events(page, "tool_copy")).toHaveLength(0);
  expect(JSON.stringify(await commands(page))).not.toContain("CAT");
  expect(JSON.stringify(await commands(page))).not.toContain(viewedWord);
  await page.getByRole("button", { name: "Close word details", exact: true }).click();
  await page.getByLabel("Sort results", { exact: true }).selectOption("alpha");
  await expect(page.locator(".result-panel")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  expect(await events(page, "tool_search")).toHaveLength(1);
  await page.getByRole("button", { name: "Copy CAT", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("CAT copied.");
  await page.getByRole("button", { name: "Copy all", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText(
    "All matching words copied.",
  );
  const copied = (await events(page, "tool_copy")).map((entry) => entry[2]);
  expect(copied).toHaveLength(2);
  expect(copied[0]).toMatchObject({ copy_type: "single", copy_group: "1" });
  expect(copied[1]).toMatchObject({ copy_type: "all", copy_group: "2_to_10" });
  await page.getByLabel("Your pattern").fill("ZZZZZ");
  await expect(page.locator(".result-title")).toHaveText("0 words found");
  expect(await events(page, "tool_search")).toHaveLength(2);
  expect(await events(page, "tool_no_results")).toHaveLength(1);
  for (const entry of (await commands(page)).filter(
    (entry) => entry[0] === "event" && entry[1] !== "page_view",
  )) {
    const parameters = entry[2] as Record<string, unknown>;
    expect(
      Object.keys(parameters).every((key) =>
        [
          "page_location",
          "page_referrer",
          "send_to",
          "tool_name",
          "result_group",
          "copy_type",
          "copy_group",
        ].includes(key),
      ),
    ).toBe(true);
    expect(parameters.page_location).toBe("http://127.0.0.1:4321/word-finder/");
  }
  const payload = JSON.stringify(await commands(page));
  for (const value of ["C?T", "ZZZZZ", "CAT", "PRIVATE_FRAGMENT"])
    expect(payload).not.toContain(value);
});

test("two-word searches keep input, required words, exclusions and result text out of analytics", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/anagram-solver/");
  await page
    .getByRole("button", { name: "Allow analytics", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Try a required word", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Copy FAIRY TALES", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Exclude words", { exact: true }).fill("secret");
  await page
    .getByRole("button", { name: "Find anagrams", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Copy FAIRY TALES", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Copy FAIRY TALES", exact: true })
    .click();
  await expect
    .poll(async () => (await events(page, "tool_copy")).length)
    .toBe(1);
  const searches = await events(page, "tool_search");
  expect(searches).toHaveLength(2);
  for (const event of searches) {
    const params = event[2] as Record<string, unknown>;
    expect(params.tool_name).toBe("anagram-solver");
    expect(Object.keys(params).sort()).toEqual([
      "page_location",
      "page_referrer",
      "result_group",
      "send_to",
      "tool_name",
    ]);
  }
  expect(JSON.stringify(await commands(page))).not.toMatch(
    /RAIL|FAIRY|secret|requiredWord|excludedWords|anagramOptions|anagramMode/,
  );
});

test("recommendations do not add search counts or expose pending guesses and options", async ({
  page,
  context,
}) => {
  await context.addInitScript(() =>
    localStorage.setItem("wordnifty-analytics-v1", "allow"),
  );
  await page.goto("/five-letter-word-helper/#example=next-guess-comparison");
  await expect(page.locator(".word-chip").first()).toBeVisible();
  await expect
    .poll(async () => (await events(page, "tool_search")).length)
    .toBe(1);
  await page.getByLabel("Enter a five-letter guess").fill("VIVID");
  await page
    .getByRole("button", { name: "Compare next guesses", exact: true })
    .click();
  await expect(page.locator(".suggestion-card")).toHaveCount(3);
  await page
    .getByRole("checkbox", { name: "Allow exploration guesses", exact: true })
    .check();
  await page
    .getByRole("button", { name: "Compare next guesses", exact: true })
    .click();
  await expect(page.locator(".suggestion-card")).toHaveCount(3);
  expect(await events(page, "tool_search")).toHaveLength(1);
  const searches = await events(page, "tool_search");
  expect(Object.keys(searches[0][2] as Record<string, unknown>).sort()).toEqual(
    ["page_location", "page_referrer", "result_group", "send_to", "tool_name"],
  );
  expect(JSON.stringify(await commands(page))).not.toMatch(
    /MIGHT|VIVID|allowExploration|suggestNextGuess|feedbackGroups|guessAnalysis/,
  );
});

test("restoring saved inputs does not replay a search or reveal stored text", async ({
  page,
  context,
}) => {
  await context.addInitScript(() =>
    localStorage.setItem("wordnifty-analytics-v1", "allow"),
  );
  await page.goto("/word-finder/");
  await page.getByLabel("Your pattern", { exact: true }).fill("C?T");
  await expect(page.locator(".word-chip")).toHaveCount(4);
  await expect
    .poll(async () => (await events(page, "tool_search")).length)
    .toBe(1);
  await page.reload();
  await expect(page.getByLabel("Your pattern", { exact: true })).toHaveValue(
    "C?T",
  );
  await expect(page.locator(".word-chip")).toHaveCount(4);
  expect(await events(page, "tool_search")).toHaveLength(0);
  expect(JSON.stringify(await commands(page))).not.toMatch(
    /C\?T|wordnifty-progress|fields|rounds/,
  );
  await page.getByLabel("Sort results", { exact: true }).selectOption("alpha");
  await expect(page.locator(".result-panel")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  expect(await events(page, "tool_search")).toHaveLength(0);
});

test("reviewing color conflicts adds no search or copy events and keeps feedback private", async ({ page, context }) => {
  await context.addInitScript(() => localStorage.setItem("wordnifty-analytics-v1", "allow"));
  await page.goto("/five-letter-word-helper/#example=repeated-letter-clues");
  await expect(page.getByRole("button", { name: "Copy APPLE", exact: true })).toBeVisible();
  await page.getByLabel("Enter a five-letter guess", { exact: true }).fill("ARISE");
  await page.getByRole("button", { name: "Add round", exact: true }).click();
  await expect(page.locator(".result-title")).toHaveText("0 candidates");
  const before = await commands(page);
  await page.getByRole("button", { name: "Review round 2", exact: true }).click();
  expect(await commands(page)).toEqual(before);
  expect(JSON.stringify(before)).not.toMatch(/ALLEE|ARISE|APPLE|feedback|conflict|yellow|green/);
});

test("letter recovery counts only a completed changed search and never sends rack or conditions", async ({ page }) => {
  await page.goto("/word-unscrambler/");
  await page.getByRole("button", { name: "Allow analytics", exact: true }).click();
  await page.getByLabel("Your letters", { exact: true }).fill("TAC");
  await page.locator(".filters > summary").click();
  await page.getByLabel("Starts with", { exact: true }).fill("ZZ");
  await page.getByRole("button", { name: "Find words", exact: true }).click();
  await expect(page.locator(".result-title")).toHaveText("0 words found");
  expect(await events(page, "tool_search")).toHaveLength(1);
  const before = await commands(page);
  await page.getByRole("button", { name: "Edit tiles", exact: true }).click();
  expect(await commands(page)).toEqual(before);
  await page.getByRole("button", { name: "Remove starting letters", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copy CAT", exact: true })).toBeVisible();
  expect(await events(page, "tool_search")).toHaveLength(2);
  expect(await events(page, "tool_no_results")).toHaveLength(1);
  expect(await events(page, "tool_copy")).toHaveLength(0);
  expect(JSON.stringify(await commands(page))).not.toMatch(/TAC|CAT|ZZ|missing copies|starts|rack/);
});

test("stored consent loads once and withdrawing removes analytics cookies and requests", async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    if (!localStorage.getItem("wordnifty-analytics-v1"))
      localStorage.setItem("wordnifty-analytics-v1", "allow");
  });
  const tags: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("googletagmanager.com/gtag/js"))
      tags.push(request.url());
  });
  await page.goto("/");
  await expect(page.locator("#wordnifty-ga")).toHaveCount(1);
  await expect(page.locator(".consent-banner")).toBeHidden();
  await page
    .getByRole("button", { name: "Privacy preferences", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Allow analytics", exact: true })
    .click();
  expect(await events(page, "page_view")).toHaveLength(1);
  expect(tags).toHaveLength(1);
  await context.addCookies([
    { name: "_ga", value: "test-client", domain: "127.0.0.1", path: "/" },
    {
      name: "_ga_Q7MFDDPF03",
      value: "test-session",
      domain: "127.0.0.1",
      path: "/",
    },
    { name: "wordnifty-test", value: "retain", domain: "127.0.0.1", path: "/" },
  ]);
  await page
    .getByRole("button", { name: "Privacy preferences", exact: true })
    .click();
  await Promise.all([
    page.waitForEvent("load"),
    page.getByRole("button", { name: "Decline", exact: true }).click(),
  ]);
  await expect(page.locator("#wordnifty-ga")).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem("wordnifty-analytics-v1")),
  ).toBe("deny");
  expect(
    (await context.cookies()).filter((cookie) =>
      /^_ga(?:_|$)/.test(cookie.name),
    ),
  ).toEqual([]);
  expect(
    (await context.cookies()).some(
      (cookie) => cookie.name === "wordnifty-test",
    ),
  ).toBe(true);
  expect(tags).toHaveLength(1);
  expect(await commands(page)).toEqual([]);
  expect(
    await page.evaluate((id) => window[`ga-disable-${id}`], measurementId),
  ).toBe(true);
});

test("automatic lists, sorting and resets never count as searches", async ({ context, page }) => {
  await context.addInitScript(() => localStorage.setItem("wordnifty-analytics-v1", "allow"));
  for (const path of ["/5-letter-words/", "/5-letter-words-ending-in-et/"]) {
    await page.goto(path);
    await expect(page.locator(".word-chip").first()).toBeVisible();
    expect(await events(page, "page_view")).toHaveLength(1);
    expect(await events(page, "tool_search")).toHaveLength(0);
    await page.getByLabel("Sort results").selectOption("alpha");
    await expect(page.locator(".result-panel")).toHaveAttribute("aria-busy", "false");
    expect(await events(page, "tool_search")).toHaveLength(0);
    await page.locator("#letters").fill("QUIET");
    await expect(page.locator(".word-chip")).toHaveText(["QUIET"]);
    expect(await events(page, "tool_search")).toHaveLength(1);
    await page.locator(".reset-button").click();
    await expect(page.locator(".word-chip").nth(1)).toBeVisible();
    expect(await events(page, "tool_search")).toHaveLength(1);
    expect(await events(page, "tool_no_results")).toHaveLength(0);
  }
});

test("list filtering is consent-only and sends a separate count range after a pause", async ({ page }) => {
  await page.goto("/5-letter-words-ending-in-et/");
  await expect(page.locator(".word-chip").first()).toBeVisible();
  const field = page.locator("#filter-list");
  await field.fill("QUIET");
  await page.getByRole("button", { name: "Allow analytics", exact: true }).click();
  await page.waitForTimeout(500);
  expect(await events(page, "tool_list_filter")).toEqual([]);
  await field.fill("SW");
  await field.fill("SWEET");
  await expect.poll(async () => (await events(page, "tool_list_filter")).length).toBe(1);
  const params = (await events(page, "tool_list_filter"))[0][2];
  expect(params).toEqual({
    tool_name: "word-finder",
    result_group: "1",
    page_location: "http://127.0.0.1:4321/5-letter-words-ending-in-et/",
    page_referrer: "",
    send_to: measurementId,
  });
  await field.fill("ZZZZZ");
  await expect.poll(async () => (await events(page, "tool_list_filter")).length).toBe(2);
  expect((await events(page, "tool_list_filter"))[1][2]).toMatchObject({ result_group: "0" });
  await field.fill("A");
  await page.locator(".list-filter button").click();
  await field.fill("[a]");
  await page.waitForTimeout(500);
  expect(await events(page, "tool_list_filter")).toHaveLength(2);
  expect(await events(page, "tool_search")).toHaveLength(0);
  expect(await events(page, "tool_no_results")).toHaveLength(0);
  expect(JSON.stringify(await commands(page))).not.toMatch(/QUIET|SWEET|ZZZZZ/i);
});
