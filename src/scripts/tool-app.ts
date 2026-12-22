import SearchWorker from "./search.worker?worker";
import type { ToolSlug } from "../data/tools";
import type { Round, Feedback } from "../lib/five-letter-helper";
import { letters, type Filters } from "../lib/filters";
import { searchExamples } from "../data/search-examples";
import { trackToolSearch, trackToolCopy } from "./analytics";
import { inspectFinderClues, thirdLetterEdit, type FinderField } from "../lib/finder-clues";
import { shortLength, type TwoWordOptions } from "../lib/two-word-anagrams";
import { createGuessSuggestions } from "./guess-suggestions";
import { rackUsage } from "../lib/rack-usage";
import { createToolProgress } from "./tool-progress";
import { PROGRESS_FIELDS, type ToolProgress } from "../lib/progress";
import { countVowels } from "../lib/vowels";
import { lookupRelated } from "./word-relations";
import { enableCollectionBrowser } from "./collection-browser";
import { createWordDetails } from "./word-details";
import { createFinderCompare } from "./finder-compare";
import { explainMatch, type FinderAlternatives } from "../lib/finder-insights";
import { createHelperReview } from "./helper-review";
import { inspectHelperClues } from "../lib/helper-clues";
import { rackRecovery, anagramRecovery } from "../lib/letter-recovery";

const app = document.querySelector<HTMLElement>(".tool-app");
if (app) {
  const root = app;
  const tool = root.dataset.tool as ToolSlug;
  const form = root.querySelector<HTMLFormElement>("form")!;
  const input = form.elements.namedItem("letters") as HTMLInputElement;
  const panel = root.querySelector<HTMLElement>(".result-panel")!;
  const heading = root.querySelector<HTMLElement>(".result-title")!;
  const status = root.querySelector<HTMLElement>(".result-status")!;
  const results = root.querySelector<HTMLElement>(".word-results")!;
  const comparison = createFinderCompare(root);
  const wordDetails = createWordDetails(root, (word) => copy(word.toUpperCase(), "single", 1), () => words,
    word => lookupRelated(worker ??= new SearchWorker(), word),
    tool === "word-finder" ? word => explainMatch(word, input.value, readFilters()) : undefined);
  const collection = document.querySelector<HTMLElement>(".collection-list");
  if (collection) enableCollectionBrowser(collection, wordDetails.browse);
  const copyAll = root.querySelector<HTMLButtonElement>(".copy-all")!;
  const more = root.querySelector<HTMLButtonElement>(".more-results")!;
  const sort = root.querySelector<HTMLSelectElement>("select[name=sort]")!;
  let worker: Worker | undefined;
  let request = 0;
  let words: string[] = [];
  let visible = 0;
  let rounds: Round[] = [];
  let timer: ReturnType<typeof setTimeout>;
  let lastSearchSignature = "";
  let finderView: ReturnType<typeof inspectFinderClues> | undefined;
  let progress: ReturnType<typeof createToolProgress> | undefined;
  let resultRack = "";
  let resultVowelCounts = false;
  const frequencyNote = root.querySelector<HTMLElement>(".frequency-note")!;
  const recovery = root.querySelector<HTMLElement>(".finder-recovery:not(.letter-recovery)");
  const letterRecovery = root.querySelector<HTMLElement>(".letter-recovery");
  const pairNote = root.querySelector<HTMLElement>(".anagram-result-note");
  const helperReview = createHelperReview(root, input, () => rounds);
  root.querySelector("[name=hardMode]")?.addEventListener("change", () => search());
  const suggestions = createGuessSuggestions(
    root,
    () => search(true),
    () => {
      detachLinkedInput();
      search();
    },
    (word) => {
      detachLinkedInput();
      input.value = word.toUpperCase();
      helperReview?.check();
      root.dispatchEvent(new Event("wordnifty:tool-state-change"));
      input.focus();
      progress?.record();
      status.textContent = `${word.toUpperCase()} filled in. Play it in your puzzle, then add the guess and set its actual feedback.`;
    },
  );

  function detachLinkedInput() {
    const url = new URL(location.href);
    const fragment = new URLSearchParams(url.hash.slice(1));
    if (
      !fragment.has("letters") &&
      !fragment.has("example") &&
      !url.searchParams.has("letters")
    )
      return;
    fragment.delete("letters");
    fragment.delete("example");
    url.hash = fragment.toString();
    url.searchParams.delete("letters");
    history.replaceState(null, "", url);
  }
  form.addEventListener("input", detachLinkedInput);

  function readAnagramSettings(): { mode: "single" | "two"; options: TwoWordOptions } | undefined {
    if (tool !== "anagram-solver") return undefined;
    const data = new FormData(form);
    const mode = data.get("anagramMode") === "two" ? "two" : "single";
    const options: TwoWordOptions = {};
    if (mode === "two") {
      for (const key of ["minWordLength", "maxWordLength"] as const)
        if (data.get(key)) options[key] = Number(data.get(key));
      options.requiredWord = String(data.get("requiredWord") ?? "");
      options.excludedWords = String(data.get("excludedWords") ?? "");
    }
    return { mode, options };
  }
  function updateAnagramMode() {
    if (tool !== "anagram-solver") return;
    const two =
      (form.elements.namedItem("anagramMode") as RadioNodeList).value === "two";
    const options =
      root.querySelector<HTMLFieldSetElement>(".anagram-options")!;
    options.hidden = options.disabled = !two;
    sort.querySelector('option[value="length"]')!.textContent = two ? "Balanced lengths" : "Length";
    root.querySelector(".input-help-text")!.textContent = two
      ? "Up to 20 letters. Both words together use every letter; spaces are ignored."
      : "Up to 20 letters. Every single-word result uses all your letters; spaces are ignored.";
  }

  function readFilters(): Filters {
    const data = new FormData(form);
    const filters: Filters = { sort: sort.value as Filters["sort"] };
    for (const field of [
      "starts",
      "ends",
      "contains",
      "excludes",
      "sequence",
    ] as const)
      filters[field] = String(data.get(field) ?? "");
    for (const field of ["min", "max"] as const)
      if (data.get(field)) filters[field] = Number(data.get(field));
    if (data.get("length"))
      filters.min = filters.max = Number(data.get("length"));
    if (tool === "word-finder") {
      filters.unique = data.has("unique");
      filters.excludeY = data.has("excludeY");
      if (data.get("vowels")) {
        filters.vowels = Number(data.get("vowels"));
        filters.vowelMode = data.get("vowelMode") === "distinct" ? "distinct" : "occurrences";
      }
    }
    if (tool === "word-unscrambler") filters.useAll = data.has("useAll");
    return filters;
  }

  function adjustFinder(field: FinderField, value = "", focusTarget?: HTMLElement) {
    const control = form.elements.namedItem(field);
    if (!(control instanceof HTMLInputElement) || control.readOnly) return;
    detachLinkedInput();
    clearTimeout(timer);
    if (control.type === "checkbox") control.checked = false;
    else control.value = value;
    search();
    (focusTarget ?? control).focus();
  }

  const refine = root.querySelector<HTMLElement>(".collection-refine");
  function updateRefinements(matches: string[]) {
    if (!refine) return;
    const group = refine.querySelector<HTMLElement>(".finder-presets")!;
    group.replaceChildren();
    refine.hidden = matches.length === 0;
    if (!matches.length) return;
    const viewResults = refine.querySelector("a")!;
    viewResults.textContent =
      `View ${matches.length.toLocaleString("en")} ${matches.length === 1 ? "result" : "results"} ↓`;
    // Count the entire current result set, including words below "Show more".
    // A position with multiple values cannot already be fixed by any clue.
    for (const [index, preferred, field] of [
      [0, "a", "starts"],
      [4, "e", "ends"],
      [2, "a", "letters"],
      [1, "", "letters"],
      [3, "", "letters"],
    ] as const) {
      // Offer an inner gap when the beginning, middle and ending are fixed.
      if ((index === 1 || index === 3) && group.childElementCount) break;
      const counts = new Map<string, number>();
      for (const word of matches) {
        const letter = word[index];
        counts.set(letter, (counts.get(letter) ?? 0) + 1);
      }
      if (counts.size < 2) continue;
      const letter = counts.has(preferred)
        ? preferred
        : [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b))[0];
      const upper = letter.toUpperCase();
      const label = field === "starts" ? `Starts with ${upper}`
        : field === "ends" ? `Ends in ${upper}`
        : index === 2 ? `${upper} in the middle` : `${upper} in position ${index + 1}`;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `${label} · ${counts.get(letter)!.toLocaleString("en")}`;
      button.addEventListener("click", () => {
        const pattern = finderView?.pattern || "?????";
        const next = field === "letters" ? pattern.slice(0, index) + letter + pattern.slice(index + 1) : letter;
        adjustFinder(field, next.toUpperCase(), viewResults);
      });
      group.append(button);
    }
    refine.querySelector("span")!.textContent = group.childElementCount
      ? "Keep current clues" : "Current matches";
  }

  const middlePosition = root.querySelector<HTMLButtonElement>(".middle-position");
  function applyThirdLetterEdit(edit: NonNullable<ReturnType<typeof thirdLetterEdit>>) {
    detachLinkedInput();
    clearTimeout(timer);
    input.value = edit.pattern.toUpperCase();
    (form.elements.namedItem("contains") as HTMLInputElement).value = edit.contains.toUpperCase();
    if (edit.ends) (form.elements.namedItem("ends") as HTMLInputElement).value = edit.ends.toUpperCase();
    search();
    if (!middlePosition) heading.focus({ preventScroll: true });
  }

  const switchOrder = root.querySelector<HTMLButtonElement>(".switch-order");
  function changeOrder() {
    const any = form.elements.namedItem("contains") as HTMLInputElement;
    const together = form.elements.namedItem("sequence") as HTMLInputElement;
    if (!!any.value.trim() === !!together.value.trim()) return;
    detachLinkedInput();
    clearTimeout(timer);
    [any.value, together.value] = [together.value, any.value];
    search();
    heading.focus();
  }
  switchOrder?.addEventListener("click", changeOrder);
  function updateFinderClues(filters: Filters) {
    if (tool !== "word-finder") return;
    // Retire the previous counts during both the debounce and the worker request.
    if (refine) {
      refine.querySelectorAll("button").forEach(button => { button.disabled = true; });
      refine.querySelector("a")!.textContent = "Updating results…";
    }
    const clues = root.querySelector<HTMLElement>(".finder-clues")!;
    const list = clues.querySelector(".condition-list")!;
    const preview = root.querySelector<HTMLElement>(".finder-pattern")!;
    const positions = preview.querySelector(".pattern-positions")!;
    list.replaceChildren();
    positions.replaceChildren();
    finderView = undefined;
    if (recovery) recovery.hidden = true;
    try {
      finderView = inspectFinderClues(input.value, filters);
    } catch {
      // The worker displays the validation error. Never leave a preview of
      // an earlier valid pattern beside the new, invalid input.
    }
    if (middlePosition) {
      const edit = finderView && thirdLetterEdit(finderView.pattern, filters, "i");
      middlePosition.hidden = !edit;
      if (edit) {
        middlePosition.textContent = edit.label;
        middlePosition.onclick = () => applyThirdLetterEdit(edit);
      }
    }
    if (switchOrder) {
      const any = filters.contains?.trim() || "";
      const together = filters.sequence?.trim() || "";
      const fragment = (any || together).replace(/\s/g, "").toUpperCase();
      switchOrder.hidden = !finderView || fragment.length < 2 || (!!any === !!together);
      switchOrder.textContent = any ? `Require ${fragment} together` : `Match ${fragment} in any order`;
    }
    clues.hidden = !finderView?.conditions.length;
    preview.hidden = !finderView?.pattern;
    if (!finderView) return;
    for (const condition of finderView.conditions) {
      const control = form.elements.namedItem(condition.field);
      const locked = control instanceof HTMLInputElement && control.readOnly;
      const chip = document.createElement(locked ? "span" : "button");
      chip.className = "condition-chip";
      chip.textContent = condition.label + (locked ? " · fixed" : " ×");
      if (chip instanceof HTMLButtonElement) {
        chip.type = "button";
        chip.setAttribute("aria-label", `Remove ${condition.label}`);
        chip.addEventListener("click", () => adjustFinder(condition.field));
      }
      list.append(chip);
    }
    const unknown = [...finderView.pattern].filter(
      (letter) => letter === "?",
    ).length;
    preview.querySelector(".pattern-caption")!.textContent =
      `${finderView.pattern.length} positions · ${unknown} unknown ${unknown === 1 ? "letter" : "letters"}`;
    [...finderView.pattern].forEach((letter, i) => {
      const slot = document.createElement("li");
      slot.className = `pattern-slot${letter === "?" ? " unknown" : ""}`;
      const number = document.createElement("span");
      number.textContent = String(i + 1);
      const value = document.createElement("strong");
      value.textContent = letter.toUpperCase();
      slot.setAttribute(
        "aria-label",
        `Position ${i + 1}: ${letter === "?" ? "unknown" : letter.toUpperCase()}`,
      );
      slot.append(number, value);
      positions.append(slot);
    });
  }

  function showFinderRecovery(alternatives?: FinderAlternatives) {
    if (tool !== "word-finder" || !recovery) return;
    recovery.hidden = false;
    recovery.querySelector(".finder-diagnosis")!.textContent = finderView
      ?.conflicts.length
      ? finderView.conflicts
          .slice(0, 3)
          .map((c) => c.message)
          .join(" ")
      : finderView
        ? "No word in this dictionary matches all these clues. Remove one condition to try a broader search; the other clues will stay in place."
        : "Check the pattern and filters above. Use English letters, with ? or * for each unknown position.";
    const actions = recovery.querySelector(".recovery-actions")!;
    actions.replaceChildren();
    function action(label: string, run: () => void, count?: number) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "recovery-button";
      button.textContent = label;
      if (count !== undefined) {
        const badge = document.createElement("span");
        badge.className = "recovery-count";
        badge.id = "finder-count-" + actions.childElementCount;
        badge.textContent = count.toLocaleString("en") + (count === 1 ? " word" : " words");
        button.setAttribute("aria-label", label);
        button.setAttribute("aria-describedby", badge.id);
        button.append(badge);
      }
      button.addEventListener("click", run);
      actions.append(button);
    }
    if (root.dataset.fixedLength === "5" && finderView && !finderView.conflicts.length) {
      const edit = thirdLetterEdit(finderView.pattern, readFilters(), "a");
      if (edit) action(edit.label, () => applyThirdLetterEdit(edit));
    }
    if (alternatives && finderView) {
      if (alternatives.anyOrder) action("Allow any order", changeOrder, alternatives.anyOrder);
      const pattern = finderView.pattern.toUpperCase();
      for (const {index, count} of alternatives.positions.slice(0, 3)) {
        const next = pattern.slice(0,index) + "?" + pattern.slice(index + 1);
        action(`Replace ${pattern[index]} at position ${index + 1} with ?`, () => adjustFinder("letters", next), count);
      }
    }
    action("Edit pattern", () => {
      input.focus();
      input.select();
    });
    if (
      finderView?.lengthMismatch &&
      !root.dataset.fixedLength &&
      finderView.pattern.length >= 2 &&
      finderView.pattern.length <= 45
    )
      action(`Use ${finderView.pattern.length}-letter words`, () =>
        adjustFinder("length", String(finderView!.pattern.length)),
      );
    const labels: Record<FinderField, string> = {
      letters: "Remove pattern",
      length: "Use any word length",
      starts: "Remove starting letters",
      ends: "Remove ending letters",
      contains: "Remove required letters",
      sequence: "Remove sequence",
      excludes: "Remove excluded letters",
      unique: "Allow repeated letters",
      vowels: "Use any vowel count",
      excludeY: "Allow Y",
    };
    const fields = [
      ...new Set(
        finderView?.conflicts.length
          ? finderView.conflicts.flatMap((c) => c.fields)
          : (finderView?.conditions.map((c) => c.field).reverse() ?? []),
      ),
    ].filter((field) => {
      const control = form.elements.namedItem(field);
      return (
        control instanceof HTMLInputElement &&
        !control.readOnly &&
        (control.type === "checkbox" ? control.checked : control.value.trim())
      );
    });
    const count = (field: FinderField) => field === "length" ? undefined : alternatives?.counts[field];
    const useful = fields.filter(field => count(field)).sort((a,b) => count(a)! - count(b)!);
    const options = useful.length ? useful : fields.filter(field => !alternatives || count(field) === undefined);
    for (const field of options.slice(0, 3))
      action(labels[field], () => adjustFinder(field), count(field));
  }

  function showLetterRecovery(validationError = false, rackCounts: Record<string, number> = {}, pairProblem?: string) {
    if (!letterRecovery) return;
    const settings = readAnagramSettings();
    const view = tool === "word-unscrambler" ? rackRecovery(input.value, readFilters())
      : anagramRecovery(input.value, settings!.mode, settings!.options);
    // A dictionary download failure is not a missing match or a bad condition.
    if (validationError && !view.invalidInput) return;
    letterRecovery.hidden = false;
    letterRecovery.querySelector(".letter-diagnosis")!.textContent = pairProblem ?? view.message;
    const actions = letterRecovery.querySelector(".letter-recovery-actions")!;
    actions.replaceChildren();
    for (const action of view.actions) {
      const control = form.elements.namedItem(action.field);
      if (!(control instanceof HTMLInputElement)) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "recovery-button";
      button.textContent = action.label;
      const count = rackCounts[action.field];
      if (count !== undefined) {
        const badge = document.createElement("span");
        badge.id = `count-without-${action.field}`;
        badge.className = "recovery-count";
        badge.textContent = `${count.toLocaleString("en")} ${count === 1 ? "word" : "words"}`;
        button.setAttribute("aria-label", action.label);
        button.setAttribute("aria-describedby", badge.id);
        button.append(badge);
      }
      button.addEventListener("click", () => {
        if (action.value !== undefined) {
          detachLinkedInput();
          if (control.type === "checkbox") control.checked = action.value !== false;
          else control.value = String(action.value);
          search();
        }
        const group = control.closest("details");
        if (group) group.open = true;
        control.focus();
        if (control.type === "text") control.select();
      });
      actions.append(button);
    }
    if (view.handoff) {
      const link = document.createElement("a");
      link.className = "recovery-button";
      link.href = view.handoff.href;
      link.textContent = view.handoff.label;
      actions.append(link);
    }
  }

  function renderWords() {
    const end = Math.min(visible + 120, words.length);
    const fragment = document.createDocumentFragment();
    for (; visible < end; visible++) {
      const word = words[visible];
      const button = document.createElement("button");
      button.type = "button";
      button.className = "word-chip";
      button.textContent = word.toUpperCase();
      button.setAttribute("aria-label", `Copy ${word.toUpperCase()}`);
      const copyWord = () => copy(word.toUpperCase(), "single", 1);
      if (comparison) comparison.bind(button, word, copyWord);
      else button.addEventListener("click", copyWord);
      const actions = document.createElement("div");
      actions.className = "word-result-actions";
      actions.append(button, wordDetails.button(word));
      if (tool === "word-unscrambler") {
        const usage = rackUsage(resultRack, word);
        button.replaceChildren();
        for (const tile of usage.tiles) {
          const letter = document.createElement("span");
          letter.textContent = tile.letter.toUpperCase();
          if (tile.blank) letter.className = "blank-letter";
          button.append(letter);
        }
        const wrap = document.createElement("div");
        wrap.className = "rack-result";
        const info = document.createElement("small");
        info.className = "rack-info";
        info.id = `rack-result-${visible}`;
        const blanks = usage.tiles
          .filter((tile) => tile.blank)
          .map((tile) => tile.letter.toUpperCase())
          .join(", ");
        info.textContent = `Blank: ${blanks || "none"} · Left: ${usage.unused.toUpperCase() || "none"}`;
        button.setAttribute("aria-describedby", info.id);
        wrap.append(actions, info);
        fragment.append(wrap);
      } else if (listedPairs.has(word)) {
        const wrap = document.createElement("div");
        wrap.className = "listed-pair";
        const badge = document.createElement("small");
        badge.textContent = "Dictionary phrase";
        badge.id = `phrase-${visible}`;
        button.setAttribute("aria-describedby", badge.id);
        wrap.append(actions, badge);
        fragment.append(wrap);
      } else if (resultVowelCounts) {
        const wrap = document.createElement("div");
        wrap.className = "vowel-result";
        const counts = document.createElement("small");
        counts.className = "vowel-counts";
        counts.id = `vowel-result-${visible}`;
        counts.textContent = `${countVowels(word)} occurrences · ${countVowels(word, "distinct")} kinds`;
        button.setAttribute("aria-describedby", counts.id);
        wrap.append(actions, counts);
        fragment.append(wrap);
      } else fragment.append(actions);
    }
    results.append(fragment);
    more.hidden = visible >= words.length;
    more.textContent = `Show more ${readAnagramSettings()?.mode === "two" ? "pairs" : "words"} (${(words.length - visible).toLocaleString("en")} remaining)`;
  }
  async function copy(text: string, type: "single" | "all", count: number) {
    try {
      await navigator.clipboard.writeText(text);
      trackToolCopy(tool, type, count);
      status.textContent = text.includes("\n")
        ? readAnagramSettings()?.mode === "two"
          ? "The returned pairs have been copied."
          : "All matching words copied."
        : `${text} copied.`;
      return true;
    } catch {
      status.textContent =
        "Clipboard access is unavailable. Select and copy the words below.";
      return false;
    }
  }
  const pairViews = root.querySelector<HTMLElement>(".pair-views");
  let listedPairs = new Set<string>();
  let pairView = "all";
  function resetPairViews() {
    if (!pairViews) return;
    pairViews.hidden = true;
    pairViews.replaceChildren();
    listedPairs.clear();
  }
  function showPairViews(all: string[], truncated: boolean) {
    if (!pairViews || !all.length) return;
    const group = pairViews;
    const sizes = new Map<number, number>();
    for (const pair of all) {
      const n = shortLength(pair);
      sizes.set(n, (sizes.get(n) ?? 0) + 1);
    }
    const views = new Map([["all", `All pairs (${all.length.toLocaleString("en")})`]]);
    if (listedPairs.size) views.set("listed", `Dictionary phrases (${listedPairs.size})`);
    const total = all[0].length - 1;
    if (sizes.size > 1) {
      for (const n of [...sizes.keys()].sort((a, b) => b - a))
        views.set(String(n), `${n} + ${total - n} (${sizes.get(n)})`);
    }
    if (views.size < 2) { pairView = "all"; return; }
    group.hidden = false;
    function select(view: string) {
      pairView = view;
      words = view === "all" ? all : all.filter((pair) => view === "listed"
        ? listedPairs.has(pair) : shortLength(pair) === Number(view));
      for (const button of group.querySelectorAll("button"))
        button.setAttribute("aria-pressed", String(button.dataset.view === view));
      visible = 0;
      results.replaceChildren();
      const count = words.length.toLocaleString("en");
      const noun = words.length === 1 ? "pair" : "pairs";
      heading.textContent = `${count} ${noun} ${truncated || view !== "all" ? "shown" : "found"}`;
      copyAll.textContent = truncated || view !== "all" ? `Copy ${count} ${noun}` : "Copy all";
      status.textContent = view === "all"
        ? "Click a pair to copy it, or ⓘ for each word’s details."
        : `Showing ${count} of ${all.length.toLocaleString("en")} returned pairs. Copy includes only this selection.`;
    }
    for (const [view, label] of views) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "recovery-button";
      button.dataset.view = view;
      button.textContent = label;
      button.addEventListener("click", () => {
        select(view);
        renderWords();
        root.dispatchEvent(new Event("wordnifty:tool-state-change"));
      });
      group.append(button);
    }
    select(views.has(pairView) ? pairView : "all");
  }

  const rackLengths = root.querySelector<HTMLElement>(".rack-lengths");
  let selectedLength = 0;
  function showRackLengths(all: string[]) {
    if (!rackLengths) return;
    const counts = new Map<number, number>();
    for (const word of all) counts.set(word.length, (counts.get(word.length) ?? 0) + 1);
    if (counts.size < 2) return;
    const tiles = resultRack.replace(/\s/g, "").length;
    const group = rackLengths;
    group.hidden = false;
    function selectLength(length: number) {
      selectedLength = length;
      words = length ? all.filter((word) => word.length === length) : all;
      for (const button of group.querySelectorAll("button"))
        button.setAttribute("aria-pressed", String(Number(button.dataset.length) === length));
      visible = 0;
      results.replaceChildren();
      heading.textContent = wordCount(words.length);
      status.textContent = length
        ? `Showing ${words.length.toLocaleString("en")} of ${all.length.toLocaleString("en")} matches. Copy all includes only ${length}-letter words.`
        : "Showing all matching lengths. Click a word to copy it, or ⓘ for details.";
    }
    for (const length of [0, ...[...counts.keys()].sort((a, b) => b - a)]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "recovery-button";
      button.dataset.length = String(length);
      button.setAttribute("aria-pressed", String(length === 0));
      const label = length ? `${length} letters${length === tiles ? " · All tiles" : ""}` : "All lengths";
      button.textContent = `${label} (${(counts.get(length) ?? all.length).toLocaleString("en")})`;
      button.addEventListener("click", () => {
        selectLength(length);
        renderWords();
        root.dispatchEvent(new Event("wordnifty:tool-state-change"));
      });
      group.append(button);
    }
    if (counts.has(selectedLength)) selectLength(selectedLength);
  }

  function wordCount(count: number) {
    return `${count.toLocaleString("en")} ${count === 1 ? "word found" : "words found"}`;
  }

  function clearResults(message: string) {
    comparison?.reset();
    root.dispatchEvent(new Event("wordnifty:tool-state-change"));
    suggestions?.hide();
    helperReview?.clear();
    if (recovery) recovery.hidden = true;
    if (letterRecovery) letterRecovery.hidden = true;
    if (pairNote) pairNote.hidden = true;
    resetPairViews();
    lastSearchSignature = "";
    rackLengths?.replaceChildren();
    if (rackLengths) rackLengths.hidden = true;
    request++;
    words = [];
    updateRefinements(words);
    visible = 0;
    results.replaceChildren();
    more.hidden = true;
    copyAll.disabled = true;
    copyAll.textContent = "Copy all";
    panel.setAttribute("aria-busy", "false");
    heading.textContent = "Your words will appear here";
    status.textContent = message;
  }
  function search(compareNext = false, trackCompleted = true) {
    root.dispatchEvent(new Event("wordnifty:tool-state-change"));
    if (letterRecovery) letterRecovery.hidden = true;
    progress?.record();
    const filters = readFilters();
    const anagramSettings = readAnagramSettings();
    updateFinderClues(filters);
    // Used only on this page to avoid counting a sort as a new search.
    // The signature is never passed to the analytics integration.
    const signature = JSON.stringify({
      input: tool === "five-letter-word-helper" ? "" : input.value,
      filters: { ...filters, sort: undefined },
      rounds,
      anagramSettings,
    });
    if (signature !== lastSearchSignature) {
      pairView = "all";
      comparison?.reset();
    }
    if (rackLengths) {
      rackLengths.hidden = true;
      rackLengths.replaceChildren();
      if (signature !== lastSearchSignature) selectedLength = 0;
    }
    const hasClues =
      input.value.trim() ||
      Object.entries(filters).some(([key, value]) => key !== "sort" && key !== "vowelMode" && (key === "vowels" ? value !== undefined : value));
    if (tool === "five-letter-word-helper" ? !rounds.length : !hasClues) {
      clearResults(
        tool === "five-letter-word-helper"
          ? "Add your first guess to get started."
          : "Enter letters or a search condition to get started.",
      );
      return;
    }
    if (
      tool !== "word-finder" &&
      tool !== "five-letter-word-helper" &&
      !input.value.trim()
    ) {
      clearResults("Enter your letters to find words.");
      return;
    }
    worker ??= new SearchWorker();
    worker.onmessage = (event) => {
      if (event.data.id !== request) return;
      panel.setAttribute("aria-busy", "false");
      if (event.data.error) {
        clearResults(event.data.error);
        heading.textContent = "Check your search";
        if (
          tool === "word-finder" &&
          (!finderView || finderView.conflicts.length)
        )
          showFinderRecovery();
        showLetterRecovery(true);
        return;
      }
      words = event.data.words;
      updateRefinements(words);
      resultRack = input.value;
      resultVowelCounts = tool === "word-finder" && filters.vowels !== undefined;
      if (signature !== lastSearchSignature) {
        lastSearchSignature = signature;
        if (trackCompleted) trackToolSearch(tool, words.length);
      }
      results.replaceChildren();
      visible = 0;
      heading.textContent = tool === "five-letter-word-helper"
        ? `${words.length.toLocaleString("en")} ${words.length === 1 ? "candidate" : "candidates"}`
        : wordCount(words.length);
      status.textContent = words.length
        ? "Click a word to copy it, or ⓘ for meanings and letter positions. All results match your current clues."
        : "No matches. Check your letters or try relaxing a filter.";
      if (tool === "five-letter-word-helper")
        status.textContent = words.length
          ? "Candidate words fit every entered clue. Click a word to copy it, or ⓘ for word details."
          : "These colors match no dictionary entry. Recheck each round, especially repeated letters.";
      if (anagramSettings?.mode === "two") {
        heading.textContent = `${words.length.toLocaleString("en")} ${event.data.truncated ? "pairs shown" : words.length === 1 ? "pair found" : "pairs found"}`;
        status.textContent = words.length
          ? "Click a pair to copy it, or ⓘ for each word’s details. Every letter is used across both words."
          : event.data.pairProblem ? "No pairs match this required word and the current clues."
            : "No pairs match. Check the required and excluded words, or allow shorter words.";
        listedPairs = new Set(event.data.listedPairs);
        pairNote!.hidden = !words.length;
        pairNote!.textContent = event.data.truncated
          ? "More matches exist. Filters apply to the first 1,000 pairs in this order. Narrow your search to see other pairs. "
          : "";
        if (event.data.phrasesUnavailable) {
          pairNote!.append("Phrase data could not load. Pairs use alphabetical word order. Search again to retry.");
        } else {
          const link = document.createElement("a");
          link.href = "/dictionary/#phrases";
          link.textContent = "Open English Wordnet 2025";
          pairNote!.append("Dictionary phrases follow ", link, ". Other pairs may also be meaningful.");
        }
      } else if (pairNote) pairNote.hidden = true;
      copyAll.textContent = event.data.truncated
        ? `Copy ${words.length.toLocaleString("en")} pairs`
        : "Copy all";
      copyAll.disabled = !words.length;
      frequencyNote.hidden = sort.value !== "common" || !words.length;
      frequencyNote.textContent = event.data.frequencyUnavailable
        ? anagramSettings?.mode === "two"
          ? "Frequency data could not load. Ties use A–Z order. Search again to retry."
          : "Common-first data could not load. Matches are shown A–Z. Search again to retry."
        : anagramSettings?.mode === "two"
          ? event.data.phrasesUnavailable
            ? "Common first uses individual word frequencies."
            : "Dictionary phrases come first, then other pairs. Word frequency ranks each group."
          : "Common first uses general English word frequencies. All matches remain; unranked words follow.";
      const frequencyLink = document.createElement("a");
      frequencyLink.href = "/dictionary/#frequency";
      frequencyLink.textContent = " About this order";
      frequencyNote.append(frequencyLink);
      if (anagramSettings?.mode === "two") showPairViews(words, event.data.truncated);
      if (comparison && words.length === 1)
        status.textContent = "Click a word to copy it, or ⓘ to see why it matches and look up meanings.";
      showRackLengths(words);
      comparison?.show(words.length);
      renderWords();
      root.dispatchEvent(new Event("wordnifty:tool-state-change"));
      helperReview?.render(event.data.roundCounts);
      suggestions?.render(words, rounds, event.data.guessAnalysis);
      if (!words.length) showFinderRecovery(event.data.alternatives);
      if (!words.length) showLetterRecovery(false, event.data.rackCounts, event.data.pairProblem);
    };
    worker.onerror = () => {
      clearResults(
        "The search could not start. Reload the page and try again.",
      );
      worker?.terminate();
      worker = undefined;
    };
    request++;
    if (compareNext) suggestions?.loading();
    else suggestions?.hide();
    if (pairNote) pairNote.hidden = true;
    resetPairViews();
    results.replaceChildren();
    more.hidden = true;
    copyAll.disabled = true;
    panel.setAttribute("aria-busy", "true");
    heading.textContent = compareNext
      ? "Comparing next guesses…"
      : "Finding your words…";
    status.textContent = compareNext
      ? "Comparing possible feedback for the matching words."
      : "Loading the required word list on your device. The first search may take a moment.";
    worker.postMessage({
      id: request,
      tool,
      input: tool === "five-letter-word-helper" ? "" : input.value,
      filters,
      rounds,
      anagramMode: anagramSettings?.mode,
      anagramOptions: anagramSettings?.options,
      suggestNextGuess: compareNext,
      allowExploration: suggestions?.allowExploration(),
    });
  }
  function renderRounds() {
    helperReview?.check();
    helperReview?.clear();
    const container = root.querySelector(".rounds")!;
    container.replaceChildren();
    rounds.forEach((round, row) => {
      const line = document.createElement("div");
      line.className = "guess-round";
      const label = document.createElement("span");
      label.textContent = `Round ${row + 1}`;
      line.append(label);
      [...round.guess].forEach((letter, position) => {
        const button = document.createElement("button");
        const color = round.feedback[position];
        button.type = "button";
        button.className = `feedback-tile ${color}`;
        button.textContent = letter.toUpperCase();
        button.setAttribute(
          "aria-label",
          `Round ${row + 1}, position ${position + 1}, ${letter.toUpperCase()}, ${color}. Change color`,
        );
        button.addEventListener("click", () => {
          detachLinkedInput();
          const colors: Feedback[] = ["gray", "yellow", "green"];
          round.feedback[position] = colors[(colors.indexOf(color) + 1) % 3];
          renderRounds();
          const next =
            container.querySelectorAll<HTMLButtonElement>(".feedback-tile")[
              row * 5 + position
            ];
          next.focus();
          search();
        });
        line.append(button);
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "text-button remove-round";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove round ${row + 1}`);
      remove.addEventListener("click", () => {
        detachLinkedInput();
        rounds.splice(row, 1);
        renderRounds();
        search();
        input.focus();
      });
      line.append(remove);
      container.append(line);
    });
    const conflict = inspectHelperClues(rounds);
    const notice = root.querySelector<HTMLElement>(".helper-conflict")!;
    notice.hidden = !conflict;
    root.querySelector("#helper-conflict-message")!.textContent = conflict?.message ?? "";
    const actions = notice.querySelector(".helper-review-actions")!;
    actions.replaceChildren();
    if (conflict) {
      const buttons = container.querySelectorAll<HTMLButtonElement>(".feedback-tile");
      for (const tile of conflict.tiles) {
        const button = buttons[tile.round * 5 + tile.position];
        button.classList.add("conflicting-clue");
        button.setAttribute("aria-describedby", "helper-conflict-message");
      }
      for (const row of [...new Set(conflict.tiles.map((tile) => tile.round))].sort((a, b) => a - b)) {
        const review = document.createElement("button");
        review.type = "button";
        review.className = "button secondary";
        review.textContent = `Review round ${row + 1}`;
        review.addEventListener("click", () => {
          const tile = conflict.tiles.find((tile) => tile.round === row)!;
          const button = buttons[tile.round * 5 + tile.position];
          button.focus({ preventScroll: true });
          button.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
        });
        actions.append(review);
      }
    }
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    detachLinkedInput();
    clearTimeout(timer);
    if (tool === "five-letter-word-helper") {
      if (!/^[a-z]{5}$/i.test(input.value.trim())) {
        status.textContent =
          "Enter exactly five English letters to add a round.";
        input.focus();
        return;
      }
      if (rounds.length >= 6) {
        status.textContent =
          "You can use up to six rounds. Remove a round to add another.";
        return;
      }
      if (helperReview && !helperReview.check()) {
        input.focus();
        return;
      }
      rounds.push({
        guess: input.value.trim().toLowerCase(),
        feedback: Array(5).fill("gray"),
      });
      input.value = "";
      renderRounds();
    }
    search();
    if (tool === "word-finder" || tool === "anagram-solver" ||
        (tool === "word-unscrambler" && matchMedia("(max-width: 760px)").matches)) {
      heading.focus({ preventScroll: true });
      panel.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  });
  // Keep all named fields out of native submissions until preventDefault is bound.
  form.querySelector<HTMLFieldSetElement>(".local-inputs")!.disabled = false;
  if (tool === "word-finder")
    form.addEventListener("input", () => {
      clearTimeout(timer);
      comparison?.reset();
      updateFinderClues(readFilters());
      request++;
      results.replaceChildren();
      more.hidden = true;
      copyAll.disabled = true;
      panel.setAttribute("aria-busy", "true");
      heading.textContent = "Updating your search…";
      status.textContent = "Finding words that match your current conditions.";
      timer = setTimeout(search, 200);
    });
  if (tool === "anagram-solver")
    form.addEventListener("input", () => {
      updateAnagramMode();
      clearResults(
        "Clues changed. Select Find anagrams to update the results.",
      );
    });
  if (tool === "word-unscrambler") {
    const addBlank = root.querySelector<HTMLButtonElement>(".add-blank")!;
    const summary = root.querySelector<HTMLElement>(".rack-summary")!;
    const updateRack = () => {
      let rack: string;
      try {
        rack = letters(input.value, true);
      } catch {
        summary.textContent = "Use A–Z, ? or * only.";
        addBlank.disabled = true;
        return;
      }
      const blanks = rack.match(/[?*]/g)?.length ?? 0;
      addBlank.disabled = blanks >= 2 || rack.length >= 20 || input.value.length >= input.maxLength;
      const copies = new Map<string, number>();
      for (const letter of rack.replace(/[?*]/g, "").toUpperCase())
        copies.set(letter, (copies.get(letter) ?? 0) + 1);
      const repeated = [...copies].filter(([, n]) => n > 1).map(([letter, n]) => `${letter} × ${n}`);
      summary.textContent = rack.length > 20 ? "Use up to 20 tiles."
        : blanks > 2 ? "Use up to two blanks."
        : [`${rack.length} ${rack.length === 1 ? "tile" : "tiles"}`, `${blanks}/2 blanks`, ...repeated].join(" · ");
    };
    addBlank.addEventListener("click", () => {
      input.value += "?";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      if (addBlank.disabled) input.focus();
    });
    root.addEventListener("wordnifty:tool-state-change", updateRack);
    updateRack();
    form.addEventListener("input", () =>
      clearResults(
        "Tiles or filters changed. Select Find words to update the results.",
      ),
    );
  }
  form.addEventListener("input", () => progress?.record());
  sort.addEventListener("change", () => {
    detachLinkedInput();
    search(false, false);
  });
  more.addEventListener("click", renderWords);
  copyAll.addEventListener("click", () =>
    copy(
      words.map((word) => word.toUpperCase()).join("\n"),
      "all",
      words.length,
    ),
  );
  root.querySelector(".reset-button")!.addEventListener("click", () => {
    detachLinkedInput();
    clearTimeout(timer);
    lastSearchSignature = "";
    form.reset();
    sort.value = "common";
    suggestions?.reset();
    updateAnagramMode();
    updateFinderClues(readFilters());
    rounds = [];
    if (tool === "five-letter-word-helper") renderRounds();
    if (root.dataset.fixedLength) search(false, false);
    else clearResults("Cleared. Ready for a fresh set of letters.");
    progress?.record();
    input.focus();
  });
  root.querySelector(".example-button")!.addEventListener("click", () => {
    detachLinkedInput();
    clearTimeout(timer);
    form.reset();
    suggestions?.reset();
    updateAnagramMode();
    if (tool === "five-letter-word-helper") {
      rounds = [
        {
          guess: "crane",
          feedback: ["gray", "yellow", "gray", "gray", "green"],
        },
      ];
      renderRounds();
    } else input.value = root.dataset.example!;
    search();
  });
  document
    .querySelectorAll<HTMLButtonElement>("[data-finder-preset]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        detachLinkedInput();
        clearTimeout(timer);
        form.reset();
        for (const name of [
          "letters",
          "starts",
          "ends",
          "contains",
          "sequence",
          "excludes",
          "vowels",
        ])
          (form.elements.namedItem(name) as HTMLInputElement).value = "";
        (form.elements.namedItem("excludeY") as HTMLInputElement).checked = false;
        (form.elements.namedItem("vowelMode") as HTMLSelectElement).value = "occurrences";
        if (button.dataset.finderPreset === "middle") input.value = "??A??";
        else {
          const name =
            button.dataset.finderPreset === "starts" ? "starts" : "ends";
          (form.elements.namedItem(name) as HTMLInputElement).value =
            name === "starts" ? "A" : "E";
        }
        search();
        if (!root.contains(button)) input.focus();
      });
    });
  function applySearchExample(id: string | null) {
    const example = searchExamples.find(
      (entry) => entry.id === id && entry.tool === tool,
    );
    if (!example) return false;
    const fixedLength = Number(root.dataset.fixedLength);
    if (
      fixedLength &&
      ((example.input && example.input.length !== fixedLength) ||
        (example.filters?.min !== undefined &&
          example.filters.min !== fixedLength) ||
        (example.filters?.max !== undefined &&
          example.filters.max !== fixedLength))
    )
      return false;
    clearTimeout(timer);
    form.reset();
    suggestions?.reset();
    for (const name of [
      "letters",
      "min",
      "max",
      "starts",
      "ends",
      "contains",
      "sequence",
      "excludes",
      "vowels",
    ]) {
      const control = form.elements.namedItem(name);
      if (control instanceof HTMLInputElement) control.value = "";
    }
    input.value = example.input ?? "";
    for (const name of [
      "min",
      "max",
      "starts",
      "ends",
      "contains",
      "sequence",
      "excludes",
      "vowels",
    ] as const) {
      const control = form.elements.namedItem(name);
      const value = example.filters?.[name];
      if (control instanceof HTMLInputElement && value !== undefined)
        control.value = String(value);
    }
    const length = form.elements.namedItem("length");
    if (
      length instanceof HTMLInputElement &&
      example.filters?.min !== undefined &&
      example.filters.min === example.filters.max
    )
      length.value = String(example.filters.min);
    sort.value = example.filters?.sort ?? "common";
    const unique = form.elements.namedItem("unique");
    if (unique instanceof HTMLInputElement)
      unique.checked = !!example.filters?.unique;
    const excludeY = form.elements.namedItem("excludeY");
    if (excludeY instanceof HTMLInputElement) excludeY.checked = !!example.filters?.excludeY;
    const vowelMode = form.elements.namedItem("vowelMode");
    if (vowelMode instanceof HTMLSelectElement) vowelMode.value = example.filters?.vowelMode ?? "occurrences";
    if (tool === "anagram-solver") {
      (form.elements.namedItem("anagramMode") as RadioNodeList).value =
        example.anagramMode ?? "single";
      for (const name of [
        "minWordLength",
        "maxWordLength",
        "requiredWord",
        "excludedWords",
      ] as const) {
        const control = form.elements.namedItem(name) as HTMLInputElement;
        const value = example.anagramOptions?.[name];
        if (value !== undefined) control.value = String(value);
      }
      updateAnagramMode();
    }
    rounds = (example.rounds ?? []).map((round) => ({
      guess: round.guess,
      feedback: [...round.feedback],
    }));
    if (tool === "five-letter-word-helper") renderRounds();
    search();
    return true;
  }
  function loadSearchExample() {
    return applySearchExample(
      new URLSearchParams(location.hash.slice(1)).get("example"),
    );
  }
  root
    .querySelectorAll<HTMLButtonElement>("[data-search-example]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        detachLinkedInput();
        if (applySearchExample(button.dataset.searchExample ?? null))
          input.focus();
      });
    });
  function applyProgress(state: ToolProgress) {
    clearTimeout(timer);
    form.reset();
    for (const name of PROGRESS_FIELDS) {
      const value = state.fields[name];
      if (value === undefined) continue;
      for (const control of root.querySelectorAll<
        HTMLInputElement | HTMLSelectElement
      >(`[name="${name}"]`)) {
        if (control instanceof HTMLInputElement) {
          if (control.readOnly) continue;
          if (control.type === "checkbox") control.checked = value === true;
          else if (control.type === "radio")
            control.checked = control.value === value;
          else control.value = String(value);
        } else if (
          [...control.options].some((option) => option.value === value)
        )
          control.value = String(value);
      }
    }
    rounds = state.rounds.map((round) => ({
      guess: round.guess,
      feedback: [...round.feedback],
    }));
    if (tool === "five-letter-word-helper") renderRounds();
    updateAnagramMode();
    search(false, false);
  }
  updateAnagramMode();
  progress = createToolProgress(root, () => rounds, applyProgress);
  const loadedExample = loadSearchExample();
  window.addEventListener("hashchange", loadSearchExample);
  let loadedQuery = false;
  if (!loadedExample && tool === "word-unscrambler") {
    const query =
      new URLSearchParams(location.hash.slice(1)).get("letters") ??
      new URLSearchParams(location.search).get("letters");
    if (query) {
      input.value = query.slice(0, 40);
      search();
      loadedQuery = true;
    }
  }
  const restored = !loadedExample && !loadedQuery && progress.restore();
  // A default list is a page view. Keep its signature for sort deduplication.
  if (!loadedExample && !loadedQuery && !restored && root.dataset.fixedLength)
    search(false, false);
}
