import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import wordListPath from "word-list";
import { Dictionary } from "../src/lib/dictionary";
import { scoreGuess, fiveLetterHelper } from "../src/lib/five-letter-helper";
import { EXPLORATION_WORDS, recommendNextGuesses } from "../src/lib/next-guess";

const family = ["light", "might", "night", "right", "sight", "tight", "fight"];

describe("Next-guess comparisons", () => {
  it("defaults to candidates even when an exploration word could separate them", async () => {
    const result = await recommendNextGuesses(family, ["frown"]);
    expect(result?.suggestions).toHaveLength(3);
    expect(
      result?.suggestions.every(
        (s) => s.kind === "candidate" && family.includes(s.word),
      ),
    ).toBe(true);
    expect(result?.explorationGuessesCompared).toBe(0);
    expect(result?.suggestions[0].averageGroupSize).toBe(5.3);
    expect(result?.suggestions[0].largestGroup).toBe(6);
  });
  it("labels a non-candidate probe and quantifies its genuinely better split", async () => {
    const result = await recommendNextGuesses(family, ["frown"], [], true);
    expect(result?.suggestions[0]).toEqual({
      word: "frown",
      kind: "exploration",
      feedbackGroups: 4,
      averageGroupSize: 2.7,
      largestGroup: 4,
    });
    expect(
      result?.suggestions.slice(1).every((s) => s.kind === "candidate"),
    ).toBe(true);
    expect(result?.sampled).toBe(false);
    expect(result?.checkedWords).toBe(7);
  });
  it("prefers a possible answer when a probe adds no information", async () => {
    const result = await recommendNextGuesses(
      ["apple", "ample"],
      ["crane"],
      [],
      true,
    );
    expect(result?.suggestions.every((s) => s.kind === "candidate")).toBe(true);
    expect(result?.suggestions.every((s) => s.averageGroupSize === 1)).toBe(
      true,
    );
  });
  it("replays duplicate-aware feedback and reports independently counted groups", async () => {
    const words = [
      "apple",
      "ample",
      "addle",
      "allee",
      "eerie",
      "bobby",
      "abbey",
    ];
    const result = await recommendNextGuesses(words, []);
    for (const suggestion of result!.suggestions) {
      const groups = new Map<string, number>();
      for (const answer of words) {
        const feedback = scoreGuess(answer, suggestion.word).join("/");
        groups.set(feedback, (groups.get(feedback) ?? 0) + 1);
      }
      expect(suggestion.feedbackGroups).toBe(groups.size);
      expect(suggestion.largestGroup).toBe(Math.max(...groups.values()));
      expect(suggestion.averageGroupSize).toBe(
        Math.round(
          (10 * [...groups.values()].reduce((sum, n) => sum + n * n, 0)) /
            words.length,
        ) / 10,
      );
    }
  });
  it("uses filtered candidates without changing which words fit the clues", async () => {
    const dictionary = new Dictionary([...family, "frown"]);
    const rounds = [
      {
        guess: "might",
        feedback: ["gray", "green", "green", "green", "green"] as const,
      },
    ];
    const candidates = fiveLetterHelper(
      dictionary,
      rounds.map((r) => ({ ...r, feedback: [...r.feedback] })),
    );
    const before = [...candidates];
    const result = await recommendNextGuesses(candidates, ["frown"], ["MIGHT"]);
    expect(candidates).toEqual(before);
    expect(
      result?.suggestions.every(
        (s) => candidates.includes(s.word) && s.word !== "might",
      ),
    ).toBe(true);
  });
  it("does not suggest a previously played word, including case variations", async () => {
    const result = await recommendNextGuesses(
      family,
      ["frown"],
      ["LIGHT", "FROWN"],
      true,
    );
    expect(
      result?.suggestions.some((s) => ["light", "frown"].includes(s.word)),
    ).toBe(false);
  });
  it("bounds and discloses sampling, is deterministic, and keeps counts separate", async () => {
    const words = Array.from(
      { length: 600 },
      (_, i) =>
        "aaa" +
        String.fromCharCode(97 + Math.floor(i / 26)) +
        String.fromCharCode(97 + (i % 26)),
    );
    const first = await recommendNextGuesses(
      words,
      EXPLORATION_WORDS,
      [],
      true,
    );
    const reversed = await recommendNextGuesses(
      [...words].reverse(),
      [...EXPLORATION_WORDS].reverse(),
      [],
      true,
    );
    expect(first).toEqual(reversed);
    expect(first?.candidateCount).toBe(600);
    expect(first?.checkedWords).toBe(256);
    expect(first?.sampled).toBe(true);
    expect(first!.guessesCompared).toBeLessThanOrEqual(176);
    expect(first!.candidateGuessesCompared).toBeLessThanOrEqual(96);
    expect(
      first?.suggestions.every(
        (s) => s.largestGroup <= 256 && s.averageGroupSize >= 1,
      ),
    ).toBe(true);
  });
  it("allows an obsolete comparison to be cancelled at a checkpoint", async () => {
    let checkpoints = 0;
    const words = Array.from(
      { length: 40 },
      (_, i) => "aaaa" + String.fromCharCode(97 + (i % 26)),
    );
    const result = await recommendNextGuesses(
      words,
      EXPLORATION_WORDS,
      [],
      true,
      async () => ++checkpoints < 2,
    );
    expect(result).toBeUndefined();
    expect(checkpoints).toBe(2);
  });
  it("handles an empty or single matching word without inventing uncertainty", async () => {
    expect(
      (await recommendNextGuesses([], EXPLORATION_WORDS, [], true))
        ?.suggestions,
    ).toEqual([]);
    const one = await recommendNextGuesses(["apple"], []);
    expect(one?.suggestions[0]).toEqual({
      word: "apple",
      kind: "candidate",
      feedbackGroups: 1,
      averageGroupSize: 1,
      largestGroup: 1,
    });
    expect(
      (await recommendNextGuesses(["apple"], [], ["APPLE"]))?.suggestions,
    ).toEqual([]);
  });
  it("uses exploration words available in the existing licensed dictionary", () => {
    const source = new Set(readFileSync(wordListPath, "utf8").split(/\r?\n/));
    expect(
      EXPLORATION_WORDS.every(
        (word) => /^[a-z]{5}$/.test(word) && source.has(word),
      ),
    ).toBe(true);
  });
});
