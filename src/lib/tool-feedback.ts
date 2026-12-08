import type { ToolSlug } from "../data/tools";

const toolNames: Record<ToolSlug, string> = {
  "word-unscrambler": "Word Unscrambler",
  "anagram-solver": "Anagram Solver",
  "word-finder": "Word Finder",
  "five-letter-word-helper": "Five-Letter Word Helper",
};

export const feedbackReasons = [
  { value: "missing-word", label: "I couldn't find the word I need" },
  { value: "unexpected-results", label: "Results don't fit my clues" },
  { value: "hard-to-use", label: "Something is hard to use" },
] as const;

export interface FeedbackReport {
  tool: ToolSlug;
  page: string;
  reason: string;
  details: string;
  resultStatus: string;
  clues?: readonly string[];
}

export function feedbackDraft(report: FeedbackReport) {
  const reason = feedbackReasons.find((item) => item.value === report.reason);
  const tool = toolNames[report.tool];
  if (!reason || typeof tool !== "string") throw new Error("Choose a feedback type.");
  const url = new URL(report.page, "https://wordnifty.com");
  if (url.origin !== "https://wordnifty.com")
    throw new Error("Feedback must refer to a WordNifty page.");
  url.search = "";
  url.hash = "";
  const details = report.details.trim();
  if (details.length > 1500)
    throw new Error("Keep your description to 1,500 characters.");
  const subject = `[WordNifty feedback] ${tool}: ${reason.label}`;
  const body = [
    `Tool: ${tool}`,
    `Page: ${url.href}`,
    `Issue: ${reason.label}`,
    `Results status: ${report.resultStatus.slice(0, 150)}`,
    "",
    "What happened / what I expected:",
    details || "(Please add any helpful details before sending.)",
    "",
    ...(report.clues
      ? [
          "Current clues (included by choice):",
          ...(report.clues.length ? report.clues : ["No clues entered."]),
        ]
      : ["Current clues: not included."]),
  ].join("\n");
  return { subject, body };
}

export function feedbackEmail(
  recipient: string,
  draft: ReturnType<typeof feedbackDraft>,
) {
  if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(recipient))
    throw new Error("Use the contact page to reach WordNifty.");
  const base = `mailto:${recipient}?subject=${encodeURIComponent(draft.subject)}`;
  const full = `${base}&body=${encodeURIComponent(draft.body)}`;
  // Some mobile email handlers truncate long mailto URLs. The full draft
  // remains available to copy; a subject-only link opens the email app.
  const copyRequired = full.length > 1800;
  return { href: copyRequired ? base : full, copyRequired };
}
