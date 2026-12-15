import { describe, expect, it } from "vitest";
import { rackRecovery, anagramRecovery } from "../src/lib/letter-recovery";
import { Dictionary } from "../src/lib/dictionary";
import { rackFilterCounts, unscramble } from "../src/lib/unscramble";
import { prepareTwoWordSearch } from "../src/lib/two-word-anagrams";

describe("letter search recovery", () => {
  it("counts blanks as tiles for minimum length and use-all maximum conflicts", () => {
    expect(rackRecovery("C A ?", { min: 4 }).message).toContain("3 tiles");
    expect(rackRecovery("C A ?", { min: 4 }).actions.map((a) => a.field)).toEqual(["letters", "min"]);
    const result = rackRecovery("CAT?", { max: 3, useAll: true });
    expect(result.message).toContain("requires a 4-letter word");
    expect(result.actions).toContainEqual({ field: "useAll", label: "Allow shorter words", value: false });
    expect(result.actions).toContainEqual({ field: "max", label: "Remove maximum length", value: "" });
  });
  it("does not exclude real rack letters while requiring every tile", () => {
    const f = { useAll: true, excludes: "C" };
    expect(rackRecovery("CA?", f).message).toContain("Exclude letters rules out C");
    const dictionary = new Dictionary(["at", "act", "cat"]);
    expect(unscramble(dictionary, "CA?", f)).toEqual([]);
    expect(unscramble(dictionary, "CA?", { ...f, useAll: false })).toEqual(["at"]);
    expect(f).toEqual({ useAll: true, excludes: "C" });
  });
  it("explains exclusions that leave too few usable tiles", () => {
    expect(rackRecovery("CAT", { excludes: "CA", min: 2 }).message).toContain("Only 1 tile remains usable");
    expect(rackRecovery("??", { excludes: "abcdefghijklmnopqrstuvwxyz" }).message).toContain("Only 0 tiles");
  });
  it("identifies required/excluded and too-long conditions", () => {
    expect(rackRecovery("CATE", { starts: "C", excludes: "C" }).message).toContain("both required");
    expect(rackRecovery("CATE", { starts: "CATE", max: 3 }).message).toContain("need at least 4 letter positions");
  });
  it("merges repeated requirements without double counting and uses blanks for missing copies", () => {
    expect(rackRecovery("A?", { starts: "A", contains: "AA" }).message).toContain("No entry in this dictionary");
    expect(rackRecovery("BOOK", { contains: "KK" }).message).toContain("1 missing copy (K × 1)");
    expect(rackRecovery("BO?K", { contains: "KK" }).message).toContain("No entry in this dictionary");
    expect(rackRecovery("AABBCC", { starts: "AA", ends: "BB", contains: "CC", max: 4 }).message).toContain("at least 6 letter positions");
  });
  it("distinguishes disjoint ends from clues sharing the same tile", () => {
    const edges = { starts: "C", ends: "C" };
    expect(rackRecovery("CART", edges).message).toContain("1 missing copy (C × 1)");
    expect(rackRecovery("C?RT", edges).message).toContain("No entry in this dictionary");
    const shared = { starts: "CA", ends: "AT" };
    expect(rackRecovery("CART", shared).message).toContain("No entry in this dictionary");
    expect(rackRecovery("CART", { ...shared, useAll: true }).message).toContain("A × 1");
    expect(rackRecovery("CAT", { starts: "CA", ends: "CT" }).message).toContain("conflict");
    expect(rackRecovery("ALE?*", { starts: "AP", ends: "PLE", contains: "PP", useAll: true }).message)
      .toContain("No entry in this dictionary");
    expect(rackRecovery("CAT?", { starts: "ZZ" }).message).toContain("still need 1 more");
  });
  it("previews each single letter filter removal with the original rack and lengths", () => {
    const dictionary = new Dictionary(["cat", "act", "car", "cart", "arc", "tact", "at", "art"]);
    for (const useAll of [true, false]) {
      const filters = { starts: "C", ends: "C", contains: "A", excludes: "T", min: 3, useAll };
      const totals = rackFilterCounts(dictionary, "C A R *", filters);
      for (const field of ["starts", "ends", "contains", "excludes"]) {
        expect(totals[field]).toBe(unscramble(dictionary, "C A R *", { ...filters, [field]: "" }).length);
      }
      expect(totals).toEqual({ starts: useAll ? 0 : 1, ends: useAll ? 0 : 1, contains: 0, excludes: 0 });
    }
    expect(rackFilterCounts(dictionary, "CART", { useAll: true })).toEqual({});
  });
  it("only focuses fields for invalid syntax instead of silently clearing input", () => {
    const invalid = rackRecovery("CAT", { starts: "?" });
    expect(invalid.invalidInput).toBe(true);
    expect(invalid.actions).toContainEqual({ field: "starts", label: "Edit starting letters" });
    expect(invalid.actions.every((a) => a.value === undefined)).toBe(true);
    expect(rackRecovery("CAT???", {}).invalidInput).toBe(true);
    expect(rackRecovery("CAT", { min: 5, max: 3 }).invalidInput).toBe(true);
  });
  it("keeps dictionary absence neutral and offers changes only for active rack fields", () => {
    const result = rackRecovery("ZZZZ", {});
    expect(result.invalidInput).toBe(false);
    expect(result.actions).toEqual([{ field: "letters", label: "Edit tiles" }]);
    expect(result.message).toContain("No entry in this dictionary");
  });
  it("reuses exact pair validation and permits removing one conflicting whole-word condition", () => {
    const options = { requiredWord: "FAIRY", excludedWords: "FAIRY", minWordLength: 5 };
    const result = anagramRecovery("RAIL SAFETY", "two", options);
    expect(result.invalidInput).toBe(true);
    expect(result.message).toContain("also excluded");
    expect(result.actions).toContainEqual({ field: "excludedWords", label: "Remove excluded words", value: "" });
    expect(prepareTwoWordSearch("RAIL SAFETY", { ...options, excludedWords: "" }).required).toBe("fairy");
    expect(options.excludedWords).toBe("FAIRY");
    expect(anagramRecovery("RAIL SAFETY", "two", { requiredWord: "FAIRYY" }).message).toContain("extra copies");
  });
  it("offers a one-field length adjustment for impossible pair limits", () => {
    expect(anagramRecovery("TACO", "two").actions).toContainEqual({ field: "minWordLength", label: "Allow 2-letter words", value: "2" });
    expect(anagramRecovery("RAIL SAFETY", "two", { maxWordLength: 4 }).actions)
      .toContainEqual({ field: "maxWordLength", label: "Use any maximum length", value: "" });
  });
  it("passes only a valid normalized rack to the shorter-word or blank-tile tool", () => {
    expect(anagramRecovery(" T A C ", "single").handoff?.href).toBe("/word-unscrambler/#letters=TAC");
    const blanks = anagramRecovery("C?T", "single");
    expect(blanks.message).toContain("blank tiles");
    expect(blanks.handoff?.href).toBe("/word-unscrambler/#letters=C%3FT");
    for (const value of ["!!!", "CAT???", "A", "A".repeat(21)])
      expect(anagramRecovery(value, "single").handoff).toBeUndefined();
  });
});

it("does not offer length changes when a required word already fixes both lengths", () => {
  const view = anagramRecovery("CATQQQ", "two", { requiredWord: "CAT", maxWordLength: 4 });
  expect(view.actions.map((action) => action.field)).toEqual(["letters", "requiredWord"]);
});
