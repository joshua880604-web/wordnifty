import { expect, test } from "@playwright/test";

const collection = "/5-letter-words-starting-with-s-and-ending-with-e/";

test("first visit keeps the primary action above both consent choices", async ({ page }) => {
  for (const path of ["/", "/5-letter-words/", collection, "/5-letter-words-starting-with-m/", "/5-letter-words-with-no-repeating-letters/"]) {
    await page.goto(path);
    const banner = page.locator(".consent-banner");
    const submit = page.locator("form button[type=submit]").first();
    await expect(banner).toBeVisible();
    await expect(submit).toBeEnabled();
    for (const [width, height] of [[320, 568], [360, 640], [375, 667], [360, 740], [390, 844], [412, 915]]) {
      await page.setViewportSize({ width, height });
      const button = (await submit.boundingBox())!;
      expect(button.y).toBeGreaterThan(0);
      expect(button.y + button.height, path).toBeLessThan((await banner.boundingBox())!.y);
      await expect(banner.getByRole("button", { name: "Decline" })).toBeInViewport({ ratio: 1 });
      await expect(banner.getByRole("button", { name: "Allow analytics" })).toBeInViewport({ ratio: 1 });
    }
  }
});

test("without JavaScript the search controls are inert and static words remain usable", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of ["/", "/word-finder/", "/word-unscrambler/", "/anagram-solver/", "/five-letter-word-helper/", "/5-letter-words/", collection]) {
    await page.goto("http://127.0.0.1:4321" + path);
    await expect(page.locator("#letters, #quick-letters")).toBeDisabled();
    await expect(page.locator("form").first().locator("button[type=submit]:enabled")).toHaveCount(0);
    await expect(page.getByText(/Enable JavaScript/).first()).toBeVisible();
  }
  await page.locator(".collection-examples summary").click();
  await expect(page.locator(".collection-examples li").first()).toBeVisible();
  await page.locator(".dictionary-group summary").first().click();
  await expect(page.locator(".static-word-list li").first()).toBeVisible();
  await context.close();
});

test("even a native submission bypassing the JS handler cannot transmit clues", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/*", (route) => {
    if (route.request().url().includes("PRIVATE")) {
      requests.push(route.request().url());
      return route.abort();
    }
    return route.continue();
  });
  await page.goto("/word-finder/");
  await page.locator("#letters").fill("PRIVATE");
  const directive = await page.locator(".search-form").evaluate((form: HTMLFormElement) =>
    new Promise<string>((resolve) => {
      document.addEventListener("securitypolicyviolation", (event) => resolve(event.effectiveDirective), { once: true });
      form.submit();
    }),
  );
  expect(directive).toBe("form-action");
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => location.pathname + location.search)).toBe("/word-finder/");
});
