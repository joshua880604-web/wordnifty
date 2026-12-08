import { countVowels, type VowelMode } from "./vowels";

export interface Filters {
  min?: number;
  max?: number;
  starts?: string;
  ends?: string;
  contains?: string;
  excludes?: string;
  sequence?: string;
  unique?: boolean;
  vowels?: number;
  vowelMode?: VowelMode;
  excludeY?: boolean;
  useAll?: boolean;
  sort?: "length" | "alpha" | "common";
}

export function letters(value = "", wildcards = false): string {
  const normalized = value.replace(/\s/g, "").toLowerCase();
  if (!(wildcards ? /^[a-z?*]*$/ : /^[a-z]*$/).test(normalized)) {
    throw new Error(
      wildcards
        ? "Use English letters and ? or * for a blank."
        : "Use English letters A–Z only.",
    );
  }
  return normalized;
}

export function validateFilters(filters: Filters): Filters {
  const normalized = { ...filters };
  for (const key of [
    "starts",
    "ends",
    "contains",
    "excludes",
    "sequence",
  ] as const)
    normalized[key] = letters(filters[key]);
  for (const value of [filters.min, filters.max]) {
    if (
      value !== undefined &&
      (!Number.isInteger(value) || value < 2 || value > 45)
    ) {
      throw new Error("Word lengths must be whole numbers from 2 to 45.");
    }
  }
  if ((filters.min ?? 2) > (filters.max ?? 45))
    throw new Error("Minimum length must be no greater than maximum length.");
  if (
    filters.vowelMode !== undefined &&
    !["occurrences", "distinct"].includes(filters.vowelMode)
  )
    throw new Error("Choose total vowel occurrences or different vowel letters.");
  if (
    filters.vowels !== undefined &&
    (!Number.isInteger(filters.vowels) ||
      filters.vowels < 0 ||
      filters.vowels > (filters.vowelMode === "distinct" ? 5 : 45))
  )
    throw new Error(
      filters.vowelMode === "distinct"
        ? "Different vowel counts must be whole numbers from 0 to 5."
        : "Vowel counts must be whole numbers from 0 to 45.",
    );
  return normalized;
}

export function matches(word: string, filters: Filters): boolean {
  if (word.length < (filters.min ?? 2) || word.length > (filters.max ?? 45))
    return false;
  if (filters.starts && !word.startsWith(filters.starts)) return false;
  if (filters.ends && !word.endsWith(filters.ends)) return false;
  if (filters.sequence && !word.includes(filters.sequence)) return false;
  if (filters.unique && new Set(word).size !== word.length) return false;
  if (filters.excludeY && word.includes("y")) return false;
  if (
    filters.vowels !== undefined &&
    countVowels(word, filters.vowelMode) !== filters.vowels
  )
    return false;
  if (
    filters.excludes &&
    [...filters.excludes].some((letter) => word.includes(letter))
  )
    return false;
  const counts = new Map<string, number>();
  for (const letter of filters.contains ?? "")
    counts.set(letter, (counts.get(letter) ?? 0) + 1);
  return [...counts].every(
    ([letter, count]) =>
      [...word].filter((value) => value === letter).length >= count,
  );
}

export function sortWords(
  words: string[],
  order: Filters["sort"] = "length",
): string[] {
  return words.sort(
    (a, b) =>
      (order === "length" ? b.length - a.length : 0) || a.localeCompare(b),
  );
}
