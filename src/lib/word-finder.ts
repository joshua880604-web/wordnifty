import { Dictionary } from "./dictionary";
import {
  letters,
  matches,
  sortWords,
  validateFilters,
  type Filters,
} from "./filters";

export function wordFinder(
  dictionary: Dictionary,
  pattern: string,
  filters: Filters = {},
): string[] {
  const value = letters(pattern, true).replace(/\*/g, "?");
  const normalized = validateFilters(filters);
  if (value.length > 45)
    throw new Error("Patterns can contain up to 45 positions.");
  if (
    value &&
    ((normalized.min && value.length < normalized.min) ||
      (normalized.max && value.length > normalized.max))
  ) {
    throw new Error("Pattern length must agree with the selected word length.");
  }
  if (
    !value &&
    !normalized.min &&
    !normalized.max &&
    !normalized.starts &&
    !normalized.ends &&
    !normalized.contains &&
    !normalized.excludes &&
    !normalized.sequence &&
    !normalized.unique &&
    normalized.vowels === undefined &&
    !normalized.excludeY
  )
    return [];
  const found: string[] = [];
  for (const [length, words] of dictionary.byLength) {
    if (value && length !== value.length) continue;
    if (length < (normalized.min ?? 2) || length > (normalized.max ?? 45))
      continue;
    const postings: Set<string>[] = [];
    for (let i = 0; i < length; i++) {
      if (value[i] && value[i] !== "?")
        postings.push(dictionary.atPosition(length, i, value[i]));
      if (normalized.starts?.[i])
        postings.push(dictionary.atPosition(length, i, normalized.starts[i]));
      const suffixPosition = i - (length - (normalized.ends?.length ?? 0));
      if (suffixPosition >= 0 && normalized.ends?.[suffixPosition])
        postings.push(
          dictionary.atPosition(length, i, normalized.ends[suffixPosition]),
        );
    }
    for (const letter of new Set(normalized.contains ?? ""))
      postings.push(dictionary.withLetter(length, letter));
    for (const letter of new Set(normalized.sequence ?? ""))
      postings.push(dictionary.withLetter(length, letter));
    postings.sort((a, b) => a.size - b.size);
    const candidates = postings.length ? postings[0] : words;
    for (const word of candidates) {
      if (
        postings.every((posting) => posting.has(word)) &&
        matches(word, normalized)
      )
        found.push(word);
    }
  }
  return sortWords(found, normalized.sort);
}
