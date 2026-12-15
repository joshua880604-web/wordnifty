import type { Dictionary } from "./dictionary";
import { commonFirst, type FrequencyScores } from "./frequency";

export function changedPosition(a: string, b: string) {
  if (a.length !== b.length) return -1;
  let position = -1;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    if (position !== -1) return -1;
    position = i;
  }
  return position;
}

export function relatedWords(
  dictionary: Dictionary,
  word: string,
  scores: FrequencyScores,
) {
  const anagrams = dictionary.matchingSignature(word).filter((w) => w !== word);
  const neighbors = (dictionary.byLength.get(word.length) ?? []).filter(
    (w) => changedPosition(word, w) !== -1,
  );
  return {
    anagrams: commonFirst(anagrams, scores),
    neighbors: commonFirst(neighbors, scores),
  };
}
export type WordRelations = ReturnType<typeof relatedWords>;
