import { trackListFilter } from "./analytics";

type Browse = (
  words: readonly string[],
  index: number,
  opener: HTMLButtonElement,
  label: string,
) => void;

export function enableCollectionBrowser(list: HTMLElement, browse: Browse) {
  const controls = list.querySelector<HTMLElement>(".list-filter")!;
  const input = controls.querySelector("input")!;
  const clear = controls.querySelector("button")!;
  const status = controls.querySelector<HTMLElement>(".list-count")!;

  function entry(item: HTMLLIElement) {
    return { item, word: item.textContent!.trim().toLowerCase() };
  }
  type Entry = ReturnType<typeof entry>;

  function enhance(entries: Entry[], visible: () => Entry[], label: string) {
    for (const row of entries) {
      if (row.item.firstElementChild) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "browse-word";
      button.textContent = row.word.toUpperCase();
      button.setAttribute("aria-haspopup", "dialog");
      button.onclick = () => {
        const rows = visible();
        browse(
          rows.map(({ word }) => word),
          rows.indexOf(row),
          button,
          label,
        );
      };
      row.item.replaceChildren(button);
    }
  }

  for (const examples of document.querySelectorAll(
    ".tool-intro .word-examples, .collection-guide .word-examples",
  )) {
    const entries = Array.from(examples.querySelectorAll("li"), entry);
    enhance(entries, () => entries, "Examples");
    examples.classList.add("interactive-examples");
  }
  document.querySelector<HTMLElement>(".example-hint")!.hidden = false;

  // Keep the server-rendered text for closed groups, even on very large lists.
  const groups = Array.from(
    list.querySelectorAll<HTMLDetailsElement>(".dictionary-group"),
    (group) => {
      const rows = Array.from(group.querySelectorAll("li"), entry);
      const count = group.querySelector("summary span")!;
      const data = {
        group,
        rows,
        count,
        visible: rows,
        wasOpen: group.open,
        activate,
      };
      function activate() {
        if (!group.open) return;
        enhance(data.visible, () => data.visible, "Group");
      }
      group.addEventListener("toggle", activate);
      activate();
      return data;
    },
  );

  const total = groups
    .reduce((n, g) => n + g.rows.length, 0)
    .toLocaleString("en");
  let filtering = false;
  function filter() {
    const raw = input.value.trim();
    const valid = /^[a-z?]{0,5}$/i.test(raw);
    const pattern = valid ? new RegExp(raw.replaceAll("?", "."), "i") : null;
    clear.disabled = !input.value;
    input.setAttribute("aria-invalid", String(!valid));
    if (!filtering && !raw) {
      status.textContent = total + " of " + total + " words";
      return;
    }
    let hits = 0;
    for (const g of groups) {
      if (!filtering) g.wasOpen = g.group.open;
      g.visible = !raw
        ? g.rows
        : g.rows.filter(({ word }) => pattern?.test(word));
      const n = g.visible.length;
      hits += n;
      g.group.hidden = !n;
      g.count.textContent =
        n.toLocaleString("en") + (n === 1 ? " word" : " words");
      if (n) {
        for (const { item, word } of g.rows) {
          const hide = !pattern?.test(word);
          if (item.hidden !== hide) item.hidden = hide;
        }
      }
    }
    filtering = !!raw;
    for (const g of groups) {
      g.group.open = filtering ? !!g.visible.length && hits <= 50 : g.wasOpen;
      if (g.group.open) g.activate();
    }
    status.textContent = !valid
      ? "Enter up to five letters or ? marks."
      : !hits
        ? "No matches in this list. Try fewer letters or replace a letter with ?."
        : hits.toLocaleString("en") + " of " + total + " words";
    return raw && valid ? hits : undefined;
  }
  input.addEventListener("input", () => trackListFilter(filter()));
  clear.onclick = () => {
    input.value = "";
    trackListFilter(filter());
    input.focus();
  };
  for (const group of document.querySelectorAll<HTMLElement>("#clue-guide .guide-patterns")) {
    for (const button of group.querySelectorAll<HTMLButtonElement>("[data-list-pattern]")) {
      button.onclick = () => {
        input.value = button.dataset.listPattern!;
        trackListFilter(filter());
        // Keep the keyboard closed on phones while moving to the filtered list.
        clear.focus({ preventScroll: true });
        controls.scrollIntoView({ block: "start" });
      };
    }
    group.hidden = false;
  }
  controls.hidden = false;
  filter();
}
