import { describe, it, expect } from "vitest";
import { Dictionary } from "../src/lib/dictionary";
import { relatedWords, changedPosition } from "../src/lib/word-relations";
import {
  readLibrary,
  recordVisit,
  favoriteLimit,
  recentLimit,
} from "../src/lib/word-library";

describe("related words", () => {
  it("requires a substitution in exactly one position", () => {
    expect(changedPosition("rose", "nose")).toBe(0);
    expect(changedPosition("rose", "rosy")).toBe(3);
    for (const other of ["rose", "roses", "roe", "roes", "roleplay", "rake"])
      expect(changedPosition("rose", other)).toBe(-1);
  });
  it("keeps letter multiplicities and orders both groups by frequency", () => {
    const dict = new Dictionary([
      "eats",
      "sees",
      "ease",
      "teas",
      "eats",
      "east",
      "eels",
      "eatsy",
      "seat",
      "oats",
      "cats",
      "eat",
      "else",
      "lees",
      "less",
    ]);
    expect(
      relatedWords(
        dict,
        "eats",
        new Map([
          ["teas", 410],
          ["oats", 480],
        ]),
      ),
    ).toEqual({
      anagrams: ["teas", "east", "seat"],
      neighbors: ["oats", "cats"],
    });
    expect(relatedWords(dict, "else", new Map()).anagrams).toEqual([
      "eels",
      "lees",
    ]);
  });
  it("returns empty groups for missing lengths", () => {
    expect(relatedWords(new Dictionary(["ape"]), "apple", new Map())).toEqual({
      anagrams: [],
      neighbors: [],
    });
  });
});

describe("browser word library", () => {
  it("ignores malformed, oversized, duplicate and unsafe stored values", () => {
    for (const raw of [null, "{", "null", "[]", " ".repeat(12001)])
      expect(readLibrary(raw)).toEqual({
        favorites: [],
        recent: [],
        historyEnabled: false,
      });
    expect(
      readLibrary(
        JSON.stringify({
          favorites: ["cat", 42, "<cat>", "cat", "DOG", "dog"],
          historyEnabled: "true",
          recent: ["ape"],
        }),
      ),
    ).toEqual({ favorites: ["cat", "dog"], recent: [], historyEnabled: false });
  });
  it("only records visits after opt-in and moves revisited words to the front", () => {
    const state = readLibrary(null);
    recordVisit(state, ["rose"]);
    expect(state.recent).toEqual([]);
    state.historyEnabled = true;
    recordVisit(state, ["fairy", "tales"]);
    recordVisit(state, ["rose"]);
    recordVisit(state, ["tales"]);
    expect(state.recent).toEqual(["tales", "rose", "fairy"]);
  });
  it("caps storage on read and evicts the oldest recent words on visit", () => {
    const words = Array.from({ length: 110 }, (_, i) =>
      String.fromCharCode(97 + Math.floor(i / 26), 97 + (i % 26)),
    );
    const state = readLibrary(
      JSON.stringify({ favorites: words, historyEnabled: true, recent: words }),
    );
    expect(state.favorites).toEqual(words.slice(0, favoriteLimit));
    expect(state.recent).toEqual(words.slice(0, recentLimit));
    recordVisit(state, ["new"]);
    expect(state.recent).toEqual(["new", ...words.slice(0, recentLimit - 1)]);
  });
});
