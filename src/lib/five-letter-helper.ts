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
  if (!rounds.length) return [];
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
  const greenPostings: Set<string>[] = [];
  for (const round of normalized) {
    round.feedback.forEach((color, position) => {
      if (color === "green")
        greenPostings.push(
          dictionary.atPosition(5, position, round.guess[position]),
        );
    });
  }
  greenPostings.sort((a, b) => a.size - b.size);
  const candidates = greenPostings[0] ?? dictionary.byLength.get(5) ?? [];
  return [...candidates]
    .filter((word) =>
      normalized.every((round) =>
        scoreGuess(word, round.guess).every(
          (color, i) => color === round.feedback[i],
        ),
      ),
    )
    .sort();
}
