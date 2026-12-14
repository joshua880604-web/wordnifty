import { describe, expect, it } from "vitest";
import { inspectFinderClues, thirdLetterEdit } from "../src/lib/finder-clues";
import { wordFinder } from "../src/lib/word-finder";
import { Dictionary } from "../src/lib/dictionary";

describe("Finder clue conflicts", () => {
  it("explains a length mismatch without treating it as a missing dictionary word", () => {
    const result = inspectFinderClues("C?T", { min: 5, max: 5 });
    expect(result.lengthMismatch).toBe(true);
    expect(result.conflicts[0].message).toContain("3 positions");
    expect(result.conflicts[0].fields).toEqual(["letters", "length"]);
  });
  it("identifies letters that are required and excluded", () => {
    const result = inspectFinderClues("C?A?E", { excludes: "AR" });
    expect(result.conflicts).toContainEqual({
      message: "These letters are both required and excluded: A.",
      fields: ["excludes", "letters"],
    });
  });
  it("detects two different letters fixed at the same position", () => {
    expect(
      inspectFinderClues("C?T", { starts: "B" }).conflicts[0].message,
    ).toBe("Position 1 requires both C and B.");
    expect(
      inspectFinderClues("???", { starts: "CA", ends: "AT" }).conflicts,
    ).toEqual([]);
  });
  it("counts overlapping requirements once and detects impossible counts", () => {
    expect(inspectFinderClues("A????", { contains: "AA" }).conflicts).toEqual(
      [],
    );
    expect(
      inspectFinderClues("AAA??", { contains: "BBCC" }).conflicts,
    ).toContainEqual({
      message:
        "Your clues require at least 7 letters, but the word has 5 positions.",
      fields: ["letters", "contains", "length"],
    });
  });
  it("distinguishes a repeated requirement from adjacent letters", () => {
    expect(
      inspectFinderClues("L?V?L", { unique: true }).conflicts[0].message,
    ).toContain("require a repeated letter");
    expect(
      inspectFinderClues("?????", { contains: "AA", unique: true }).conflicts[0]
        .fields,
    ).toContain("unique");
    expect(
      inspectFinderClues("?????", { starts: "C", contains: "AA", unique: true })
        .conflicts[0].fields,
    ).toEqual(["unique", "contains"]);
  });
  it("checks whether a consecutive fragment fits the fixed positions", () => {
    expect(
      inspectFinderClues("A?B", { sequence: "BA" }).conflicts,
    ).toContainEqual({
      message: "The consecutive sequence does not fit your fixed positions.",
      fields: ["sequence", "letters"],
    });
    expect(inspectFinderClues("?AB?", { sequence: "AB" }).conflicts).toEqual(
      [],
    );
  });
  it("never reports a conflict for independently constructed valid clues", () => {
    for (const word of [
      "cat",
      "cable",
      "level",
      "apple",
      "banana",
      "bobby",
      "sour",
      "queue",
    ]) {
      for (const pattern of [
        "",
        word,
        word[0] + "?".repeat(word.length - 2) + word.at(-1),
      ]) {
        const result = inspectFinderClues(pattern, {
          min: word.length,
          max: word.length,
          starts: word.slice(0, 2),
          ends: word.slice(-2),
          contains: word,
          sequence: word.slice(1, 3),
          unique: new Set(word).size === word.length,
        });
        expect(result.conflicts, `${word} / ${pattern}`).toEqual([]);
      }
    }
  });
  it("does not normalize unsupported symbols into different valid clues", () => {
    expect(() => inspectFinderClues("C-T", {})).toThrow();
    expect(inspectFinderClues(" C * T ", {}).pattern).toBe("c?t");
  });
});

describe("Finder without repeated letters", () => {
  const dictionary = new Dictionary([
    "cat",
    "cable",
    "crane",
    "apple",
    "level",
    "cabal",
  ]);
  it("filters every repeated letter, including non-adjacent repeats", () => {
    expect(wordFinder(dictionary, "", { unique: true })).toEqual([
      "cable",
      "crane",
      "cat",
    ]);
    expect(
      wordFinder(dictionary, "?????", { starts: "C", unique: true }),
    ).toEqual(["cable", "crane"]);
  });
  it("does not silently ignore repeated required letters", () => {
    expect(
      wordFinder(dictionary, "?????", { contains: "AA", unique: true }),
    ).toEqual([]);
    expect(
      wordFinder(dictionary, "?????", { contains: "AA", unique: false }),
    ).toEqual(["cabal"]);
  });
});

describe("third-letter edits", () => {
  it("recognizes a split AET clue while keeping the other positions", () => {
    expect(thirdLetterEdit("C*A??", { ends: "E T", contains: "CA" }, "a"))
      .toMatchObject({ pattern: "c????", ends: "et", contains: "ca" });
    expect(thirdLetterEdit("??AET", {}, "a"))
      .toMatchObject({ pattern: "???et", ends: "et", contains: "a" });
    expect(thirdLetterEdit("", { ends: "aet" }, "a"))
      .toMatchObject({ pattern: "", ends: "et", contains: "a" });
  });

  it("never replaces unrelated, incomplete or conflicting endings", () => {
    expect(thirdLetterEdit("??A??", { ends: "T" }, "a")).toBeUndefined();
    expect(thirdLetterEdit("??I??", { ends: "AET" }, "a")).toBeUndefined();
    expect(thirdLetterEdit("", { ends: "CAET" }, "a")).toBeUndefined();
    expect(thirdLetterEdit("??AET", { starts: "STA" }, "a")).toBeUndefined();
  });

  it("avoids a misleading switch when another field fixes position three", () => {
    expect(thirdLetterEdit("??I??", { starts: "BRI" }, "i")).toBeUndefined();
    expect(thirdLetterEdit("??I??", { ends: "IET" }, "i")).toBeUndefined();
    expect(thirdLetterEdit("??I??", { contains: "II" }, "i"))
      .toMatchObject({ pattern: "", contains: "ii" });
  });
});
