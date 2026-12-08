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
  const rack = letters(input, true);
  const normalized = validateFilters(filters);
  if (!rack) return [];
  if (rack.length > 20)
    throw new Error("Enter up to 20 letters, including blanks.");
  const wildcards = [...rack].filter(
    (letter) => letter === "?" || letter === "*",
  ).length;
  if (wildcards > 2) throw new Error("Use at most two blank tiles.");
  const counts = new Map<string, number>();
  for (const letter of rack.replace(/[?*]/g, ""))
    counts.set(letter, (counts.get(letter) ?? 0) + 1);
  const found: string[] = [];
  function visit(node: TrieNode, blanks: number) {
    if (node.word && matches(node.word, normalized)) found.push(node.word);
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
  return sortWords(found, normalized.sort);
}
