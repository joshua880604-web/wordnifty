import { scoreGuess } from "./five-letter-helper";

// A small, manually chosen exploration pool, not an official allowed-guess
// list or a frequency corpus. The worker intersects it with our dictionary.
export const EXPLORATION_WORDS = [
  "arise",
  "slate",
  "crane",
  "trace",
  "stare",
  "roast",
  "raise",
  "adieu",
  "audio",
  "cloud",
  "point",
  "sound",
  "train",
  "cider",
  "broad",
  "month",
  "lucky",
  "glyph",
  "sling",
  "clamp",
  "burnt",
  "flock",
  "whisk",
  "frown",
  "flint",
  "blend",
  "brick",
  "bring",
  "chord",
  "crisp",
  "dance",
  "dream",
  "earth",
  "field",
  "fresh",
  "front",
  "grasp",
  "house",
  "learn",
  "light",
  "might",
  "night",
  "right",
  "sight",
  "tight",
  "fight",
  "eight",
  "plant",
  "proud",
  "quick",
  "round",
  "scout",
  "shirt",
  "shout",
  "smile",
  "smoke",
  "spend",
  "sport",
  "stand",
  "stone",
  "story",
  "style",
  "sugar",
  "swept",
  "swift",
  "table",
  "thorn",
  "tiger",
  "torch",
  "trunk",
  "water",
  "wound",
  "apple",
  "ample",
  "angle",
  "baker",
  "cable",
  "chase",
  "fairy",
  "tales",
] as const;
const familiar = new Set<string>(EXPLORATION_WORDS);
const MAX_CANDIDATE_CHOICES = 96;
const MAX_CHECKED_WORDS = 256;

export interface GuessSuggestion {
  word: string;
  kind: "candidate" | "exploration";
  feedbackGroups: number;
  averageGroupSize: number;
  largestGroup: number;
}
export interface GuessAnalysis {
  suggestions: GuessSuggestion[];
  candidateCount: number;
  checkedWords: number;
  sampled: boolean;
  guessesCompared: number;
  candidateGuessesCompared: number;
  explorationGuessesCompared: number;
}

export async function recommendNextGuesses(
  candidates: readonly string[],
  explorationPool: readonly string[],
  previousGuesses: readonly string[] = [],
  allowExploration = false,
  checkpoint?: () => Promise<boolean>,
): Promise<GuessAnalysis | undefined> {
  const words = [...new Set(candidates)].sort();
  const candidateSet = new Set(words);
  const played = new Set(
    previousGuesses.map((word) => word.trim().toLowerCase()),
  );
  const sample =
    words.length <= MAX_CHECKED_WORDS
      ? words
      : Array.from(
          { length: MAX_CHECKED_WORDS },
          (_, i) => words[Math.floor((i * words.length) / MAX_CHECKED_WORDS)],
        );
  const result: GuessAnalysis = {
    suggestions: [],
    candidateCount: words.length,
    checkedWords: sample.length,
    sampled: words.length > sample.length,
    guessesCompared: 0,
    candidateGuessesCompared: 0,
    explorationGuessesCompared: 0,
  };
  if (!words.length) return result;

  // Cheap letter and position variation builds a bounded candidate shortlist.
  // Final scores replay exact, duplicate-aware feedback, not this heuristic.
  const letters = new Uint32Array(26);
  const positions = Array.from({ length: 5 }, () => new Uint32Array(26));
  for (const word of words) {
    for (const letter of new Set(word)) letters[letter.charCodeAt(0) - 97]++;
    for (let i = 0; i < 5; i++) positions[i][word.charCodeAt(i) - 97]++;
  }
  function coverage(word: string) {
    let score = 0;
    for (const letter of new Set(word)) {
      const count = letters[letter.charCodeAt(0) - 97];
      score += count * (words.length - count);
    }
    for (let i = 0; i < 5; i++) {
      const count = positions[i][word.charCodeAt(i) - 97];
      score += 0.35 * count * (words.length - count);
    }
    return score;
  }
  const ranked = words
    .filter((word) => !played.has(word))
    .map((word) => ({ word, coverage: coverage(word) }))
    .sort(
      (a, b) =>
        b.coverage - a.coverage ||
        Number(familiar.has(b.word)) - Number(familiar.has(a.word)) ||
        a.word.localeCompare(b.word),
    );
  // Include familiar candidates in the comparison too; this is a limited
  // hand-picked tie-break preference, not a claim about measured word frequency.
  const chosen = [
    ...new Set([
      ...ranked
        .filter((r) => familiar.has(r.word))
        .slice(0, 24)
        .map((r) => r.word),
      ...ranked.map((r) => r.word),
    ]),
  ].slice(0, MAX_CANDIDATE_CHOICES);
  const probes = allowExploration
    ? [...new Set(explorationPool)]
        .filter((word) => !candidateSet.has(word) && !played.has(word))
        .sort()
        .slice(0, 80)
    : [];
  const choices = [...chosen, ...probes];
  result.candidateGuessesCompared = chosen.length;
  result.explorationGuessesCompared = probes.length;
  result.guessesCompared = choices.length;
  type Scored = GuessSuggestion & { squares: number };
  const scored: Scored[] = [];
  const buckets = new Uint16Array(243);
  for (let i = 0; i < choices.length; i++) {
    // A worker can yield here so an edited clue cancels an obsolete comparison.
    if (i % 16 === 0 && checkpoint && !(await checkpoint())) return undefined;
    const guess = choices[i];
    buckets.fill(0);
    for (const answer of sample) {
      let code = 0;
      for (const color of scoreGuess(answer, guess))
        code = code * 3 + (color === "green" ? 2 : color === "yellow" ? 1 : 0);
      buckets[code]++;
    }
    let squares = 0,
      largest = 0,
      groups = 0;
    for (const count of buckets) {
      if (count) groups++;
      squares += count * count;
      largest = Math.max(largest, count);
    }
    scored.push({
      word: guess,
      kind: candidateSet.has(guess) ? "candidate" : "exploration",
      feedbackGroups: groups,
      averageGroupSize: Math.round((10 * squares) / sample.length) / 10,
      largestGroup: largest,
      squares,
    });
  }
  const compare = (a: Scored, b: Scored) =>
    a.squares - b.squares ||
    a.largestGroup - b.largestGroup ||
    Number(familiar.has(b.word)) - Number(familiar.has(a.word)) ||
    a.word.localeCompare(b.word);
  const candidateChoices = scored
    .filter((c) => c.kind === "candidate")
    .sort(compare);
  const explorations = scored
    .filter((c) => c.kind === "exploration")
    .sort(compare);
  const best = candidateChoices[0],
    probe = explorations[0];
  const probeImproves =
    probe &&
    best &&
    (probe.squares < best.squares ||
      (probe.squares === best.squares &&
        probe.largestGroup < best.largestGroup));
  const selected = probeImproves
    ? [probe, ...candidateChoices.slice(0, 2)]
    : candidateChoices.slice(0, 3);
  result.suggestions = selected.map(
    ({ squares: _, ...suggestion }) => suggestion,
  );
  return result;
}
