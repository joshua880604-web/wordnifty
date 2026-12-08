export type FrequencyScores = ReadonlyMap<string, number>;

// Frequency changes display order only. An unranked word is still a match.
export function commonFirst(
  words: string[],
  scores: FrequencyScores,
): string[] {
  if (!words.some((word) => word.includes(" ")))
    return [...words].sort(
      (a, b) =>
        (scores.get(b) ?? 0) - (scores.get(a) ?? 0) || a.localeCompare(b),
    );
  const rating = (value: string) => {
    const values = value.split(" ").map((word) => scores.get(word) ?? 0);
    return [Math.min(...values), values.reduce((a, b) => a + b, 0)];
  };
  const ratings = new Map(words.map((word) => [word, rating(word)]));
  return [...words].sort((a, b) => {
    const x = ratings.get(a)!;
    const y = ratings.get(b)!;
    return y[0] - x[0] || y[1] - x[1] || a.localeCompare(b);
  });
}
