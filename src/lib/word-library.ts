export const favoriteLimit = 100;
export const recentLimit = 20;
export interface WordLibrary {
  favorites: string[];
  historyEnabled: boolean;
  recent: string[];
}

export function readLibrary(raw: string | null): WordLibrary {
  const empty: WordLibrary = {
    favorites: [],
    historyEnabled: false,
    recent: [],
  };
  if (!raw || raw.length > 12000) return empty;
  const clean = (value: unknown, limit: number) =>
    Array.isArray(value)
      ? [
          ...new Set(
            value.filter(
              (word): word is string =>
                typeof word === "string" && /^[a-z]{2,45}$/.test(word),
            ),
          ),
        ].slice(0, limit)
      : [];
  try {
    const value = JSON.parse(raw);
    const historyEnabled = value.historyEnabled === true;
    return {
      favorites: clean(value.favorites, favoriteLimit),
      historyEnabled,
      recent: historyEnabled ? clean(value.recent, recentLimit) : [],
    };
  } catch {
    return empty;
  }
}

export function recordVisit(state: WordLibrary, words: string[]) {
  if (!state.historyEnabled) return;
  state.recent = [...new Set([...words, ...state.recent])].slice(
    0,
    recentLimit,
  );
}
