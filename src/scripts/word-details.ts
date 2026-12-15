import { createMeaningLookup, partOfSpeech, type WordMeaning, type WordFormReference } from "../lib/word-meanings";
import { createWordLibrary } from "./word-library";
import { relationPanel } from "./word-relations";
import type { WordRelations } from "../lib/word-relations";
import { countVowels } from "../lib/vowels";

const lookup = createMeaningLookup();
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string, className = "") => {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
};

export function createWordDetails(root: HTMLElement, copy: (word: string) => Promise<boolean>, getResults: () => readonly string[], related: (word: string) => Promise<WordRelations>, explain?: (word: string) => string[]) {
  const dialog = root.querySelector<HTMLDialogElement>(".word-details")!;
  const title = dialog.querySelector<HTMLElement>("#word-details-title")!;
  const content = dialog.querySelector<HTMLElement>(".word-details-content")!;
  const copyStatus = dialog.querySelector<HTMLElement>(".word-detail-copy-status")!;
  const navigation = dialog.querySelector<HTMLElement>(".word-details-navigation")!;
  const previous = navigation.querySelector<HTMLButtonElement>(".previous-word-detail")!;
  const next = navigation.querySelector<HTMLButtonElement>(".next-word-detail")!;
  const position = navigation.querySelector<HTMLElement>(".word-detail-position")!;
  let revision = 0;
  let selected = "";
  // Results are replaced, never mutated, when a query or order changes.
  let sequence: readonly string[] = [];
  let index = -1;
  let opener: HTMLButtonElement | undefined;
  const back = dialog.querySelector<HTMLButtonElement>(".back-word")!;
  const trail: { word: string; part: number }[] = [];
  let libraryWord = "";
  let listLabel = "";
  const library = createWordLibrary(root, (word, button) => {
    libraryWord = word;
    opener = button;
    sequence = [];
    index = -1;
    open(word);
  });
  back.onclick = () => {
    const parent = trail.pop();
    if (!parent) return;
    open(parent.word);
    const panel = content.querySelectorAll<HTMLDetailsElement>(".word-relations")[parent.part];
    panel.open = true;
    panel.querySelector("summary")!.focus();
  };
  dialog.querySelector(".close-word-details")!.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    revision++;
    sequence = [];
    index = -1;
    trail.length = 0;
    if (opener?.isConnected) opener.focus();
    else if (libraryWord) library.focus(libraryWord);
    libraryWord = "";
    listLabel = "";
  });
  root.addEventListener("wordnifty:tool-state-change", () => { if (dialog.open && !libraryWord && !listLabel) dialog.close(); });
  function move(offset: number, trigger: HTMLButtonElement) {
    const target = index + offset;
    if (!dialog.open || target < 0 || target >= sequence.length) return;
    index = target;
    open(sequence[index]);
    if (trigger.disabled) (offset > 0 ? previous : next).focus();
  }
  previous.addEventListener("click", () => move(-1, previous));
  next.addEventListener("click", () => move(1, next));
  dialog.querySelector(".copy-detail-word")!.addEventListener("click", async () => {
    const value = selected;
    const copied = await copy(value);
    if (selected === value && dialog.open)
      copyStatus.textContent = copied ? `${value.toUpperCase()} copied.` : "Copy unavailable. Select the word above to copy it manually.";
  });

  function meaningsList(meanings: WordMeaning[], lemma: string, heading: "h4" | "h5" = "h4") {
    const groups = new Map<string, WordMeaning[]>();
    for (const meaning of meanings) {
      const pos = partOfSpeech[meaning.pos];
      groups.set(pos, [...(groups.get(pos) ?? []), meaning]);
    }
    const fragment = document.createDocumentFragment();
    for (const pos of ["Noun", "Verb", "Adjective", "Adverb"]) {
      const senses = groups.get(pos);
      if (!senses) continue;
      const section = document.createElement("section");
      section.append(make(heading, pos));
      const list = document.createElement("ol");
      const add = (rows: WordMeaning[], target: HTMLOListElement) => {
        for (const sense of rows) {
          const item = document.createElement("li");
          item.append(make("p", sense.definition));
          // Source examples may illustrate a synonym in the same sense.
          const pattern = new RegExp("\\b" + lemma + "\\b", "i");
          const examples = [...new Set(sense.examples)].sort((a,b) => Number(pattern.test(b)) - Number(pattern.test(a)));
          if (examples.length) {
            const exampleLine = (text: string) => {
              const line = make("p", "", "meaning-example");
              const hit = pattern.exec(text);
              line.append(hit ? "Example · “" : "Example for this sense · “");
              if (hit) line.append(text.slice(0,hit.index),make("mark",hit[0]),text.slice(hit.index+hit[0].length));
              else line.append(text);
              line.append("”");
              return line;
            };
            item.append(exampleLine(examples[0]));
            if (examples.length > 1) {
              const more = document.createElement("details");
              more.append(make("summary", "More examples (" + (examples.length-1) + ")"));
              for (const text of examples.slice(1)) more.append(exampleLine(text));
              item.append(more);
            }
          }
          target.append(item);
        }
      };
      add(senses.slice(0, 2), list);
      section.append(list);
      if (senses.length > 2) {
        const extra = document.createElement("details");
        extra.append(make("summary", `Show ${senses.length - 2} more ${pos.toLowerCase()} meanings`));
        const remaining = document.createElement("ol");
        remaining.start = 3;
        add(senses.slice(2), remaining);
        extra.append(remaining);
        section.append(extra);
      }
      fragment.append(section);
    }
    return fragment;
  }

  function open(word: string) {
    const words = word.toLowerCase().split(" ");
    if (!words.length || words.length > 2 || words.some((value) => !/^[a-z]{2,45}$/.test(value))) return;
    const token = ++revision;
    selected = word;
    title.textContent = `${word.toUpperCase()}: word details`;
    const browsingSequence = !libraryWord && !trail.length;
    library.record(words);
    back.hidden = !trail.length;
    back.textContent = trail.length ? "← Back to " + trail[trail.length - 1].word.toUpperCase() : "";
    navigation.hidden = !browsingSequence || sequence.length < 2;
    previous.disabled = index <= 0;
    next.disabled = index >= sequence.length - 1;
    const ordinal = `${(index + 1).toLocaleString("en")} of ${sequence.length.toLocaleString("en")}`;
    position.textContent = listLabel ? `${listLabel} · ${ordinal}` : ordinal;
    position.setAttribute("aria-label", `${listLabel || "Matching result"} ${ordinal}: ${word.toUpperCase()}`);
    copyStatus.textContent = "";
    content.replaceChildren();
    if (words.length === 2) content.append(make("p", "Meanings below describe each word separately, not the phrase."));
    for (const [part, value] of words.entries()) {
      const section = document.createElement("section");
      section.className = "word-detail-entry";
      section.append(library.button(value), make("h3", value.toUpperCase()));
      const repeats = [...new Set(value)].map((letter) => [letter, [...value].filter((x) => x === letter).length] as const).filter(([, n]) => n > 1);
      section.append(make("p", `${value.length} letters · ${countVowels(value)} AEIOU occurrences · Repeats: ${repeats.map(([letter, n]) => `${letter.toUpperCase()} × ${n}`).join(", ") || "none"}`, "word-spelling"));
      const positions = document.createElement("ol");
      positions.className = "detail-letter-positions";
      positions.setAttribute("aria-label", `Letter positions in ${value.toUpperCase()}`);
      [...value].forEach((letter, i) => {
        const item = make("li", `${letter.toUpperCase()} ${i + 1}`);
        item.setAttribute("aria-label", `${letter.toUpperCase()} in position ${i + 1}`);
        positions.append(item);
      });
      section.append(positions);
      if (browsingSequence && !listLabel && explain) {
        const why = make("details", "", "match-reasons");
        why.append(make("summary", "Why this matches"));
        const list = document.createElement("ul");
        for (const reason of explain(value)) list.append(make("li", reason));
        why.append(list);
        section.append(why);
      }
      section.append(relationPanel(value, related, (target) => {
        trail.push({word,part});
        open(target);
        back.focus();
      }));
      const body = document.createElement("div");
      body.setAttribute("aria-live", "polite");
      const formBody = document.createElement("div");
      formBody.setAttribute("aria-live", "polite");
      section.append(body, formBody);
      content.append(section);
      let directReady: Promise<boolean | undefined>;
      const load = async (): Promise<boolean | undefined> => {
        body.replaceChildren(make("p", "Loading meanings…", "meaning-load-state"));
        try {
          const meanings = await lookup(value);
          if (token !== revision || !dialog.open) return undefined;
          body.replaceChildren(meanings ? meaningsList(meanings, value) : make("p", "No exact meaning is included for this spelling in our source. It remains a match in our word list.", "meaning-unavailable"));
          return !!meanings;
        } catch {
          if (token !== revision || !dialog.open) return;
          const retry = make("button", "Retry meanings", "text-button");
          retry.type = "button";
          retry.addEventListener("click", () => { directReady = load(); });
          body.replaceChildren(make("p", "Meanings could not load. Your search results are still available."), retry);
          return undefined;
        }
      };
      const renderForms = (refs: WordFormReference[], hasDirect: boolean | undefined) => {
        const groups = new Map<string, { lemma: string; pos: string; ids: Set<string> }>();
        for (const ref of refs) {
          const pos = partOfSpeech[ref.pos];
          const key = `${ref.lemma}:${pos}`;
          const group = groups.get(key) ?? { lemma: ref.lemma, pos, ids: new Set<string>() };
          ref.senses.forEach((id) => group.ids.add(`${ref.pos}:${id}`));
          groups.set(key, group);
        }
        formBody.replaceChildren();
        formBody.className = "word-form-info";
        formBody.append(make("h4", "Headword references"), make("p", `${value.toUpperCase()} is listed as a form of the dictionary entries below.`, "word-forms-note"));
        if (hasDirect === false) {
          const missing = body.querySelector(".meaning-unavailable");
          if (missing) missing.textContent = `No separate definition is included for ${value.toUpperCase()} in this dictionary. See the headword references below.`;
        }
        for (const group of groups.values()) {
          const reference = document.createElement("details");
          reference.className = "word-form-reference";
          reference.setAttribute("aria-label", `${group.lemma.toUpperCase()} ${group.pos} headword`);
          reference.append(make("summary", `${group.lemma.toUpperCase()} · ${group.pos} headword`));
          const headword = document.createElement("div");
          headword.className = "word-headword-meanings";
          reference.append(headword);
          let loaded = false, pending = false;
          const loadHeadword = async () => {
            if (pending) return;
            pending = true;
            headword.replaceChildren(make("p", "Loading headword meanings…"));
            try {
              const meanings = await lookup(group.lemma);
              if (token !== revision || !dialog.open || !reference.isConnected) return;
              const allowed = meanings?.filter((m) => partOfSpeech[m.pos] === group.pos && group.ids.has(`${m.pos}:${m.id}`));
              if (!allowed?.length) throw new Error("Headword meanings unavailable.");
              headword.replaceChildren(
                make("p", `Meanings of ${group.lemma.toUpperCase()}`, "headword-label"),
                make("p", `These meanings describe ${group.lemma.toUpperCase()}. They may not all apply to ${value.toUpperCase()}.`, "headword-scope"),
                meaningsList(allowed, group.lemma, "h5"),
              );
              loaded = true;
            } catch {
              if (token !== revision || !dialog.open || !reference.isConnected) return;
              const retry = make("button", "Retry headword meanings", "text-button");
              retry.type = "button";
              retry.addEventListener("click", loadHeadword);
              headword.replaceChildren(make("p", "Headword meanings could not load."), retry);
            } finally { pending = false; }
          };
          reference.addEventListener("toggle", () => { if (reference.open && !loaded) void loadHeadword(); });
          formBody.append(reference);
          if (hasDirect === false && groups.size === 1) reference.open = true;
        }
      };
      const loadForms = async () => {
        try {
          const refs = await lookup.forms(value);
          const hasDirect = await directReady;
          if (token !== revision || !dialog.open) return;
          if (refs) renderForms(refs, hasDirect);
          else { formBody.replaceChildren(); formBody.className = ""; }
        } catch {
          if (token !== revision || !dialog.open) return;
          const retry = make("button", "Retry form information", "text-button");
          retry.type = "button";
          retry.addEventListener("click", loadForms);
          formBody.replaceChildren(make("p", "Form information could not load. Available definitions remain above."), retry);
        }
      };
      // Open the dialog before asynchronous responses can update its content.
      directReady = Promise.resolve().then(load);
      void Promise.resolve().then(loadForms);
    }
    content.scrollTop = 0;
    if (!dialog.open) dialog.showModal();
  }

  return {
    // Collection entries are independent of the live finder and its async updates.
    browse(list: readonly string[], at: number, trigger: HTMLButtonElement, label: string) {
      sequence = list;
      index = at;
      opener = trigger;
      listLabel = label;
      open(sequence[index]);
    },
    button(word: string) {
      const button = make("button", "ⓘ", "word-detail-button");
      button.type = "button";
      button.setAttribute("aria-label", `Word details for ${word.toUpperCase()}`);
      button.title = "Word details and meanings";
      button.addEventListener("click", () => {
        sequence = getResults();
        index = sequence.indexOf(word);
        if (index < 0) { sequence = [word]; index = 0; }
        opener = button;
        open(word);
      });
      return button;
    },
  };
}
