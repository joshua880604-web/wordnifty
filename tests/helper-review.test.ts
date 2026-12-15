import { describe, expect, it } from "vitest";
import { Dictionary } from "../src/lib/dictionary";
import { candidateHistory, feedbackGroups, scoreGuess } from "../src/lib/five-letter-helper";
import { hardModeIssues, helperLimits } from "../src/lib/helper-clues";
import { encodeProgress, readProgress } from "../src/lib/progress";

const played = (answer: string, guess: string) => ({
  guess, feedback: scoreGuess(answer, guess),
});
const rounds = ["allee", "paper"].map((guess) => played("apple", guess));

describe("five-letter round review", () => {
  it("applies each round in order and keeps the first zero even after more rounds", () => {
    const dict = new Dictionary(["apple", "ample", "angle", "alien", "app"]);
    expect(candidateHistory(dict, rounds)).toEqual({ words: ["apple"], counts: [4, 3, 1] });
    const impossible = [...rounds, played("ample", "ample"), rounds[0]];
    expect(candidateHistory(dict, impossible).counts).toEqual([4, 3, 1, 0, 0]);
    expect(candidateHistory(dict, []).counts).toEqual([4]);
  });

  it("distinguishes gray-copy limits from the minimum required in a guess", () => {
    const { limits } = helperLimits(rounds);
    expect(limits.get("e")).toMatchObject({ min: 1, max: 1 });
    expect(limits.get("l")).toMatchObject({ min: 1, max: 1 });
    expect(limits.get("p")).toMatchObject({ min: 2, max: 5 });
    expect(hardModeIssues("AMPLE", rounds)).toContain("Use at least 2 copies of P.");
    expect(hardModeIssues("ALIEN", rounds)).toContain("Move L out of position 2.");
    expect(hardModeIssues("APPLE", rounds)).toEqual([]);
    expect(hardModeIssues("APPLE", [played("ample", "puppy")])).toEqual([]);
  });

  it("counts distinct green positions but never double counts a repeated row", () => {
    const guesses = ["spare", "spare", "opera"].map((g) => played("apple", g));
    expect(helperLimits(guesses).limits.get("p")?.min).toBe(1);
    guesses.push(played("apple", "input"));
    expect(helperLimits(guesses).limits.get("p")?.min).toBe(2);
  });

  it("accepts the true answer for repeated-letter feedback across rounds", () => {
    for (const answer of ["level", "eerie", "speed", "civic", "abbey", "queue", "allee"]) {
      const history = ["eagle", "teeth", "sassy", "level", "leech"].map((g) => played(answer, g));
      expect(hardModeIssues(answer, history)).toEqual([]);
    }
  });

  it("groups each answer once, preserving green priority and limiting examples", () => {
    const words = ["ample", "apple", "angle", "amble", "allee", "alien"];
    const groups = feedbackGroups(words, "allee");
    expect(groups[0]).toEqual({
      colors: ["green", "yellow", "gray", "gray", "green"],
      count: 4, examples: ["ample", "apple", "angle"],
    });
    expect(groups.reduce((sum, g) => sum + g.count, 0)).toBe(words.length);
    expect(groups.some((g) => g.colors.every((color) => color === "green"))).toBe(true);
  });

  it("accepts older sessions and restores only boolean hard mode preferences", () => {
    const saved = (fields: Record<string, boolean | string>) =>
      readProgress(encodeProgress({ fields, rounds }));
    expect(saved({})?.rounds).toEqual(rounds);
    expect(saved({ hardMode: true })?.fields.hardMode).toBe(true);
    expect(saved({ hardMode: "false" })).toBeUndefined();
  });
});
