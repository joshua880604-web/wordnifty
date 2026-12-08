import { feedbackDraft, feedbackEmail } from "../lib/tool-feedback";
import type { ToolSlug } from "../data/tools";

const fieldLabels: Record<string, string> = {
  letters: "Letters / pattern / pending guess",
  length: "Word length",
  min: "Minimum length",
  max: "Maximum length",
  starts: "Starts with",
  ends: "Ends with",
  contains: "Contains letters",
  sequence: "Contains sequence",
  excludes: "Exclude letters",
  unique: "No repeated letters",
  useAll: "Use all tiles",
  vowels: "Vowel count (AEIOU)",
  vowelMode: "Count vowels by",
  excludeY: "Exclude Y",
  anagramMode: "Anagram mode",
  minWordLength: "Minimum letters per word",
  maxWordLength: "Maximum letters per word",
  requiredWord: "Required word",
  excludedWords: "Excluded words",
};

function currentClues(root: HTMLElement, form: HTMLFormElement) {
  const data = new FormData(form);
  const lines: string[] = [];
  for (const [name, label] of Object.entries(fieldLabels)) {
    const value = data.get(name);
    if (typeof value !== "string" || !value.trim()) continue;
    if (name === "vowelMode" && !data.get("vowels")) continue;
    const control = form.elements.namedItem(name);
    const checkbox = control instanceof HTMLInputElement && control.type === "checkbox";
    lines.push(`${label}: ${checkbox ? "yes" : value.trim()}`);
  }
  const sort = root.querySelector<HTMLSelectElement>('[name="sort"]');
  if (sort) lines.push(`Sort: ${sort.selectedOptions[0].textContent}`);
  const exploration = root.querySelector<HTMLInputElement>('[name="exploration"]');
  if (exploration) lines.push(`Exploration guesses: ${exploration.checked ? "allowed" : "off"}`);
  [...root.querySelectorAll<HTMLElement>(".guess-round")].slice(0, 6).forEach((round, index) => {
    const tiles = [...round.querySelectorAll<HTMLButtonElement>(".feedback-tile")];
    if (tiles.length !== 5) return;
    const guess = tiles.map((tile) => tile.textContent?.trim()).join("");
    const colors = tiles.map((tile) => ["gray", "yellow", "green"].find((color) => tile.classList.contains(color)));
    if (/^[A-Z]{5}$/.test(guess) && colors.every(Boolean))
      lines.push(`Round ${index + 1}: ${guess} — ${colors.join(" ")}`);
  });
  return lines;
}

for (const box of document.querySelectorAll<HTMLElement>(".tool-feedback")) {
  const root = box.closest<HTMLElement>(".tool-app");
  const searchForm = root?.querySelector<HTMLFormElement>(".search-form");
  if (!root || !searchForm) continue;
  const form = box.querySelector<HTMLFormElement>(".feedback-form")!;
  const preview = box.querySelector<HTMLElement>(".feedback-preview")!;
  const draftArea = box.querySelector<HTMLTextAreaElement>(".feedback-draft")!;
  const email = box.querySelector<HTMLAnchorElement>(".feedback-email")!;
  const status = box.querySelector<HTMLElement>(".feedback-status")!;
  const include = form.elements.namedItem("includeClues") as HTMLInputElement;
  const notes = form.elements.namedItem("feedbackDetails") as HTMLTextAreaElement;

  function invalidate(message: string) {
    if (preview.hidden) return;
    preview.hidden = true;
    draftArea.value = "";
    email.removeAttribute("href");
    status.textContent = message;
  }
  form.addEventListener("input", () => invalidate("Your feedback changed. Prepare a new draft to review it."));
  searchForm.addEventListener("input", () => invalidate("Your clues changed. Prepare a new draft to review the current state."));
  root.addEventListener("wordnifty:tool-state-change", () => invalidate("Your tool results or clues changed. Prepare a new draft to review the current state."));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    try {
      const reason = String(new FormData(form).get("feedbackReason") ?? "");
      const draft = feedbackDraft({
        tool: box.dataset.feedbackTool as ToolSlug,
        page: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? `https://wordnifty.com${location.pathname}`,
        reason,
        details: notes.value,
        resultStatus: root.querySelector(".result-title")?.textContent?.trim() ?? "",
        clues: include.checked ? currentClues(root, searchForm) : undefined,
      });
      const delivery = feedbackEmail(box.dataset.contact ?? "", draft);
      draftArea.value = `To: ${box.dataset.contact}\nSubject: ${draft.subject}\n\n${draft.body}`;
      email.href = delivery.href;
      email.textContent = delivery.copyRequired ? "Open email app to paste draft" : "Open email app";
      box.querySelector(".feedback-delivery")!.textContent = delivery.copyRequired
        ? "This draft is long. Copy it, open your email app, and paste it into the message before sending."
        : "Review this draft, then send it from your email app. Preparing it here does not send an email.";
      preview.hidden = false;
      status.textContent = delivery.copyRequired
        ? "Draft prepared. Copy it before opening your email app."
        : "Draft prepared. Your email app will let you review and send it.";
      draftArea.focus({ preventScroll: true });
      preview.scrollIntoView({ block: "nearest", behavior: "instant" });
    } catch (error) {
      invalidate("");
      status.textContent = error instanceof Error ? error.message : "Use the contact page to send feedback.";
    }
  });
  box.querySelector(".feedback-copy")!.addEventListener("click", async () => {
    if (preview.hidden || !draftArea.value) return;
    try {
      await navigator.clipboard.writeText(draftArea.value);
      status.textContent = "Feedback draft copied. Paste it into your email and send when ready.";
    } catch {
      draftArea.focus();
      draftArea.select();
      status.textContent = "Clipboard access is unavailable. The draft is selected so you can copy it manually.";
    }
  });
  box.querySelector<HTMLElement>(".feedback-fallback")!.hidden = true;
  box.querySelector<HTMLElement>(".feedback-interactive")!.hidden = false;
}
