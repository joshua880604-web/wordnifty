import { describe, expect, it } from "vitest";
import { Dictionary } from "../src/lib/dictionary";
import {
  pairDiagnosis,
  prepareTwoWordSearch,
  twoWordAnagrams,
  TWO_WORD_RESULT_LIMIT,
} from "../src/lib/two-word-anagrams";

const entries = [
  "rail",
  "safety",
  "fairy",
  "tales",
  "stale",
  "steal",
  "rails",
  "safe",
  "cat",
  "act",
  "tac",
  "dog",
  "god",
  "at",
  "go",
  "rail",
];
const dictionary = new Dictionary(entries);
const signature = (text: string) =>
  [...text.toLowerCase().replace(/\s/g, "")].sort().join("");

describe("Exact two-word anagrams", () => {
  it("uses all input letters across exactly two dictionary entries", () => {
    const found = twoWordAnagrams(dictionary, "Rail Safety");
    expect(found.words).toContain("fairy tales");
    expect(found.words).toContain("rail safety");
    expect(found.truncated).toBe(false);
    for (const pair of found.words) {
      expect(pair.split(" ")).toHaveLength(2);
      expect(signature(pair)).toBe(signature("rail safety"));
    }
  });
  it("enforces both word lengths", () => {
    expect(
      twoWordAnagrams(dictionary, "rail safety", {
        minWordLength: 5,
        maxWordLength: 5,
      }).words,
    ).toEqual(["fairy stale", "fairy steal", "fairy tales"]);
    expect(
      twoWordAnagrams(dictionary, "at go", {
        minWordLength: 2,
        maxWordLength: 2,
      }).words,
    ).toEqual(["at go"]);
  });
  it("lists an unordered pair once while allowing a word twice when copies exist", () => {
    const found = twoWordAnagrams(dictionary, "CATCAT").words;
    expect(found).toEqual([
      "act act",
      "act cat",
      "act tac",
      "cat cat",
      "cat tac",
      "tac tac",
    ]);
    expect(new Set(found).size).toBe(found.length);
    expect(twoWordAnagrams(dictionary, "CATDOG").words).not.toContain(
      "cat cat",
    );
  });
  it("requires complete dictionary words and preserves all possible partners", () => {
    expect(
      twoWordAnagrams(dictionary, "rail safety", { requiredWord: " FAIRY " })
        .words,
    ).toEqual(["fairy stale", "fairy steal", "fairy tales"]);
    expect(
      twoWordAnagrams(dictionary, "rail safety", { requiredWord: "fair" })
        .words,
    ).toEqual([]);
  });
  it("excludes whole words, not substrings", () => {
    expect(
      twoWordAnagrams(dictionary, "rail safety", {
        requiredWord: "fairy",
        excludedWords: "TALES, stale",
      }).words,
    ).toEqual(["fairy steal"]);
    expect(
      twoWordAnagrams(dictionary, "rails safe", { excludedWords: "rail" })
        .words,
    ).toContain("rails safe");
  });
  it("matches an independent all-pairs oracle for complete small searches", () => {
    const words = [...new Set(entries)].sort();
    for (const input of [
      "rail safety",
      "catdog",
      "catcat",
      "rails safe",
      "zzzzzz",
    ]) {
      const expected: string[] = [];
      for (let i = 0; i < words.length; i++)
        for (let j = i; j < words.length; j++)
          if (
            words[i].length >= 3 &&
            words[j].length >= 3 &&
            signature(words[i] + words[j]) === signature(input)
          )
            expected.push(`${words[i]} ${words[j]}`);
      expect(twoWordAnagrams(dictionary, input)).toEqual({
        words: expected.sort(),
        truncated: false,
      });
    }
  });
  it("returns no partial or impossible-letter pairs", () => {
    expect(twoWordAnagrams(dictionary, "catdogx").words).toEqual([]);
    expect(twoWordAnagrams(dictionary, "zzzzzz").words).toEqual([]);
    expect(twoWordAnagrams(dictionary, "")).toEqual({
      words: [],
      truncated: false,
    });
  });
  it("limits output honestly and deterministically without reversed duplicates", () => {
    function permutations(s: string): string[] {
      return s
        ? [...s].flatMap((c, i) =>
            permutations(s.slice(0, i) + s.slice(i + 1)).map(
              (tail) => c + tail,
            ),
          )
        : [""];
    }
    const words = permutations("abcde");
    const a = twoWordAnagrams(new Dictionary(words), "abcdeabcde");
    const b = twoWordAnagrams(
      new Dictionary([...words].reverse()),
      "abcdeabcde",
    );
    expect(a).toEqual(b);
    expect(a.truncated).toBe(true);
    const late = "edcba edcba";
    const ranked = twoWordAnagrams(new Dictionary(words), "abcdeabcde", {}, {
      phrases: new Set([late]), sort: "common",
    });
    expect(ranked.words[0]).toBe(late);
    expect(ranked.words).toEqual([late, ...a.words.slice(0, -1)]);
    expect(a.words).toHaveLength(TWO_WORD_RESULT_LIMIT);
    expect(new Set(a.words).size).toBe(TWO_WORD_RESULT_LIMIT);
    expect(a.words.every((pair) => signature(pair) === "aabbccddee")).toBe(
      true,
    );
  });
});

describe("Two-word input and download planning", () => {
  it("loads only lengths that can form a complete pair", () => {
    expect(
      prepareTwoWordSearch("RAILSAFETY", { minWordLength: 5, maxWordLength: 5 })
        .lengths,
    ).toEqual([5]);
    expect(
      prepareTwoWordSearch("RAILSAFETY", { requiredWord: "FAIRY" }).lengths,
    ).toEqual([5]);
    expect(prepareTwoWordSearch("RAILSAFETY").lengths).toEqual([3, 4, 5, 6, 7]);
  });
  it.each(["A?", "a-b", "é", "a".repeat(21)])(
    "rejects unsupported input %s",
    (input) => {
      expect(() => twoWordAnagrams(dictionary, input)).toThrow();
    },
  );
  it("explains word-count and length constraints", () => {
    expect(() => prepareTwoWordSearch("ATGO")).toThrow("at least 6 letters");
    expect(() =>
      prepareTwoWordSearch("RAILSAFETY", { maxWordLength: 4 }),
    ).toThrow("cannot use all 10");
    expect(() =>
      prepareTwoWordSearch("RAILSAFETY", { minWordLength: 4.5 }),
    ).toThrow("whole number");
    expect(() =>
      prepareTwoWordSearch("RAILSAFETY", {
        minWordLength: 5,
        maxWordLength: 4,
      }),
    ).toThrow("must not exceed");
  });
  it("validates required-word counts and contradictory exclusions", () => {
    expect(() =>
      prepareTwoWordSearch("RAILSAFETY", { requiredWord: "FAIRYY" }),
    ).toThrow("extra copies");
    expect(() =>
      prepareTwoWordSearch("RAILSAFETY", { requiredWord: "fairy tales" }),
    ).toThrow("one complete word");
    expect(() =>
      prepareTwoWordSearch("RAILSAFETY", {
        requiredWord: "fairy",
        excludedWords: "FAIRY",
      }),
    ).toThrow("also excluded");
    expect(() =>
      prepareTwoWordSearch("RAILSAFETY", { excludedWords: "cat;dog" }),
    ).toThrow("spaces or commas");
  });
});

describe("dictionary phrases and partner diagnosis", () => {
  const dictionary = new Dictionary(["ice", "cream", "came", "rice", "cat", "dog", "god"]);
  it("keeps one source-ordered pair, even when both orders are listed", () => {
    const phrases = new Set(["ice cream"]);
    const scores = new Map([["came", 700], ["rice", 600]]);
    const search = () => twoWordAnagrams(dictionary, "CREAM ICE", {}, { sort: "common", phrases, scores }).words;
    expect(search()).toEqual(["ice cream", "came rice"]);
    phrases.add("cream ice");
    expect(search()).toEqual(["cream ice", "came rice"]);
    expect(twoWordAnagrams(dictionary, "CREAM ICE", {}, { sort: "length", phrases }).words)
      .toEqual(["came rice", "cream ice"]);
  });
  it("distinguishes a missing headword, impossible partner and exclusions", () => {
    const requiredWord = "CAT";
    expect(pairDiagnosis(dictionary, prepareTwoWordSearch("catqqq", { requiredWord }))).toContain("leaves QQQ");
    expect(pairDiagnosis(dictionary, prepareTwoWordSearch("catqqq", { requiredWord: "QQQ" }))).toContain("absent");
    expect(pairDiagnosis(dictionary, prepareTwoWordSearch("catdog", { requiredWord, excludedWords: "GOD DOG" })))
      .toContain("DOG, GOD");
    expect(() => prepareTwoWordSearch("CATDOG", { requiredWord: "TAT" })).toThrow("T × 1");
  });
});
