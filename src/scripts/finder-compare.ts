import { compareMatches } from "../lib/finder-insights";

export function createFinderCompare(root: HTMLElement) {
  const bar = root.querySelector<HTMLElement>(".finder-compare");
  if (!bar) return;
  const toggle = bar.querySelector<HTMLButtonElement>(".compare-toggle")!;
  const view = bar.querySelector<HTMLButtonElement>(".compare-view")!;
  const status = root.querySelector<HTMLElement>(".result-status")!;
  const picks = bar.querySelector<HTMLElement>(".compare-picks")!;
  const note = bar.querySelector<HTMLElement>(".compare-note")!;
  const dialog = root.querySelector<HTMLDialogElement>(".comparison-dialog")!;
  const content = dialog.querySelector<HTMLElement>(".comparison-content")!;
  const selected = new Set<string>();
  let active = false;
  function updateButton(button: HTMLButtonElement) {
    const word = button.textContent!.toLowerCase();
    const picked = selected.has(word);
    button.setAttribute(
      "aria-label",
      (active ? "Select " : "Copy ") + word.toUpperCase(),
    );
    if (active) button.setAttribute("aria-pressed", String(picked));
    else button.removeAttribute("aria-pressed");
    button.disabled = active && !picked && selected.size >= 3;
  }
  const refresh = () => {
    toggle.textContent = active ? "Exit comparison" : "Compare words";
    toggle.setAttribute("aria-pressed", String(active));
    view.hidden = !active;
    view.textContent = "Compare (" + selected.size + ")";
    view.disabled = selected.size < 2;
    note.hidden = !active;
    if (!bar.hidden)
      status.textContent = active
        ? "Select 2 or 3 words below. You can still open ⓘ for details."
        : "Click a word to copy it, or ⓘ to see why it matches and look up meanings.";
    note.textContent =
      selected.size === 3
        ? "Remove a word to replace it."
        : selected.size === 1
          ? "Select at least one more word."
          : selected.size
            ? "Ready to compare."
            : "Choose your first word.";
    picks.hidden = !selected.size;
    picks.replaceChildren();
    for (const word of selected) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = word.toUpperCase() + " ×";
      remove.setAttribute("aria-label", "Deselect " + word.toUpperCase());
      remove.addEventListener("click", () => {
        selected.delete(word);
        refresh();
        (picks.querySelector("button") ?? toggle).focus();
      });
      picks.append(remove);
    }
    root
      .querySelectorAll<HTMLButtonElement>(".word-chip")
      .forEach(updateButton);
  };
  toggle.addEventListener("click", () => {
    active = !active;
    selected.clear();
    refresh();
  });
  dialog
    .querySelector("button")!
    .addEventListener("click", () => dialog.close());
  view.addEventListener("click", () => {
    const data = compareMatches([...selected]);
    const format = (letters: string[]) =>
      letters.join(" · ").toUpperCase() || "None";
    const shared = document.createElement("p");
    shared.textContent = "Shared letters · " + format(data.shared);
    const table = document.createElement("table");
    table.setAttribute("aria-label", "Word differences");
    const head = table.createTHead().insertRow();
    const name = document.createElement("th");
    name.scope = "col";
    name.textContent = "Position";
    head.append(name);
    for (const { word } of data.rows) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = word.toUpperCase();
      head.append(th);
    }
    const body = table.createTBody();
    function line(label: string, cells: string[]) {
      const row = body.insertRow();
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = label;
      row.append(th);
      for (const value of cells) row.insertCell().textContent = value;
      return row;
    }
    data.positions.forEach((same, i) => {
      const row = line(
        String(i + 1),
        data.rows.map((r) => r.word[i]?.toUpperCase() ?? "–"),
      );
      row.className = same ? "same-position" : "different-position";
      if (!same) row.querySelector("th")!.append(" *");
    });
    line(
      "Only here",
      data.rows.map((r) => format(r.only)),
    );
    line(
      "Repeated",
      data.rows.map((r) => format(r.repeated)),
    );
    line(
      "Vowels",
      data.rows.map((r) => String(r.vowels)),
    );
    line(
      "Vowel types",
      data.rows.map((r) => String(r.kinds)),
    );
    const key = document.createElement("p");
    key.textContent =
      "* Positions differ. Only here lists letters absent from every other selection. Vowels count A, E, I, O and U.";
    content.replaceChildren(shared, table, key);
    dialog.showModal();
    content.scrollTop = 0;
  });
  return {
    reset() {
      if (dialog.open) dialog.close();
      content.replaceChildren();
      bar.hidden = true;
      selected.clear();
      active = false;
    },
    show(count: number) {
      bar.hidden = count < 2;
      refresh();
    },
    bind(button: HTMLButtonElement, word: string, copy: () => void) {
      updateButton(button);
      button.addEventListener("click", () => {
        if (!active) return copy();
        if (selected.has(word)) selected.delete(word);
        else if (selected.size < 3) selected.add(word);
        refresh();
      });
    },
  };
}
