import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import wordListPath from "word-list";
import { Dictionary } from "../src/lib/dictionary";
import { unscramble } from "../src/lib/unscramble";
import { anagram } from "../src/lib/anagram";
import { wordFinder } from "../src/lib/word-finder";
import {
  fiveLetterHelper,
  scoreGuess,
  type Round,
} from "../src/lib/five-letter-helper";

const dictionary = new Dictionary([
  "act",
  "cat",
  "at",
  "tac",
  "cot",
  "cut",
  "book",
  "boo",
  "boot",
  "books",
  "listen",
  "silent",
  "enlist",
  "tinsel",
  "inlets",
  "apple",
  "ample",
  "addle",
  "allee",
  "eerie",
  "bobby",
  "abbey",
  "baker",
  "table",
  "cable",
  "jazz",
  "banana",
  "cab",
  "abba",
]);

describe("Word Unscrambler", () => {
  it("finds rearrangements and shorter words", () => {
    expect(unscramble(dictionary, "T A C")).toEqual([
      "act",
      "cat",
      "tac",
      "at",
    ]);
  });
  it("respects repeated tiles", () => {
    expect(unscramble(dictionary, "BOOK")).toEqual(["book", "boo"]);
    expect(unscramble(dictionary, "BOK")).not.toContain("book");
  });
  it.each(["?", "*"])("uses %s as one blank", (blank) => {
    expect(unscramble(dictionary, `CT${blank}`, { min: 3 })).toEqual([
      "act",
      "cat",
      "cot",
      "cut",
      "tac",
    ]);
  });
  it("handles two blanks without duplicating results", () => {
    const words = unscramble(dictionary, "B??K");
    expect(words).toContain("book");
    expect(new Set(words).size).toBe(words.length);
  });
  it("combines length, prefix, suffix, and contains filters", () => {
    expect(
      unscramble(dictionary, "TAC", {
        min: 3,
        max: 3,
        starts: "C",
        ends: "T",
        contains: "A",
      }),
    ).toEqual(["cat"]);
  });
  it("sorts alphabetically when requested", () => {
    expect(unscramble(dictionary, "TAC", { sort: "alpha" })).toEqual([
      "act",
      "at",
      "cat",
      "tac",
    ]);
  });
  it.each(["", "   "])("returns no words for empty input", (input) => {
    expect(unscramble(dictionary, input)).toEqual([]);
  });
  it.each(["123", "CAFÉ", "A-B"])("rejects invalid input %s", (input) => {
    expect(() => unscramble(dictionary, input)).toThrow();
  });
  it("enforces bounds on rack size and blanks", () => {
    expect(() => unscramble(dictionary, "A".repeat(21))).toThrow();
    expect(() => unscramble(dictionary, "???")).toThrow();
  });
  it("rejects conflicting and fractional lengths", () => {
    expect(() => unscramble(dictionary, "cat", { min: 4, max: 3 })).toThrow();
    expect(() => unscramble(dictionary, "cat", { min: 2.5 })).toThrow();
  });
});

describe("Anagram Solver", () => {
  it("uses every letter, including repeats, without additions", () => {
    expect(anagram(dictionary, "LISTEN")).toEqual([
      "enlist",
      "inlets",
      "listen",
      "silent",
      "tinsel",
    ]);
    expect(anagram(dictionary, "BOOK")).toEqual(["book"]);
    expect(anagram(dictionary, "BOOOK")).toEqual([]);
  });
  it("ignores spaces and normalizes case", () => {
    expect(anagram(dictionary, "L i S t E n")).toContain("silent");
  });
  it("handles empty and impossible queries", () => {
    expect(anagram(dictionary, "")).toEqual([]);
    expect(anagram(dictionary, "zzzz")).toEqual([]);
  });
  it.each(["A?", "a-b", "é", "A".repeat(21)])(
    "rejects unsupported input",
    (input) => {
      expect(() => anagram(dictionary, input)).toThrow();
    },
  );
});

describe("Word Finder", () => {
  it("matches unknown positions", () => {
    expect(wordFinder(dictionary, "C?T")).toEqual(["cat", "cot", "cut"]);
    expect(wordFinder(dictionary, "C*T")).toEqual(["cat", "cot", "cut"]);
  });
  it("combines independent filters", () => {
    expect(
      wordFinder(dictionary, "???", {
        min: 3,
        max: 3,
        starts: "c",
        ends: "t",
        excludes: "ou",
      }),
    ).toEqual(["cat"]);
  });
  it("supports filters without a pattern and counts repeated required letters", () => {
    expect(
      wordFinder(dictionary, "", { contains: "oo", min: 3, max: 4 }),
    ).toEqual(["book", "boot", "boo"]);
  });
  it("distinguishes unordered letters and consecutive fragments", () => {
    expect(
      wordFinder(dictionary, "", { min: 5, max: 5, contains: "ab" }),
    ).toEqual(["abbey", "baker", "cable", "table"]);
    expect(
      wordFinder(dictionary, "", { min: 5, max: 5, sequence: "ab" }),
    ).toEqual(["abbey", "cable", "table"]);
  });
  it("applies a fixed middle position", () => {
    expect(wordFinder(dictionary, "??B??")).toEqual([
      "abbey",
      "bobby",
      "cable",
      "table",
    ]);
  });
  it("returns no results for an unconstrained empty search", () => {
    expect(wordFinder(dictionary, "")).toEqual([]);
  });
  it("rejects conflicting pattern length and invalid filters", () => {
    expect(() => wordFinder(dictionary, "C?T", { min: 5, max: 5 })).toThrow();
    expect(() => wordFinder(dictionary, "C-T")).toThrow();
    expect(() => wordFinder(dictionary, "", { contains: "1" })).toThrow();
  });
});

describe("Five-Letter Word Helper", () => {
  it("scores greens before counting yellow and gray copies", () => {
    expect(scoreGuess("apple", "allee")).toEqual([
      "green",
      "yellow",
      "gray",
      "gray",
      "green",
    ]);
    expect(scoreGuess("abbey", "bobby")).toEqual([
      "yellow",
      "gray",
      "green",
      "gray",
      "green",
    ]);
    expect(scoreGuess("apple", "eerie")).toEqual([
      "gray",
      "gray",
      "gray",
      "gray",
      "green",
    ]);
  });
  it("matches the exact feedback and repeated-letter maximum", () => {
    const rounds: Round[] = [
      {
        guess: "allee",
        feedback: ["green", "yellow", "gray", "gray", "green"],
      },
    ];
    expect(fiveLetterHelper(dictionary, rounds)).toEqual([
      "addle",
      "ample",
      "apple",
    ]);
  });
  it("combines multiple rounds", () => {
    const rounds: Round[] = [
      {
        guess: "allee",
        feedback: ["green", "yellow", "gray", "gray", "green"],
      },
      {
        guess: "apple",
        feedback: ["green", "green", "green", "green", "green"],
      },
    ];
    expect(fiveLetterHelper(dictionary, rounds)).toEqual(["apple"]);
  });
  it("returns no matches for conflicting rounds", () => {
    expect(
      fiveLetterHelper(dictionary, [
        {
          guess: "apple",
          feedback: ["green", "green", "green", "green", "green"],
        },
        { guess: "apple", feedback: ["gray", "gray", "gray", "gray", "gray"] },
      ]),
    ).toEqual([]);
  });
  it("handles no rounds and invalid guesses", () => {
    expect(fiveLetterHelper(dictionary, [])).toEqual([]);
    expect(() =>
      fiveLetterHelper(dictionary, [
        { guess: "cat", feedback: ["gray", "gray", "gray"] },
      ]),
    ).toThrow();
  });
});

describe("Shared source and indexes", () => {
  it("keeps position columns and letter lookups independent, including cached misses", () => {
    const local = new Dictionary(["apple", "ample", "abbey", "bobby", "eerie"]);
    expect([...local.atPosition(5, 0, "a")]).toEqual([
      "abbey",
      "ample",
      "apple",
    ]);
    expect([...local.atPosition(5, 4, "e")]).toEqual([
      "ample",
      "apple",
      "eerie",
    ]);
    expect([...local.withLetter(5, "b")]).toEqual(["abbey", "bobby"]);
    expect([...local.withLetter(5, "e")]).toEqual([
      "abbey",
      "ample",
      "apple",
      "eerie",
    ]);
    expect([...local.withLetter(5, "z")]).toEqual([]);
    expect([...local.withLetter(5, "")]).toEqual([]);
    expect([...local.withLetter(5, "ab")]).toEqual([]);
    local.add(5, ["zebra"]);
    expect([...local.withLetter(5, "z")]).toEqual(["zebra"]);
    expect([...local.atPosition(5, 0, "z")]).toEqual(["zebra"]);
    expect([...local.atPosition(5, 4, "e")]).toEqual([]);
  });
  it("rebuilds indexes after a length bucket is refreshed", () => {
    const local = new Dictionary(["cat"]);
    expect(anagram(local, "tac")).toEqual(["cat"]);
    expect(wordFinder(local, "c??")).toEqual(["cat"]);
    expect(wordFinder(local, "", { contains: "a" })).toEqual(["cat"]);
    expect(unscramble(local, "tac")).toEqual(["cat"]);
    local.add(3, ["act"]);
    expect(anagram(local, "tac")).toEqual(["act"]);
    expect(wordFinder(local, "c??")).toEqual([]);
    expect(wordFinder(local, "", { contains: "a" })).toEqual(["act"]);
    expect(unscramble(local, "tac")).toEqual(["act"]);
  });
  it("uses the complete licensed source for representative real searches", () => {
    const words = readFileSync(wordListPath, "utf8").trim().split("\n");
    expect(words.length).toBeGreaterThan(270000);
    const full = new Dictionary(words);
    expect(anagram(full, "LISTEN")).toEqual(
      expect.arrayContaining(["silent", "enlist", "tinsel"]),
    );
    expect(unscramble(full, "TAC")).toEqual(
      expect.arrayContaining(["act", "cat"]),
    );
    expect(wordFinder(full, "C?T")).toEqual(
      expect.arrayContaining(["cat", "cot", "cut"]),
    );
    expect(
      fiveLetterHelper(full, [
        {
          guess: "apple",
          feedback: ["green", "green", "green", "green", "green"],
        },
      ]),
    ).toEqual(["apple"]);
  });
});
