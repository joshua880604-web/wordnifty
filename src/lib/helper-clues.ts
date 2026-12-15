import type { Round } from "./five-letter-helper";
import { letters } from "./filters";

export interface ClueTile { round: number; position: number }
export interface HelperConflict { message: string; tiles: ClueTile[] }
const alphabet = "abcdefghijklmnopqrstuvwxyz";
const issue = (message: string, tiles: ClueTile[]): HelperConflict => ({
  message,
  tiles: tiles.filter((tile, i) => tiles.findIndex((other) => other.round === tile.round && other.position === tile.position) === i),
});

// Explain provable contradictions only. This does not filter candidates or
// claim that every impossible combination can be diagnosed without a word list.
export function inspectHelperClues(input: readonly Round[]): HelperConflict | undefined {
  let rounds: Round[];
  try {
    rounds = input.map((round) => ({ guess: letters(round.guess), feedback: round.feedback }));
  } catch { return; }
  if (rounds.some((round) => round.guess.length !== 5 || round.feedback.length !== 5 ||
    round.feedback.some((color) => !["gray", "yellow", "green"].includes(color)))) return;
  const fixed: ({ letter: string; tile: ClueTile } | undefined)[] = Array(5).fill(undefined);
  const forbidden = Array.from({ length: 5 }, () => new Map<string, ClueTile>());
  const lower = new Map<string, { count: number; tiles: ClueTile[] }>();
  const upper = new Map<string, { count: number; tiles: ClueTile[] }>();

  for (const [row, round] of rounds.entries()) {
    // Non-green copies consume remaining matches from left to right.
    const gray = new Map<string, ClueTile>();
    for (let position = 0; position < 5; position++) {
      const letter = round.guess[position], color = round.feedback[position];
      const tile = { round: row, position };
      if (color === "gray") gray.set(letter, tile);
      if (color === "yellow" && gray.has(letter)) {
        const earlier = gray.get(letter)!;
        return issue(`Round ${row + 1}: ${letter.toUpperCase()} is gray at position ${earlier.position + 1} but yellow at position ${position + 1}. Among non-green copies of the same letter, yellow matches are assigned from left to right.`, [earlier, tile]);
      }
      if (color === "green") {
        const previous = fixed[position];
        if (previous && previous.letter !== letter)
          return issue(`Position ${position + 1} is green for ${previous.letter.toUpperCase()} in round ${previous.tile.round + 1} and ${letter.toUpperCase()} in round ${row + 1}. Both letters cannot occupy that position.`, [previous.tile, tile]);
        fixed[position] ??= { letter, tile };
      } else forbidden[position].set(letter, tile);
    }
    for (const letter of new Set(round.guess)) {
      const tiles = [...round.guess].flatMap((value, position) => value === letter ? [{ round: row, position }] : []);
      const colored = tiles.filter((tile) => round.feedback[tile.position] !== "gray");
      if (colored.length > (lower.get(letter)?.count ?? 0)) lower.set(letter, { count: colored.length, tiles: colored });
      if (colored.length < tiles.length && colored.length < (upper.get(letter)?.count ?? 5))
        upper.set(letter, { count: colored.length, tiles });
    }
  }
  for (let position = 0; position < 5; position++) {
    const green = fixed[position];
    if (!green) continue;
    const other = forbidden[position].get(green.letter);
    if (other)
      return issue(`Round ${green.tile.round + 1} places ${green.letter.toUpperCase()} at position ${position + 1} in green, but round ${other.round + 1} marks that same letter and position ${rounds[other.round].feedback[position]}. Recheck those two tiles.`, [green.tile, other]);
  }
  // Greens from different rounds can require multiple copies of one letter.
  for (const letter of alphabet) {
    const tiles = fixed.flatMap((value) => value?.letter === letter ? [value.tile] : []);
    if (tiles.length > (lower.get(letter)?.count ?? 0)) lower.set(letter, { count: tiles.length, tiles });
  }
  for (const [letter, minimum] of lower) {
    const maximum = upper.get(letter);
    if (maximum && minimum.count > maximum.count)
      return issue(`Your colors require at least ${minimum.count} ${letter.toUpperCase()} ${minimum.count === 1 ? "tile" : "tiles"}, but round ${maximum.tiles[0].round + 1} allows ${maximum.count === 0 ? "none" : `at most ${maximum.count}`}. A gray copy limits the count; it does not exclude copies marked green or yellow.`, [...minimum.tiles, ...maximum.tiles]);
  }
  const needed = [...lower.values()].reduce((total, value) => total + value.count, 0);
  if (needed > 5)
    return issue(`Together, these colors require at least ${needed} letter tiles, but the answer has only 5 positions. Recheck the green and yellow tiles in these rounds.`, [...lower.values()].flatMap((value) => value.tiles));
  for (const [letter, minimum] of lower) {
    const available = fixed.reduce((count, green, position) => count +
      ((!green || green.letter === letter) && !forbidden[position].has(letter) ? 1 : 0), 0);
    if (available < minimum.count) {
      const blockers = fixed.flatMap((green, position) => forbidden[position].has(letter)
        ? [forbidden[position].get(letter)!] : green && green.letter !== letter ? [green.tile] : []);
      return issue(`Your colors require at least ${minimum.count} ${letter.toUpperCase()} ${minimum.count === 1 ? "tile" : "tiles"}, but only ${available} ${available === 1 ? "position is" : "positions are"} available for that letter. Yellow and gray tiles rule out their own positions.`, [...minimum.tiles, ...blockers]);
    }
  }
}

// A single guess can establish several copies. Seeing the same tile again in
// a later round must not count it twice. Separate green positions do add up.
export function helperLimits(rounds: readonly Round[]) {
  const fixed = Array<string>(5).fill("");
  const limits = new Map<string, { min: number; max: number; yellow: Set<number> }>();
  for (const { guess, feedback } of rounds) {
    for (const letter of new Set(guess)) {
      const rule = limits.get(letter) ?? { min: 0, max: 5, yellow: new Set<number>() };
      let hits = 0;
      let gray = false;
      feedback.forEach((color, i) => {
        if (guess[i] !== letter) return;
        if (color === "green") fixed[i] = letter;
        if (color === "yellow") rule.yellow.add(i);
        if (color === "gray") gray = true;
        else hits++;
      });
      rule.min = Math.max(rule.min, hits);
      if (gray) rule.max = Math.min(rule.max, hits);
      limits.set(letter, rule);
    }
  }
  for (const [letter, rule] of limits)
    rule.min = Math.max(rule.min, fixed.filter((value) => value === letter).length);
  return { fixed, limits };
}

// A next play must reuse the positive hints. The answer list additionally
// enforces all gray tiles and exact feedback, including surplus copies.
export function hardModeIssues(guess: string, rounds: readonly Round[]) {
  const { fixed, limits } = helperLimits(rounds);
  const word = guess.toLowerCase();
  const issues: string[] = [];
  fixed.forEach((letter, i) => {
    if (letter && word[i] !== letter) issues.push(`Keep ${letter.toUpperCase()} in position ${i + 1}.`);
  });
  for (const [letter, rule] of limits) {
    if (!rule.min) continue;
    const count = [...word].filter((value) => value === letter).length;
    const name = letter.toUpperCase();
    if (count < rule.min && rule.min > fixed.filter((value) => value === letter).length)
      issues.push(rule.min === 1 ? `Include ${name}.` : `Use at least ${rule.min} copies of ${name}.`);
    for (const i of rule.yellow) {
      if (word[i] === letter) issues.push(`Move ${name} out of position ${i + 1}.`);
    }
  }
  return issues;
}
