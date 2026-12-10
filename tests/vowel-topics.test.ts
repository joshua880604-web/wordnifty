import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import wordListPath from "word-list";
import { Dictionary } from "../src/lib/dictionary";
import { wordFinder } from "../src/lib/word-finder";
import { countVowels } from "../src/lib/vowels";
import { inspectFinderClues } from "../src/lib/finder-clues";
import { readProgress, encodeProgress } from "../src/lib/progress";
import { collectionSearches } from "../src/data/collection-searches";
import { fiveLetterTopics } from "../src/data/five-letter-topics";
import type { Filters } from "../src/lib/filters";

const words = [...new Set(readFileSync(wordListPath, "utf8").split(/\r?\n/).map((word) => word.trim().toLowerCase()).filter((word) => /^[a-z]{5}$/.test(word)))];
const dictionary = new Dictionary(words);
function independent(word: string, pattern = "", f: Filters = {}) {
  const vowelLetters = [...word].filter((letter) => /[aeiou]/.test(letter));
  return (!pattern || [...pattern.toLowerCase()].every((letter, i) => letter === "?" || word[i] === letter)) &&
    (!f.starts || word.startsWith(f.starts.toLowerCase())) &&
    (!f.ends || word.endsWith(f.ends.toLowerCase())) &&
    (!f.contains || [...f.contains.toLowerCase()].every((letter) => word.includes(letter))) &&
    (!f.excludes || ![...f.excludes.toLowerCase()].some((letter) => word.includes(letter))) &&
    (!f.excludeY || !word.includes("y")) &&
    (!f.unique || new Set(word).size === word.length) &&
    (f.vowels === undefined || (f.vowelMode === "distinct" ? new Set(vowelLetters).size : vowelLetters.length) === f.vowels);
}

describe("vowel and middle-letter topics", () => {
  it("distinguishes occurrences, kinds, and Y using independent examples", () => {
    expect(countVowels("QUEUE")).toBe(4);
    expect(countVowels("QUEUE", "distinct")).toBe(2);
    expect(countVowels("AUDIO", "distinct")).toBe(4);
    expect(countVowels("MYTHS")).toBe(0);
    expect(wordFinder(new Dictionary(["queue", "audio", "myths"]), "", { vowels: 0 })).toEqual(["myths"]);
    expect(wordFinder(dictionary, "", { min: 5, max: 5, vowels: 4, vowelMode: "distinct" })).not.toContain("queue");
  });
  it("rejects invalid counts instead of silently dropping them", () => {
    for (const vowels of [-1, 0.5, NaN, 46]) expect(() => wordFinder(dictionary, "", { vowels })).toThrow();
    expect(() => wordFinder(dictionary, "", { vowels: 6, vowelMode: "distinct" })).toThrow(/0 to 5/);
    expect(inspectFinderClues("C?T", { vowels: 4 }).conflicts).toContainEqual({ message: "A 3-letter word cannot contain 4 vowel occurrences.", fields: ["vowels"] });
  });
  for (const [filters, count] of [
    [{ vowels: 4 }, 28],
    [{ vowels: 4, vowelMode: "distinct" }, 9],
    [{ vowels: 0 }, 54],
    [{ vowels: 0, excludeY: true }, 5],
    [{ vowels: 5, vowelMode: "distinct" }, 0],
  ] as [Filters, number][]) {
    it(`complete dictionary set for ${JSON.stringify(filters)}`, () => {
      const found = wordFinder(dictionary, "", { ...filters, min: 5, max: 5 });
      expect(found.length).toBe(count);
      expect(new Set(found)).toEqual(new Set(words.filter((word) => independent(word, "", filters))));
    });
  }
  for (const topic of fiveLetterTopics) {
    it(`${topic.slug}: defaults and worked combinations match independent conditions`, () => {
      const found = wordFinder(dictionary, topic.pattern ?? "", { ...topic.filters, min: 5, max: 5 });
      expect(new Set(found)).toEqual(new Set(words.filter((word) => independent(word, topic.pattern, topic.filters))));
      for (const example of topic.examples) expect(found).toContain(example.toLowerCase());
      for (const id of topic.searches) {
        const example = collectionSearches.find((entry) => entry.id === id)!;
        const result = wordFinder(dictionary, example.input ?? "", example.filters);
        expect(new Set(result)).toEqual(new Set(words.filter((word) => independent(word, example.input, example.filters))));
        for (const word of example.words) expect(result).toContain(word.toLowerCase());
        if (topic.group !== "vowels") expect(result.every((word) => found.includes(word))).toBe(true);
      }
    });
  }
  it("does not mistake other middle fragments for A/E/I/O third", () => {
    expect(wordFinder(dictionary, "??I??").length).toBe(1022);
    expect(wordFinder(dictionary, "??A??").length).toBe(1219);
    expect(wordFinder(dictionary, "??I??")).not.toContain("width");
    expect(wordFinder(dictionary, "?IDT?")).toContain("width");
    expect(wordFinder(dictionary, "??A??")).not.toContain("carol");
    expect(wordFinder(dictionary, "?ARO?")).toContain("carol");
    const middleO = wordFinder(dictionary, "??O??");
    expect(middleO).toHaveLength(965);
    expect(middleO).toContain("chord");
    expect(middleO).not.toContain("worst");
    expect(middleO).not.toContain("motif");
    expect(wordFinder(dictionary, "?OTI?")).toContain("motif");
    const withE = wordFinder(dictionary, "??O??", { contains: "E" });
    expect(withE).toHaveLength(206);
    expect(withE).toContain("epoch");
    expect(withE).toContain("stone");
    expect(wordFinder(dictionary, "?OO??")).toHaveLength(210);
    expect(wordFinder(dictionary, "?OO??")).not.toContain("bloom");
    expect(wordFinder(dictionary, "??OO?")).toHaveLength(81);
    expect(wordFinder(dictionary, "??OO?")).not.toContain("boost");
    const middleE = wordFinder(dictionary, "??E??");
    expect(middleE).toHaveLength(861);
    expect(middleE).toContain("bread");
    expect(middleE).not.toContain("reach");
    expect(middleE).not.toContain("eerie");
    expect(wordFinder(dictionary, "??E?R", { ends: "R" })).toHaveLength(35);
    expect(wordFinder(dictionary, "?EE??")).toHaveLength(128);
    expect(wordFinder(dictionary, "?EE??")).toContain("geese");
    expect(wordFinder(dictionary, "?EE??")).not.toContain("sheep");
    expect(wordFinder(dictionary, "??EE?")).toHaveLength(109);
    expect(wordFinder(dictionary, "??EE?")).toContain("sheep");
    expect(wordFinder(dictionary, "??EE?")).not.toContain("geese");
  });
  it("retains the new options through local-progress encoding", () => {
    const state = { fields: { letters: "??I??", vowels: "0", vowelMode: "distinct", excludeY: true }, rounds: [] };
    expect(readProgress(encodeProgress(state))?.fields).toEqual(state.fields);
  });
  it("explains incompatible vowel and Y clues without rejecting valid repeats", () => {
    expect(inspectFinderClues("?????", { vowels: 0, ends: "E" }).conflicts).toContainEqual({ message: "Your letter clues require at least 1 vowel occurrence, but Vowel count is 0.", fields: ["vowels", "ends"] });
    expect(inspectFinderClues("??Y??", { vowels: 0, excludeY: true }).conflicts).toContainEqual({ message: "Y is both required and excluded.", fields: ["excludeY", "letters"] });
    expect(inspectFinderClues("QUEUE", { vowels: 2, vowelMode: "distinct", contains: "EE" }).conflicts).toEqual([]);
    expect(inspectFinderClues("QUEUE", { vowels: 4, contains: "EE" }).conflicts).toEqual([]);
  });
  it("does not suggest removing unrelated vowel options for a fixed-position conflict", () => {
    expect(inspectFinderClues("A?B", { sequence: "BA", vowels: 1, excludeY: true }).conflicts).toEqual([{ message: "The consecutive sequence does not fit your fixed positions.", fields: ["sequence", "letters"] }]);
  });
});
