import { favoriteLimit, readLibrary, recordVisit } from "../lib/word-library";

const key = "wordnifty-library-v1";
export function createWordLibrary(
  root: HTMLElement,
  visit: (word: string, opener: HTMLButtonElement) => void,
) {
  const shelf = root.querySelector<HTMLElement>(".word-library")!;
  const toggle = shelf.querySelector<HTMLInputElement>(".save-recent")!;
  const clear = shelf.querySelector<HTMLButtonElement>(".clear-recent")!;
  const note = shelf.querySelector<HTMLElement>(".library-note")!;
  const notice = root.querySelector<HTMLElement>(".favorite-notice")!;
  let state = readLibrary(null);
  let temporary = false;
  function read() {
    if (temporary) return;
    try {
      state = readLibrary(localStorage.getItem(key));
    } catch {
      temporary = true;
    }
  }
  function save() {
    if (!temporary) {
      try {
        if (!state.historyEnabled && !state.favorites.length)
          localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(state));
      } catch {
        temporary = true;
      }
    }
    render();
  }
  function list(selector: string, words: string[], empty: string) {
    const box = shelf.querySelector<HTMLElement>(selector)!;
    box.textContent = words.length ? "" : empty;
    for (const word of words) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "recovery-button";
      button.textContent = word.toUpperCase();
      button.dataset.libraryWord = word;
      button.onclick = () => visit(word, button);
      box.append(button);
    }
  }
  function updateButton(button: HTMLButtonElement) {
    const word = button.dataset.favorite!;
    const saved = state.favorites.includes(word);
    button.textContent = saved ? "★ Saved" : "☆ Save";
    button.setAttribute("aria-pressed", String(saved));
    button.setAttribute("aria-label", "Favorite " + word.toUpperCase());
    button.title = saved ? "Remove from favorites" : "Save to favorites";
  }
  function render() {
    shelf.querySelector(".favorite-count")!.textContent = String(
      state.favorites.length,
    );
    list(
      ".favorite-words",
      state.favorites,
      "Open ⓘ on a result and choose ☆ Save.",
    );
    toggle.checked = state.historyEnabled;
    clear.disabled = !state.recent.length;
    shelf.querySelector<HTMLElement>(".recent-block")!.hidden =
      !state.historyEnabled;
    list(".recent-words", state.recent, "No words viewed yet.");
    note.textContent = temporary
      ? "Storage unavailable. Changes apply only on this page."
      : "Saved only in this browser across WordNifty tools. Turning history off clears recent words.";
    root
      .querySelectorAll<HTMLButtonElement>("[data-favorite]")
      .forEach(updateButton);
  }
  toggle.onchange = () => {
    read();
    state.historyEnabled = toggle.checked;
    if (!state.historyEnabled) state.recent = [];
    save();
  };
  clear.onclick = () => {
    read();
    state.recent = [];
    save();
    toggle.focus();
  };
  window.addEventListener("storage", (e) => {
    if (e.key === key || e.key === null) {
      read();
      render();
    }
  });
  read();
  render();
  return {
    record(words: string[]) {
      read();
      notice.textContent = "";
      if (!state.historyEnabled) return;
      recordVisit(state, words);
      save();
      if (temporary)
        notice.textContent = "History is only available on this page.";
    },
    button(word: string) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "favorite-word";
      button.dataset.favorite = word;
      updateButton(button);
      button.onclick = () => {
        read();
        const saved = state.favorites.includes(word);
        if (!saved && state.favorites.length >= favoriteLimit) {
          notice.textContent =
            "Favorites are full. Remove a word to save another.";
          return;
        }
        if (saved) state.favorites = state.favorites.filter((w) => w !== word);
        else state.favorites.unshift(word);
        save();
        notice.textContent =
          word.toUpperCase() +
          (saved ? " removed." : " saved.") +
          (temporary
            ? " Storage unavailable. This change applies only on this page."
            : "");
      };
      return button;
    },
    focus(word: string) {
      const target =
        shelf.querySelector<HTMLElement>(
          '[data-library-word="' + word + '"]',
        ) ?? shelf.querySelector("summary");
      target?.focus();
    },
  };
}
