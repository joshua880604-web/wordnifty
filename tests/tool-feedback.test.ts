import { describe, expect, it } from "vitest";
import { feedbackDraft, feedbackEmail, feedbackReasons, type FeedbackReport } from "../src/lib/tool-feedback";

const report: FeedbackReport = {
  tool: "word-finder",
  page: "https://wordnifty.com/word-finder/?private=PRIVATE_QUERY#letters=PRIVATE_FRAGMENT",
  reason: "missing-word",
  details: "I expected CAT & COT. Why?\nPlease explain <this>.",
  resultStatus: "3 words found",
};

describe("feedback draft delivery", () => {
  it("includes the problem context while stripping URL queries and fragments", () => {
    const draft = feedbackDraft(report);
    expect(draft.subject).toContain("Word Finder");
    expect(draft.body).toContain("Page: https://wordnifty.com/word-finder/\n");
    expect(draft.body).toContain(report.details);
    expect(draft.body).toContain("Current clues: not included.");
    expect(draft.body).not.toMatch(/PRIVATE_QUERY|PRIVATE_FRAGMENT/);
  });
  it("keeps explicitly included clues readable and handles empty clues", () => {
    expect(feedbackDraft({ ...report, clues: ["Letters / pattern: C?T", "Exclude letters: O"] }).body).toContain("Current clues (included by choice):\nLetters / pattern: C?T\nExclude letters: O");
    expect(feedbackDraft({ ...report, clues: [] }).body).toContain("No clues entered.");
  });
  it("round-trips punctuation, multiline text and Unicode through mailto encoding", () => {
    const draft = feedbackDraft({ ...report, details: "Why CAT & COT?\n字母 é 😀" });
    const delivery = feedbackEmail("joshua880604@gmail.com", draft);
    const url = new URL(delivery.href);
    expect(url.protocol).toBe("mailto:");
    expect(url.pathname).toBe("joshua880604@gmail.com");
    expect(url.searchParams.get("subject")).toBe(draft.subject);
    expect(url.searchParams.get("body")).toBe(draft.body);
    expect(delivery.copyRequired).toBe(false);
  });
  it("preserves a long draft for copying instead of truncating an email URI", () => {
    const details = "字".repeat(1400);
    const draft = feedbackDraft({ ...report, details });
    const delivery = feedbackEmail("joshua880604@gmail.com", draft);
    expect(delivery.copyRequired).toBe(true);
    expect(new URL(delivery.href).searchParams.has("body")).toBe(false);
    expect(draft.body).toContain(details);
  });
  it("recognizes all categories and refuses invalid routing or header inputs", () => {
    for (const reason of feedbackReasons) expect(feedbackDraft({ ...report, reason: reason.value }).body).toContain(reason.label);
    expect(() => feedbackDraft({ ...report, reason: "unknown" })).toThrow();
    expect(() => feedbackDraft({ ...report, tool: "__proto__" as FeedbackReport["tool"] })).toThrow();
    expect(() => feedbackDraft({ ...report, page: "https://example.com/" })).toThrow();
    expect(() => feedbackDraft({ ...report, details: "x".repeat(1501) })).toThrow(/1,500/);
    for (const email of ["bad", "a@example.com?bcc=someone@example.com", "a@example.com\r\nBcc: someone@example.com"]) expect(() => feedbackEmail(email, feedbackDraft(report))).toThrow();
  });
});
