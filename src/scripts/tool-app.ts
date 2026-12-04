import SearchWorker from "./search.worker?worker";
import type { ToolSlug } from "../data/tools";
import type { Round, Feedback } from "../lib/five-letter-helper";
import type { Filters } from "../lib/filters";
import { searchExamples } from "../data/search-examples";
import { trackToolSearch, trackToolCopy } from "./analytics";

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
      button.addEventListener("click", () =>
        copy(word.toUpperCase(), "single", 1),
      );
      fragment.append(button);
    }
    results.append(fragment);
    more.hidden = visible >= words.length;
    more.textContent = `Show more words (${(words.length - visible).toLocaleString("en")} remaining)`;
  }
  async function copy(text: string, type: "single" | "all", count: number) {
    try {
      await navigator.clipboard.writeText(text);
      trackToolCopy(tool, type, count);
      status.textContent = text.includes("\n")
        ? "All matching words copied."
        : `${text} copied.`;
    } catch {
      status.textContent =
        "Clipboard access is unavailable. Select and copy the words below.";
    }
  }
  function clearResults(message: string) {
    lastSearchSignature = "";
    request++;
    words = [];
    visible = 0;
    results.replaceChildren();
    more.hidden = true;
    copyAll.disabled = true;
    panel.setAttribute("aria-busy", "false");
    heading.textContent = "Your words will appear here";
    status.textContent = message;
  }
  function search() {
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
    // Used only on this page to avoid counting a sort as a new search.
    // The signature is never passed to the analytics integration.
    const signature = JSON.stringify({
      input: input.value,
      filters: { ...filters, sort: undefined },
      rounds,
    });
    const hasClues =
      input.value.trim() ||
      Object.entries(filters).some(([key, value]) => key !== "sort" && value);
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
        return;
      }
      words = event.data.words;
      if (signature !== lastSearchSignature) {
        lastSearchSignature = signature;
        trackToolSearch(tool, words.length);
      }
      results.replaceChildren();
      visible = 0;
      heading.textContent = `${words.length.toLocaleString("en")} ${tool === "five-letter-word-helper" ? (words.length === 1 ? "candidate" : "candidates") : words.length === 1 ? "word found" : "words found"}`;
      status.textContent = words.length
        ? "Click any word to copy it. All results match your current clues."
        : "No matches. Check your letters or try relaxing a filter.";
      copyAll.disabled = !words.length;
      renderWords();
    };
    worker.onerror = () => {
      clearResults(
        "The search could not start. Reload the page and try again.",
      );
      worker?.terminate();
      worker = undefined;
    };
    request++;
    results.replaceChildren();
    more.hidden = true;
    copyAll.disabled = true;
    panel.setAttribute("aria-busy", "true");
    heading.textContent = "Finding your words…";
    status.textContent =
      "Loading the required word list on your device. The first search may take a moment.";
    worker.postMessage({
      id: request,
      tool,
      input: input.value,
      filters,
      rounds,
    });
  }
  function renderRounds() {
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
        rounds.splice(row, 1);
        renderRounds();
        search();
        input.focus();
      });
      line.append(remove);
      container.append(line);
    });
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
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
      rounds.push({
        guess: input.value.trim().toLowerCase(),
        feedback: Array(5).fill("gray"),
      });
      input.value = "";
      renderRounds();
    }
    search();
  });
  if (tool === "word-finder")
    form.addEventListener("input", () => {
      clearTimeout(timer);
      request++;
      results.replaceChildren();
      more.hidden = true;
      copyAll.disabled = true;
      panel.setAttribute("aria-busy", "true");
      heading.textContent = "Updating your search…";
      status.textContent = "Finding words that match your current conditions.";
      timer = setTimeout(search, 200);
    });
  sort.addEventListener("change", search);
  more.addEventListener("click", renderWords);
  copyAll.addEventListener("click", () =>
    copy(
      words.map((word) => word.toUpperCase()).join("\n"),
      "all",
      words.length,
    ),
  );
  root.querySelector(".reset-button")!.addEventListener("click", () => {
    clearTimeout(timer);
    lastSearchSignature = "";
    form.reset();
    rounds = [];
    if (tool === "five-letter-word-helper") renderRounds();
    if (root.dataset.fixedLength) search();
    else clearResults("Cleared. Ready for a fresh set of letters.");
    input.focus();
  });
  root.querySelector(".example-button")!.addEventListener("click", () => {
    clearTimeout(timer);
    form.reset();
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
        clearTimeout(timer);
        form.reset();
        for (const name of [
          "letters",
          "starts",
          "ends",
          "contains",
          "sequence",
          "excludes",
        ])
          (form.elements.namedItem(name) as HTMLInputElement).value = "";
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
  function loadSearchExample() {
    const id = new URLSearchParams(location.hash.slice(1)).get("example");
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
    for (const name of [
      "letters",
      "min",
      "max",
      "starts",
      "ends",
      "contains",
      "sequence",
      "excludes",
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
    sort.value = example.filters?.sort ?? "length";
    rounds = (example.rounds ?? []).map((round) => ({
      guess: round.guess,
      feedback: [...round.feedback],
    }));
    if (tool === "five-letter-word-helper") renderRounds();
    search();
    return true;
  }
  const loadedExample = loadSearchExample();
  window.addEventListener("hashchange", loadSearchExample);
  if (!loadedExample && root.dataset.fixedLength) search();
  if (!loadedExample && tool === "word-unscrambler") {
    const query =
      new URLSearchParams(location.hash.slice(1)).get("letters") ??
      new URLSearchParams(location.search).get("letters");
    if (query) {
      input.value = query.slice(0, 40);
      search();
    }
  }
}
