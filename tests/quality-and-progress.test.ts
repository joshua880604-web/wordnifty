import { describe, expect, it } from "vitest";
import { commonFirst } from "../src/lib/frequency";
import { rackUsage } from "../src/lib/rack-usage";
import {
  PROGRESS_TTL,
  encodeProgress,
  readProgress,
  type ToolProgress,
} from "../src/lib/progress";
import { Dictionary } from "../src/lib/dictionary";
import { unscramble } from "../src/lib/unscramble";

describe("frequency is optional ordering, not a dictionary filter", () => {
  const scores = new Map([
    ["cat", 478],
    ["cot", 330],
    ["fairy", 408],
    ["tales", 410],
    ["least", 520],
  ]);
  it("keeps unrated matches and does not mutate the source", () => {
    const words = ["cit", "cot", "cat", "caa"];
    expect(commonFirst(words, scores)).toEqual(["cat", "cot", "caa", "cit"]);
    expect(words).toEqual(["cit", "cot", "cat", "caa"]);
  });
  it("penalizes a pair's unrated word and uses stable alphabetic ties", () => {
    expect(
      commonFirst(["cat zzz", "fairy tales", "fairy least", "cat qqq"], scores),
    ).toEqual(["fairy least", "fairy tales", "cat qqq", "cat zzz"]);
  });
});

describe("rack explanation and full-rack matching", () => {
  it("uses real copies before blanks and preserves every unused tile", () => {
    const value = rackUsage("A A B ? *", "AABA");
    expect(value.tiles.map((t) => t.blank)).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(value.unused).toBe("?");
    expect(
      rackUsage("CAT?", "COAT")
        .tiles.filter((t) => t.blank)
        .map((t) => t.letter),
    ).toEqual(["o"]);
    expect(rackUsage("CAT?", "AT").unused).toBe("c?");
  });
  it("rejects an impossible explanation instead of inventing tiles", () => {
    expect(() => rackUsage("BOOK?", "BOOKKK")).toThrow();
  });
  it("full-rack mode preserves blanks and the other length constraints", () => {
    const dictionary = new Dictionary();
    dictionary.add(2, ["at"]);
    dictionary.add(3, ["cat", "act"]);
    dictionary.add(4, ["coat", "tack"]);
    expect(unscramble(dictionary, "CAT?", { useAll: true })).toEqual([
      "coat",
      "tack",
    ]);
    expect(unscramble(dictionary, "CAT?", { useAll: true, max: 3 })).toEqual(
      [],
    );
    expect(unscramble(dictionary, "A??", { useAll: true })).toEqual([
      "act",
      "cat",
    ]);
  });
});

describe("versioned local progress boundary", () => {
  const state: ToolProgress = {
    fields: { letters: "CRANE", useAll: true, sort: "common" },
    rounds: [
      { guess: "crane", feedback: ["gray", "green", "gray", "yellow", "gray"] },
    ],
  };
  it("round trips pending inputs and real feedback, with a seven-day expiry", () => {
    expect(readProgress(encodeProgress(state, 10), 11)).toEqual(state);
    expect(
      readProgress(encodeProgress(state, 10), PROGRESS_TTL + 11),
    ).toBeUndefined();
  });
  it("rejects corrupted, future, unsupported and oversized records", () => {
    for (const raw of [
      "broken",
      "x".repeat(12001),
      '{"version":99}',
      encodeProgress(state, 100000),
    ])
      expect(readProgress(raw, 1)).toBeUndefined();
  });
  it("rejects excessive rounds, malformed feedback and wrong field types", () => {
    for (const changed of [
      { ...state, rounds: Array(7).fill(state.rounds[0]) },
      { ...state, rounds: [{ guess: "crane", feedback: ["red"] }] },
      { ...state, fields: { useAll: "true" } },
      { ...state, fields: { letters: "A".repeat(1000) } },
    ])
      expect(
        readProgress(encodeProgress(changed as ToolProgress)),
      ).toBeUndefined();
  });
});
