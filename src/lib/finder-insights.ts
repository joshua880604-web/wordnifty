import type { Dictionary } from "./dictionary";
import { letters, matches, validateFilters, type Filters } from "./filters";
import { countVowels } from "./vowels";

// Count one-change alternatives within the same loaded lengths. A word that
// fails two clues cannot be rescued by dropping just one of them.
const fields = [
  "starts",
  "ends",
  "sequence",
  "excludes",
  "excludeY",
  "unique",
  "vowels",
  "contains",
] as const;
type Key = (typeof fields)[number];
export type FinderAlternatives = {
  counts: Partial<Record<Key | "letters", number>>;
  positions: { index: number; count: number }[];
  anyOrder?: number;
};

export function finderAlternatives(
  dictionary: Dictionary,
  pattern: string,
  filters: Filters,
): FinderAlternatives {
  const mask = letters(pattern, true).replaceAll("*", "?");
  const f = validateFilters(filters);
  const active = fields.filter((k) =>
    k === "vowels" ? f.vowels !== undefined : !!f[k],
  );
  const counts: FinderAlternatives["counts"] = {};
  const canDropPattern =
    !!mask && f.min === mask.length && f.max === mask.length;
  if (canDropPattern) counts.letters = 0;
  if (mask || f.min || f.max || active.length > 1) {
    for (const field of active) counts[field] = 0;
  }
  const fixed = [...mask].flatMap((c, i) => (c === "?" ? [] : [i]));
  const slots = Array<number>(mask.length).fill(0);
  const tests = active.map((key) => ({
    key,
    filter: { [key]: f[key], vowelMode: f.vowelMode } as Filters,
  }));
  const unordered =
    f.sequence && f.sequence.length > 1 && !f.contains
      ? { contains: f.sequence }
      : undefined;
  let anyOrder = 0;
  if (fixed.length || Object.keys(counts).length || unordered) {
    for (const [length, words] of dictionary.byLength) {
      if (
        (mask && mask.length !== length) ||
        length < (f.min ?? 2) ||
        length > (f.max ?? 45)
      )
        continue;
      word: for (const word of words) {
        let differences = 0;
        let wrong = -1;
        for (const i of fixed) {
          if (mask[i] === word[i]) continue;
          differences++;
          if (differences > 1 && !canDropPattern) continue word;
          wrong = i;
        }
        if (differences) {
          if (matches(word, f)) {
            if (differences === 1) slots[wrong]++;
            if (canDropPattern) counts.letters!++;
          }
          continue;
        }
        let missed: Key | undefined;
        for (const { key, filter } of tests) {
          if (matches(word, filter)) continue;
          if (missed) continue word;
          missed = key;
        }
        if (missed && counts[missed] !== undefined) counts[missed]!++;
        if (missed === "sequence" && unordered && matches(word, unordered))
          anyOrder++;
      }
    }
  }
  const positions = fixed
    .filter((i) => slots[i])
    .map((index) => ({ index, count: slots[index] }))
    .sort((a, b) => a.count - b.count);
  return { counts, positions, anyOrder: unordered ? anyOrder : undefined };
}

function positionsOf(word: string, letter: string) {
  return [...word].flatMap((c, i) => (c === letter ? [i + 1] : []));
}

export function explainMatch(word: string, pattern: string, filters: Filters) {
  const mask = letters(pattern, true).replaceAll("*", "?");
  const f = validateFilters(filters);
  const reasons: string[] = [];
  const fixed = [...mask].flatMap((c, i) =>
    c === "?" ? [] : [c.toUpperCase() + " at " + (i + 1)],
  );
  if (mask || f.min)
    reasons.push([word.length + " letters", ...fixed].join(" · "));
  if (f.starts) reasons.push("Starts with " + f.starts.toUpperCase());
  if (f.ends) reasons.push("Ends with " + f.ends.toUpperCase());
  for (const letter of new Set(f.contains)) {
    const at = positionsOf(word, letter);
    reasons.push(
      letter.toUpperCase() +
        " in " +
        (at.length === 1 ? "position " : "positions ") +
        at.join(", "),
    );
  }
  if (f.sequence) {
    const start = word.indexOf(f.sequence) + 1;
    reasons.push(
      f.sequence.toUpperCase() +
        (f.sequence.length === 1
          ? " at position " + start
          : " together at positions " +
            start +
            "–" +
            (start + f.sequence.length - 1)),
    );
  }
  const absent = new Set((f.excludes || "") + (f.excludeY ? "y" : ""));
  if (absent.size) reasons.push("No " + [...absent].join(", ").toUpperCase());
  if (f.unique) reasons.push("Every letter appears once");
  if (f.vowels !== undefined) {
    const kind =
      f.vowelMode === "distinct"
        ? "different vowel letter"
        : "vowel occurrence";
    const n = countVowels(word, f.vowelMode);
    reasons.push(n + " " + kind + (n === 1 ? "" : "s") + " (AEIOU)");
  }
  return reasons;
}

export function compareMatches(words: string[]) {
  const longest = Math.max(...words.map((w) => w.length));
  const shared = [...new Set(words[0])].filter((c) =>
    words.every((w) => w.includes(c)),
  );
  return {
    shared,
    positions: Array.from({ length: longest }, (_, i) =>
      words.every((w) => w[i] === words[0][i]),
    ),
    rows: words.map((word, i) => {
      const distinct = [...new Set(word)];
      return {
        word,
        vowels: countVowels(word),
        kinds: countVowels(word, "distinct"),
        only: distinct.filter((c) =>
          words.every((w, j) => i === j || !w.includes(c)),
        ),
        repeated: distinct.filter((c) => positionsOf(word, c).length > 1),
      };
    }),
  };
}
