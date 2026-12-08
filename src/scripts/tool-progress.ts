import {
  PROGRESS_FIELDS,
  readProgress,
  encodeProgress,
  type ToolProgress,
} from "../lib/progress";

export function createToolProgress(
  root: HTMLElement,
  getRounds: () => ToolProgress["rounds"],
  apply: (state: ToolProgress) => void,
) {
  const box = root.querySelector<HTMLElement>(".progress-controls")!;
  const toggle = box.querySelector<HTMLInputElement>(".save-progress")!;
  const undo = box.querySelector<HTMLButtonElement>(".undo-progress")!;
  const clear = box.querySelector<HTMLButtonElement>(".clear-progress")!;
  const note = box.querySelector<HTMLElement>(".progress-status")!;
  const key = `wordnifty-progress-v1:${location.pathname}`;
  const preference = "wordnifty-save-progress-v1";
  const history: string[] = [];
  let applying = false;
  let storageFailed = false;
  let saved = false;
  function capture(): ToolProgress {
    const fields: ToolProgress["fields"] = {};
    for (const name of PROGRESS_FIELDS) {
      const controls = root.querySelectorAll<
        HTMLInputElement | HTMLSelectElement
      >(`[name="${name}"]`);
      for (const control of controls) {
        if (control instanceof HTMLInputElement && control.type === "radio") {
          if (control.checked) fields[name] = control.value;
        } else
          fields[name] =
            control instanceof HTMLInputElement && control.type === "checkbox"
              ? control.checked
              : control.value;
      }
    }
    return {
      fields,
      rounds: getRounds().map((r) => ({
        guess: r.guess,
        feedback: [...r.feedback],
      })),
    };
  }
  const initial = JSON.stringify(capture());
  let previous = initial;
  function updateNote(message?: string) {
    undo.disabled = !history.length;
    clear.disabled = !saved;
    note.textContent =
      message ??
      (storageFailed
        ? "Browser storage is unavailable. Your tool still works; progress will not survive a reload."
        : !toggle.checked
          ? "Saving is off. Your current inputs stay on this page."
          : saved
            ? "Saved on this browser for 7 days. Inputs are not sent to analytics."
            : "Progress saves on this browser for 7 days. Inputs are not sent to analytics.");
  }
  function remove() {
    try {
      localStorage.removeItem(key);
      saved = false;
    } catch {
      storageFailed = true;
    }
  }
  function record(forceSave = false) {
    if (applying) return;
    const current = JSON.stringify(capture());
    const changed = current !== previous;
    if (changed) {
      history.push(previous);
      if (history.length > 30) history.shift();
      previous = current;
    }
    if (toggle.checked && !storageFailed && (changed || forceSave)) {
      try {
        if (current === initial) remove();
        else {
          localStorage.setItem(key, encodeProgress(JSON.parse(current)));
          saved = true;
        }
      } catch {
        storageFailed = true;
      }
    }
    updateNote();
  }
  try {
    toggle.checked = localStorage.getItem(preference) !== "off";
  } catch {
    storageFailed = true;
  }
  toggle.addEventListener("change", () => {
    try {
      localStorage.setItem(preference, toggle.checked ? "on" : "off");
    } catch {
      storageFailed = true;
    }
    if (!toggle.checked) remove();
    record(true);
  });
  clear.addEventListener("click", () => {
    remove();
    updateNote(
      "Saved copy cleared. Editing again will save new progress while saving is enabled.",
    );
  });
  undo.addEventListener("click", () => {
    const value = history.pop();
    if (!value) return;
    applying = true;
    previous = value;
    apply(JSON.parse(value));
    applying = false;
    record(true);
    undo.focus();
  });
  updateNote();
  return {
    record,
    restore() {
      if (!toggle.checked || storageFailed) return false;
      try {
        const state = readProgress(localStorage.getItem(key));
        if (!state) {
          remove();
          return false;
        }
        applying = true;
        apply(state);
        applying = false;
        previous = JSON.stringify(capture());
        saved = true;
        updateNote(
          "Restored your progress from this browser. Saved inputs are not sent to analytics.",
        );
        return true;
      } catch {
        applying = false;
        storageFailed = true;
        updateNote();
        return false;
      }
    },
  };
}
