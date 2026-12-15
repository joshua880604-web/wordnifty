import type { Round } from "../lib/five-letter-helper";
import { hardModeIssues, helperLimits, inspectHelperClues } from "../lib/helper-clues";

export function createHelperReview(root: HTMLElement, input: HTMLInputElement, getRounds: () => Round[]) {
  const mode = root.querySelector<HTMLInputElement>("[name=hardMode]");
  if (!mode) return;
  const message = root.querySelector<HTMLElement>("#hard-mode-message")!;
  const exploration = root.querySelector<HTMLInputElement>("[name=exploration]")!;
  const hint = root.querySelector<HTMLElement>("#exploration-help")!;
  const review = root.querySelector<HTMLElement>(".clue-review")!;
  const trail = review.querySelector<HTMLElement>(".candidate-trail")!;
  const notes = review.querySelector<HTMLElement>(".copy-limits")!;
  const check = () => {
    const rounds = getRounds();
    const enabled = mode.checked;
    exploration.disabled = enabled;
    if (enabled) exploration.checked = false;
    hint.textContent = enabled ? "Hard mode keeps suggestions within the candidate list."
      : "Exploration words may break earlier clues. Leave this off to follow every clue.";
    message.hidden = !enabled;
    input.removeAttribute("aria-invalid");
    if (!enabled) return true;
    const guess = input.value.trim();
    const ready = /^[a-z]{5}$/i.test(guess);
    const conflict = inspectHelperClues(rounds);
    const issues = ready && !conflict ? hardModeIssues(guess, rounds) : [];
    if (issues.length || conflict) input.setAttribute("aria-invalid", "true");
    message.textContent = conflict ? "Review the conflicting colors below before adding a guess."
      : issues.length ? issues.join(" ")
      : ready && rounds.length ? "Fits the green and yellow clues. Your game decides which words it accepts."
      : "Keep greens fixed, move yellows and reuse at least the confirmed number of copies. Gray tiles only filter answers.";
    return !conflict && !issues.length;
  };
  input.addEventListener("input", check);
  mode.addEventListener("input", check);
  check();
  return {
    check,
    clear() {
      review.hidden = true;
      trail.replaceChildren();
      notes.replaceChildren();
    },
    render(counts: number[]) {
      const rounds = getRounds();
      review.hidden = false;
      trail.replaceChildren();
      notes.replaceChildren();
      counts.forEach((count, i) => {
        const step = document.createElement("li");
        const label = document.createElement("span");
        label.textContent = i ? `R${i} · ${rounds[i - 1].guess.toUpperCase()}` : "Start";
        const number = document.createElement("strong");
        number.textContent = count.toLocaleString("en");
        step.append(label, number);
        if (i && count === 0 && counts[i - 1] > 0) step.className = "first-empty-round";
        trail.append(step);
      });
      const empty = counts.indexOf(0);
      if (empty > 0) {
        notes.textContent = `Round ${empty} is the first with no dictionary matches. Recheck its colors and the earlier rows.`;
        return;
      }
      const { limits } = helperLimits(rounds);
      const repeats = [...limits].filter(([letter, rule]) => rule.min > 0 &&
        (rule.min > 1 || rounds.some(({ guess }) => guess.indexOf(letter) !== guess.lastIndexOf(letter))));
      for (const [letter, { min, max }] of repeats) {
        const line = document.createElement("p");
        line.textContent = min === 5 ? `All five tiles are ${letter.toUpperCase()}.` : min === max
          ? `${letter.toUpperCase()} appears exactly ${min === 1 ? "once" : min + " times"}. A gray copy rules out any extra.`
          : `Keep at least ${min} copies of ${letter.toUpperCase()}.`;
        notes.append(line);
      }
    },
  };
}
