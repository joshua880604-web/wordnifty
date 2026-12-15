import { Dictionary } from "./dictionary";
import { letters } from "./filters";

export type Feedback = "gray" | "yellow" | "green";
export interface Round {
  guess: string;
  feedback: Feedback[];
}

export function scoreGuess(answer: string, guess: string): Feedback[] {
  const feedback: Feedback[] = Array(5).fill("gray");
  const remaining = [...answer];
  for (let i = 0; i < 5; i++) {
    if (answer[i] === guess[i]) {
      feedback[i] = "green";
      remaining[i] = "";
    }
  }
  for (let i = 0; i < 5; i++) {
    if (feedback[i] === "green") continue;
    const index = remaining.indexOf(guess[i]);
    if (index !== -1) {
      feedback[i] = "yellow";
      remaining[index] = "";
    }
  }
  return feedback;
}

export function fiveLetterHelper(
  dictionary: Dictionary,
  rounds: Round[],
): string[] {
  return candidateHistory(dictionary, rounds).words;
}

export function candidateHistory(dictionary: Dictionary, rounds: Round[]) {
  const source = dictionary.byLength.get(5) ?? [];
  const counts = [source.length];
  if (!rounds.length) return { words: [] as string[], counts };
  const normalized = rounds.map((round) => {
    const guess = letters(round.guess);
    if (
      guess.length !== 5 ||
      round.feedback.length !== 5 ||
      round.feedback.some(
        (color) => !["gray", "yellow", "green"].includes(color),
      )
    ) {
      throw new Error(
        "Each round needs five English letters and five tile colors.",
      );
    }
    return { guess, feedback: round.feedback };
  });
  // Each prefix of the history has its own count. A later green cannot
  // narrow an earlier round, even when it would make the final filter faster.
  let words = source;
  for (const { guess, feedback } of normalized) {
    let pool = words;
    const greens = pool !== source ? [] : feedback.flatMap((color, i) =>
      color === "green" ? [dictionary.atPosition(5, i, guess[i])] : []);
    if (greens.length) {
      const smallest = greens.reduce((a, b) => a.size < b.size ? a : b);
      pool = [...smallest];
    }
    words = pool.filter((word) => scoreGuess(word, guess).every((color, i) => color === feedback[i]));
    counts.push(words.length);
  }
  return { words: words.sort(), counts };
}

export function feedbackGroups(candidates: readonly string[], guess: string) {
  const groups = new Map<string, { colors: Feedback[]; count: number; examples: string[] }>();
  for (const answer of candidates) {
    const colors = scoreGuess(answer, guess);
    const key = colors.join("-");
    const group = groups.get(key) ?? { colors, count: 0, examples: [] as string[] };
    group.count++;
    if (group.examples.length < 3) group.examples.push(answer);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
}
