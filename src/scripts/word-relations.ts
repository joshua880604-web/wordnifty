import { changedPosition, type WordRelations } from "../lib/word-relations";

// A separate reply port keeps related lookups independent of the active search.
export function lookupRelated(worker: Worker, word: string) {
  return new Promise<WordRelations>((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    const timer = setTimeout(() => {
      port1.close();
      reject(new Error("Word list timed out"));
    }, 15000);
    port1.onmessage = ({ data }) => {
      clearTimeout(timer);
      port1.close();
      if (data) resolve(data);
      else reject(new Error("Word list unavailable"));
    };
    worker.postMessage({ relatedWord: word }, [port2]);
  });
}

export function relationPanel(
  word: string,
  lookup: (word: string) => Promise<WordRelations>,
  visit: (word: string) => void,
) {
  const panel = document.createElement("details");
  panel.className = "word-relations";
  const title = document.createElement("summary");
  title.textContent = "Anagrams & one-letter changes";
  const body = document.createElement("div");
  body.setAttribute("aria-live", "polite");
  panel.append(title, body);
  let started = false;

  function group(label: string, words: string[], changes: boolean) {
    const heading = document.createElement("h4");
    heading.textContent = label + " (" + words.length + ")";
    body.append(heading);
    if (!words.length) return;
    const list = document.createElement("div");
    list.className = "related-list";
    const more = document.createElement("button");
    more.type = "button";
    more.className = "text-button";
    let offset = 0;
    function append() {
      for (const item of words.slice(offset, offset + 10)) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "related-word";
        const i = changes ? changedPosition(word, item) : -1;
        const name = item.toUpperCase();
        button.setAttribute("aria-label", "Explore " + name);
        if (i >= 0) {
          const mark = document.createElement("mark");
          mark.textContent = name[i];
          button.append(name.slice(0, i), mark, name.slice(i + 1));
          const note = document.createElement("small");
          note.textContent =
            i + 1 + " · " + word[i].toUpperCase() + " → " + name[i];
          note.id = "change-" + word + "-" + item;
          button.setAttribute("aria-describedby", note.id);
          button.append(note);
        } else button.textContent = name;
        button.addEventListener("click", () => visit(item));
        list.append(button);
        offset++;
      }
      more.hidden = offset >= words.length;
      more.textContent =
        "More " +
        label.toLowerCase() +
        " (" +
        (words.length - offset) +
        " left)";
    }
    more.addEventListener("click", () => {
      const first = offset;
      append();
      (list.children[first] as HTMLButtonElement).focus();
    });
    append();
    body.append(list, more);
  }
  async function load() {
    started = true;
    body.textContent = "Checking the word list…";
    try {
      const { anagrams, neighbors } = await lookup(word);
      if (!panel.isConnected) return;
      body.textContent = "";
      const note = document.createElement("p");
      note.textContent =
        anagrams.length || neighbors.length
          ? "From the full word list. Your search stays unchanged."
          : "No other spelling uses these exact letters or differs in just one position.";
      body.append(note);
      if (anagrams.length || neighbors.length) {
        group("Same letters", anagrams, false);
        group("One letter changed", neighbors, true);
      }
    } catch {
      const retry = document.createElement("button");
      retry.className = "text-button";
      retry.type = "button";
      retry.textContent = "Retry related words";
      retry.onclick = load;
      body.replaceChildren("Could not load the word list. ", retry);
    }
  }
  panel.addEventListener("toggle", () => {
    if (panel.open && !started) void load();
  });
  return panel;
}
