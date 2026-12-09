import { describe, expect, it } from "vitest";
import { inspectHelperClues } from "../src/lib/helper-clues";
import { scoreGuess, type Feedback, type Round } from "../src/lib/five-letter-helper";

const round = (guess: string, feedback: Feedback[]): Round => ({ guess, feedback });
const gray: Feedback[] = Array(5).fill("gray");
describe("five-letter color conflict explanations", () => {
  it("points to different greens at the same position", () => {
    const result = inspectHelperClues([
      round("abcde", ["green", ...gray.slice(1)]),
      round("fghij", ["green", ...gray.slice(1)]),
    ])!;
    expect(result.message).toContain("Position 1 is green for A in round 1 and F in round 2");
    expect(result.tiles).toEqual([{ round: 0, position: 0 }, { round: 1, position: 0 }]);
  });
  it.each(["gray", "yellow"] as Feedback[])("finds a green versus %s conflict for the same letter and position", (color) => {
    expect(inspectHelperClues([
      round("abcde", ["green", ...gray.slice(1)]),
      round("afghi", [color, ...gray.slice(1)]),
    ])?.message).toContain(`round 2 marks that same letter and position ${color}`);
  });
  it("explains a required letter excluded by another round", () => {
    expect(inspectHelperClues([
      round("abbcd", ["yellow", ...gray.slice(1)]), round("aefgh", gray),
    ])?.message).toContain("at least 1 A tile, but round 2 allows none");
  });
  it("counts greens in different positions across rounds before comparing a gray-copy limit", () => {
    expect(inspectHelperClues([
      round("abcde", ["green", ...gray.slice(1)]),
      round("faghi", ["gray", "green", "gray", "gray", "gray"]),
      round("jkaal", ["gray", "gray", "yellow", "gray", "gray"]),
    ])?.message).toContain("at least 2 A tiles, but round 3 allows at most 1");
  });
  it("explains distinct required letters that cannot fit in five positions", () => {
    expect(inspectHelperClues([
      round("abcde", ["yellow", "yellow", "yellow", "gray", "gray"]),
      round("fghij", ["yellow", "yellow", "yellow", "gray", "gray"]),
    ])?.message).toContain("at least 6 letter tiles");
  });
  it("finds letters blocked from all remaining positions", () => {
    const result = inspectHelperClues([
      round("abxyz", ["yellow", ...gray.slice(1)]),
      round("cdefa", ["green", "green", "green", "green", "yellow"]),
    ])!;
    expect(result.message).toContain("only 0 positions are available");
    expect(new Set(result.tiles.map((t) => t.round))).toEqual(new Set([0, 1]));
  });
  it("explains a gray copy before a later yellow copy, while allowing later greens", () => {
    expect(inspectHelperClues([round("aaabc", ["gray", "yellow", "green", "gray", "gray"])])?.message)
      .toContain("A is gray at position 1 but yellow at position 2");
    expect(inspectHelperClues([round("aaaaa", ["green", "gray", "green", "gray", "green"])])).toBeUndefined();
  });
  it("preserves a valid repeated-letter example and normalizes letter case", () => {
    expect(inspectHelperClues([
      round("ALLEE", ["green", "yellow", "gray", "gray", "green"]),
      round("APPLE", Array(5).fill("green")),
    ])).toBeUndefined();
    expect(inspectHelperClues([])).toBeUndefined();
    expect(inspectHelperClues([round("cat", gray)])).toBeUndefined();
    expect(inspectHelperClues([round("éxxxx", gray)])).toBeUndefined();
  });
  it("does not accuse valid feedback for thousands of synthetic single and multi-round cases", () => {
    const words = Array.from({ length: 3 ** 5 }, (_, n) => n.toString(3).padStart(5, "0").replace(/[012]/g, (c) => "abc"[Number(c)]));
    const guesses = words.filter((_, i) => i % 13 === 0);
    for (const answer of words) {
      for (const [i, guess] of guesses.entries()) {
        const rounds = [round(guess, scoreGuess(answer, guess))];
        expect(inspectHelperClues(rounds), `${answer}/${guess}`).toBeUndefined();
        const next = guesses[(i + 7) % guesses.length];
        rounds.push(round(next, scoreGuess(answer, next)));
        expect(inspectHelperClues(rounds), `${answer}/${guess}/${next}`).toBeUndefined();
      }
    }
  });
});
