import { feedbackGroups, type Round } from "../lib/five-letter-helper";
import type { GuessAnalysis, GuessSuggestion } from "../lib/next-guess";

function preview(guess: string, candidates: string[]) {
  const details = document.createElement("details");
  details.className = "feedback-preview";
  const title = document.createElement("summary");
  title.textContent = "Feedback preview";
  details.append(title);
  details.addEventListener("toggle", () => {
    if (!details.open || details.childElementCount > 1) return;
    const groups = feedbackGroups(candidates, guess);
    const caption = document.createElement("p");
    caption.textContent = `All ${candidates.length.toLocaleString("en")} candidates · ${groups.length} patterns. Examples show up to 3 words each.`;
    const rows = document.createElement("ul");
    rows.tabIndex = 0;
    rows.setAttribute("aria-label", `Possible feedback for ${guess.toUpperCase()}`);
    for (const group of groups) {
      const row = document.createElement("li");
      const pattern = document.createElement("span");
      pattern.className = "preview-pattern";
      pattern.setAttribute("role", "img");
      pattern.setAttribute("aria-label", group.colors.join(", "));
      for (const color of group.colors) {
        const tile = document.createElement("span");
        tile.className = color;
        tile.textContent = color === "green" ? "✓" : color === "yellow" ? "↔" : "×";
        tile.setAttribute("aria-hidden", "true");
        pattern.append(tile);
      }
      const count = document.createElement("strong");
      count.textContent = group.count.toLocaleString("en");
      const examples = document.createElement("small");
      examples.textContent = group.examples.join(" · ").toUpperCase();
      row.append(pattern, count, examples);
      rows.append(row);
    }
    details.append(caption, rows);
  });
  return details;
}

export function createGuessSuggestions(
  root: HTMLElement,
  compare: () => void,
  optionsChanged: () => void,
  useWord: (word: string) => void,
) {
  const box = root.querySelector<HTMLElement>(".guess-suggestions");
  if (!box) return undefined;
  const heading = box.querySelector<HTMLElement>(".suggestion-heading")!;
  const summary = box.querySelector<HTMLElement>(".suggestion-summary")!;
  const controls = box.querySelector<HTMLElement>(".suggestion-controls")!;
  const checkbox = box.querySelector<HTMLInputElement>(
    "input[name=exploration]",
  )!;
  const button = box.querySelector<HTMLButtonElement>(".compare-guesses")!;
  const list = box.querySelector<HTMLElement>(".suggestion-list")!;
  const help = box.querySelector<HTMLElement>(".suggestion-help")!;
  checkbox.addEventListener("change", optionsChanged);
  button.addEventListener("click", () => {
    compare();
    box.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  });
  function card(
    choice: Pick<GuessSuggestion, "word" | "kind"> & Partial<GuessSuggestion>,
    checked: number,
    candidates: string[],
  ) {
    const item = document.createElement("article");
    item.className = "suggestion-card";
    item.dataset.suggestionKind = choice.kind;
    item.setAttribute(
      "aria-label",
      `${choice.word.toUpperCase()} ${choice.kind} suggestion`,
    );
    const badge = document.createElement("span");
    badge.className = "suggestion-badge";
    badge.textContent =
      choice.kind === "candidate" ? "Candidate" : "Exploration";
    const name = document.createElement("h4");
    name.textContent = choice.word.toUpperCase();
    const scope = document.createElement("p");
    scope.className = "suggestion-scope";
    scope.textContent =
      choice.kind === "candidate"
        ? "Fits every entered clue."
        : "Not a candidate. Tests letters and may break earlier clues.";
    item.append(badge, name, scope);
    if (choice.feedbackGroups !== undefined) {
      const reason = document.createElement("p");
      reason.className = "suggestion-reason";
      reason.textContent = `${choice.feedbackGroups} different feedback groups for ${checked} words checked.`;
      const stats = document.createElement("dl");
      for (const [label, value] of [
        ["Average group", choice.averageGroupSize],
        ["Largest group", choice.largestGroup],
      ] as const) {
        const group = document.createElement("div");
        const title = document.createElement("dt");
        title.textContent = label;
        const number = document.createElement("dd");
        number.textContent = String(value);
        group.append(title, number);
        stats.append(group);
      }
      item.append(reason, stats, preview(choice.word, candidates));
    }
    const use = document.createElement("button");
    use.type = "button";
    use.className = "button secondary suggestion-use";
    use.textContent = `Use ${choice.word.toUpperCase()}`;
    use.addEventListener("click", () => useWord(choice.word));
    item.append(use);
    list.append(item);
  }
  return {
    allowExploration: () => checkbox.checked,
    hide() {
      box.hidden = true;
      list.replaceChildren();
    },
    reset() {
      checkbox.checked = false;
      box.hidden = true;
      list.replaceChildren();
    },
    loading() {
      box.hidden = false;
      controls.hidden = false;
      button.disabled = true;
      button.textContent = "Comparing…";
      list.replaceChildren();
      summary.textContent =
        "Comparing possible feedback. Editing a clue will cancel this comparison.";
    },
    render(words: string[], rounds: Round[], analysis?: GuessAnalysis) {
      box.hidden = !words.length;
      list.replaceChildren();
      button.disabled = false;
      button.textContent = "Compare next guesses";
      controls.hidden = words.length <= 1 || rounds.length >= 5;
      help.hidden = words.length <= 1 || rounds.length >= 5;
      if (!words.length) return;
      if (words.length === 1) {
        heading.textContent = "One word matches";
        const alreadyPlayed = rounds.some(
          (r) => r.guess.toLowerCase() === words[0],
        );
        summary.textContent = alreadyPlayed
          ? `Your feedback already identifies ${words[0].toUpperCase()} in this dictionary.`
          : `${words[0].toUpperCase()} is the only dictionary entry matching all your feedback.`;
        if (!alreadyPlayed && rounds.length < 6)
          card({ word: words[0], kind: "candidate" }, 1, words);
        return;
      }
      if (rounds.length >= 6) {
        heading.textContent = "Review your remaining words";
        summary.textContent =
          "Six rounds are entered. Review these matches, or remove a round to compare another guess.";
        return;
      }
      if (rounds.length === 5) {
        heading.textContent = "One guess left";
        summary.textContent = "These matches follow your selected sort order. Pick a possible answer for the last round.";
        for (const word of words.slice(0, 3)) card({ word, kind: "candidate" }, words.length, words);
        return;
      }
      heading.textContent = "Choose your next guess";
      if (!analysis) {
        summary.textContent =
          "Compare possible guesses by how well their feedback separates the matching words. Smaller groups narrow the possibilities more.";
        return;
      }
      summary.textContent = analysis.sampled
        ? `Compared ${analysis.guessesCompared} guesses using a ${analysis.checkedWords}-word sample of ${analysis.candidateCount.toLocaleString("en")} matches. The averages and group sizes use the sample. Open a preview for full counts.`
        : `Compared ${analysis.guessesCompared} guesses against all ${analysis.checkedWords} matching words. Figures describe words giving the same feedback.`;
      for (const choice of analysis.suggestions)
        card(choice, analysis.checkedWords, words);
    },
  };
}
