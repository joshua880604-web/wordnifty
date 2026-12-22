import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 360, height: 760 }, reducedMotion: "reduce" });

const guides = [
  ["ending-in-et", ["S?EET", "??EET", "??SET"]],
  ["starting-with-e", ["E?R?E", "E?I?E", "EAR??"]],
  ["ending-in-t", ["T??ST", "?OAST", "S?ORT"]],
  ["ending-in-en", ["??EEN", "?AVEN", "?ATEN"]],
  ["ending-in-or", ["??OOR", "?O?OR", "M?NOR"]],
  ["starting-with-o", ["O?DER", "OF?E?", "O??EN"]],
  ["starting-with-d", ["DRE??", "DREA?", "DR?VE"]],
  ["starting-with-g", ["GRA?E", "G?ASS", "GL?DE"]],
  ["starting-with-ca", ["CA??I", "CAN??", "CAL??"]],
  ["starting-with-re", ["REA??", "REAC?", "RE?IT"]],
  ["ending-in-ot", ["PI?OT", "A??OT", "??OOT"]],
  ["ending-in-se", ["HO?SE", "?OOSE", "AR?SE"]],
  ["with-a-in-the-middle", ["?EAR?", "?OAT?", "STA?E"]],
  ["with-i-in-the-middle", ["PRI?E", "??IFT", "?RICK"]],
  ["ending-in-ee", ["??REE", "E??EE", "?E?EE"]],
  ["ending-in-er", ["?AKER", "?ATER", "?IDER"]],
  ["ending-in-it", ["??BIT", "??LIT", "?I?IT"]],
  ["ending-in-te", ["W?ITE", "?LATE", "??TTE"]],
  ["starting-with-r", ["R???R", "R?D?R", "R?VER"]],
  ["starting-with-u", ["UN??E", "U?SET", "U?DER"]],
  ["starting-with-m", ["MY???", "M?STY", "MO?SE"]],
  ["starting-with-i", ["I?LET", "IN?PT", "IN?ER"]],
  ["starting-with-t", ["T???T", "T??ST", "TH??E"]],
  ["starting-with-sh", ["SH??E", "SH?RE", "SH?NE"]],
  ["starting-with-st", ["ST?CK", "ST?MP", "STOR?"]],
  ["ending-in-e", ["E???E", "?EE?E", "??REE"]],
  ["ending-in-le", ["?A?LE", "??ALE", "A?PLE"]],
  ["starting-with-c", ["C?A?E", "CRA?E", "C???C"]],
  ["starting-with-a", ["A?A?E", "A???A", "AN??E"]],
  ["ending-in-al", ["??TAL", "??NAL", "PE?AL"]],
  ["ending-in-el", ["?A?EL", "??EEL", "?EVEL"]],
  ["ending-in-ly", ["?A?LY", "DA?LY", "DO?LY"]],
  ["starting-with-s", ["S?S??", "S?S?I", "S??S?"]],
  ["starting-with-s-and-ending-with-e", ["S?A?E", "S?ATE", "SHA?E"]],
  ["with-e-in-the-middle", ["??E?R", "??EAR", "??EER"]],
  ["with-o-in-the-middle", ["??ONE", "??ORE", "STO?E"]],
] as const;

for (const [slug, patterns] of guides) {
  test(`${slug}: guide patterns filter the list without changing finder clues`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("wordnifty-analytics-v1", "deny"));
    await page.goto(`/5-letter-words-${slug}/`);
    const words = await page.locator(".static-word-list li").allTextContents();
    const exclude = page.getByLabel("Exclude letters", { exact: true });
    await exclude.fill("R");
    const title = page.locator("#live-results");
    const kept = words.filter(word => !word.includes("R")).length;
    await expect(title).toHaveText(`${kept.toLocaleString("en")} words found`);

    const list = page.locator("#word-list");
    const clear = list.getByRole("button", { name: "Clear filter" });
    const group = page.getByRole("group", { name: "Filter the full list by pattern" });
    for (const pattern of patterns) {
      const matches = words.filter(word =>
        [...pattern].every((letter, i) => letter === "?" || word[i] === letter),
      );
      expect(matches.length).toBeGreaterThan(0);
      await group.getByRole("button", { name: "Show " + pattern, exact: true }).click();
      await expect(clear).toBeFocused();
      await expect(clear).toBeInViewport();
      await expect(list.getByLabel("Filter this list")).toHaveValue(pattern);
      await expect(list.locator(".list-count")).toHaveText(
        `${matches.length} of ${words.length.toLocaleString("en")} words`,
      );
      await expect(list.locator(".browse-word:visible")).toHaveText(matches);
      await expect(exclude).toHaveValue("R");
      await expect(title).toHaveText(`${kept.toLocaleString("en")} words found`);
    }
    await clear.click();
    await expect(list.locator("li:not([hidden])")).toHaveCount(words.length);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
}
