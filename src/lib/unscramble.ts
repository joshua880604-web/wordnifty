import { Dictionary, type TrieNode } from "./dictionary";
import {
  letters,
  matches,
  sortWords,
  validateFilters,
  type Filters,
} from "./filters";

export function unscramble(
  dictionary: Dictionary,
  input: string,
  filters: Filters = {},
): string[] {
  const normalized = validateFilters(filters);
  const found: string[] = [];
  visitRack(dictionary, input, normalized, (word) => {
    if (matches(word, normalized)) found.push(word);
  });
  return sortWords(found, normalized.sort);
}

// Only letter filters reuse exactly the lengths loaded for this search.
export function rackFilterCounts(dictionary: Dictionary, input: string, filters: Filters) {
  const normalized = validateFilters(filters);
  const fields = (["starts", "ends", "contains", "excludes"] as const)
    .filter((field) => normalized[field]);
  const totals: Record<string, number> = {};
  if (!fields.length) return totals;
  const checks = fields.map((field) => {
    totals[field] = 0;
    return { field, relaxed: { ...normalized, [field]: "" } };
  });
  visitRack(dictionary, input, normalized, (word) => {
    for (const { field, relaxed } of checks)
      if (matches(word, relaxed)) totals[field]++;
  });
  return totals;
}

function visitRack(
  dictionary: Dictionary,
  input: string,
  normalized: Filters,
  onWord: (word: string) => void,
) {
  const rack = letters(input, true);
  if (!rack) return;
  if (rack.length > 20)
    throw new Error("Enter up to 20 letters, including blanks.");
  const wildcards = [...rack].filter(
    (letter) => letter === "?" || letter === "*",
  ).length;
  if (wildcards > 2) throw new Error("Use at most two blank tiles.");
  const counts = new Map<string, number>();
  for (const letter of rack.replace(/[?*]/g, ""))
    counts.set(letter, (counts.get(letter) ?? 0) + 1);
  function visit(node: TrieNode, blanks: number) {
    if (node.word) onWord(node.word);
    for (const [letter, child] of node.children) {
      const count = counts.get(letter) ?? 0;
      if (count) {
        counts.set(letter, count - 1);
        visit(child, blanks);
        counts.set(letter, count);
      } else if (blanks) visit(child, blanks - 1);
    }
  }
  for (
    let length = normalized.min ?? 2;
    length <= Math.min(rack.length, normalized.max ?? 20);
    length++
  ) {
    if (normalized.useAll && length !== rack.length) continue;
    visit(dictionary.trie(length), wildcards);
  }
}
