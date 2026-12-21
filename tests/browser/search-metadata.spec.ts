import { test, expect } from "@playwright/test";

test.use({ javaScriptEnabled: false });

test("headline counts match the static lists and the ET answer", async ({ page }) => {
  for (const slug of [
    "ending-in-et",
    "ending-in-e",
    "starting-with-o",
    "starting-with-e",
    "with-i-in-the-middle",
  ]) {
    await page.goto(`/5-letter-words-${slug}/`);
    const words = await page.locator(".static-word-list li").allTextContents();
    const count = words.length.toLocaleString("en");
    expect(words.length).toBeGreaterThan(0);
    expect(await page.title()).toMatch(new RegExp(`^${count} Five-Letter Words `));
    await expect(page.locator(".collection-summary strong")).toHaveText(`${count} matching words`);
    if (slug === "ending-in-et") {
      const endings = words.filter((word) => word.endsWith("EET"));
      expect(words.filter((word) => word.endsWith("IET"))).toEqual(["QUIET"]);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content", new RegExp(`QUIET.*${endings.length} words ending in EET`),
      );
      await expect(page.locator(".collection-guide")).toContainText(endings.join(", "));
    }
  }
});

test("list referrals work without scripts and their examples are present", async ({ page }) => {
  for (const [source, target, example] of [
    ["with-no-repeating-letters", "starting-with-u", "UNDER"],
    ["with-e-in-the-middle", "ending-in-al", "IDEAL"],
    ["with-i-in-the-middle", "ending-in-et", "QUIET"],
    ["ending-in-et", "with-i-in-the-middle", "QUIET"],
    ["starting-with-o", "ending-in-er", "OFFER"],
    ["with-no-vowels", "ending-in-y", "SHYLY"],
  ]) {
    await page.goto(`/5-letter-words-${source}/`);
    const href = `/5-letter-words-${target}/`;
    await page.locator(`.collection-guide a[href="${href}"]`).click();
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", "https://wordnifty.com" + href);
    expect(await page.locator(".static-word-list li").allTextContents()).toContain(example);
  }
});
