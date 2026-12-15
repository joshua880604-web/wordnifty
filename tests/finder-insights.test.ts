import { describe, expect, it } from "vitest";
import { Dictionary } from "../src/lib/dictionary";
import type { Filters } from "../src/lib/filters";
import { wordFinder } from "../src/lib/word-finder";
import {
  compareMatches,
  explainMatch,
  finderAlternatives,
} from "../src/lib/finder-insights";

const dict = new Dictionary([
  "cab",
  "apple",
  "ample",
  "chase",
  "cease",
  "crane",
  "crone",
  "crime",
  "cycle",
  "queue",
  "baker",
  "cable",
  "crwth",
  "crypt",
  "happy",
  "abacus",
  "cables",
]);
const five = { min: 5, max: 5 };

describe("zero-result alternatives", () => {
  it("isolates each wrong slot and skips words with multiple mismatches", () => {
    const choices = finderAlternatives(dict, "C*A?E", {
      ...five,
      excludes: "AR",
    });
    expect(choices.positions).toEqual([{ index: 2, count: 1 }]);
    expect(choices.counts).toEqual({ letters: 2, excludes: 3 });
  });
  it("does not extrapolate from cached lengths or offer a new order over another clue", () => {
    const choices = finderAlternatives(dict, "A??LE", {
      contains: "ZZ",
      sequence: "PP",
    });
    expect(choices.counts.letters).toBeUndefined();
    expect(choices.counts.contains).toBe(1);
    expect(choices.anyOrder).toBeUndefined();
  });
  it("preserves letter multiplicity in order changes", () => {
    const choices = finderAlternatives(dict, "", { ...five, sequence: "EEU" });
    expect(choices.anyOrder).toBe(1);
    expect(choices.counts.sequence).toBe(dict.byLength.get(5)!.length);
  });
  const cases: [string, Filters][] = [
    ["C?A?E", { ...five, excludes: "A" }],
    ["C??E?", { ...five, sequence: "ZZ" }],
    ["", { ...five, starts: "C", ends: "E", contains: "EE", unique: true }],
    ["", { ...five, vowels: 0, excludeY: true, starts: "CRY" }],
    ["", { ...five, vowels: 3, vowelMode: "distinct", sequence: "UEU" }],
    ["", { contains: "PP", excludes: "P" }],
    ["??A??", { ...five, sequence: "EC" }],
    ["Z????", { ...five, contains: "E" }],
  ];
  it.each(cases)(
    "agrees with rerunning the search for %s %j",
    (pattern, filters) => {
      expect(wordFinder(dict, pattern, filters)).toEqual([]);
      const result = finderAlternatives(dict, pattern, filters);
      for (const [field, n] of Object.entries(result.counts)) {
        const change = field === "letters" ? "" : pattern;
        const f =
          field === "letters" ? filters : { ...filters, [field]: undefined };
        expect(n).toBe(wordFinder(dict, change, f).length);
      }
      const positions = [];
      for (const [i, letter] of [...pattern].entries()) {
        if (letter === "?") continue;
        const next = pattern.slice(0, i) + "?" + pattern.slice(i + 1);
        const count = wordFinder(dict, next, filters).length;
        if (count) positions.push({ index: i, count });
      }
      expect(result.positions).toEqual(
        positions.sort((a, b) => a.count - b.count),
      );
      if (result.anyOrder !== undefined)
        expect(result.anyOrder).toBe(
          wordFinder(dict, pattern, {
            ...filters,
            sequence: undefined,
            contains: filters.sequence,
          }).length,
        );
    },
  );
});

describe("word comparison and explanations", () => {
  it("explains every matching letter and the correct vowel measure", () => {
    expect(
      explainMatch("queue", "Q*E??", {
        contains: "EE",
        sequence: "UEU",
        vowels: 2,
        vowelMode: "distinct",
        excludes: "Y",
        excludeY: true,
      }),
    ).toEqual([
      "5 letters · Q at 1 · E at 3",
      "E in positions 3, 5",
      "UEU together at positions 2–4",
      "No Y",
      "2 different vowel letters (AEIOU)",
    ]);
  });
  it("distinguishes single-word letters, duplicates and same positions", () => {
    const result = compareMatches(["chase", "cease", "chafe"]);
    expect(result.positions).toEqual([true, false, true, false, true]);
    expect(result.shared).toEqual(["c", "a", "e"]);
    expect(result.rows[1]).toMatchObject({
      repeated: ["e"],
      vowels: 3,
      kinds: 2,
      only: [],
    });
    expect(result.rows[2].only).toEqual(["f"]);
  });
  it("compares unequal lengths without treating a missing tile as a match", () => {
    expect(compareMatches(["cab", "cables"]).positions).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
    ]);
  });
});
