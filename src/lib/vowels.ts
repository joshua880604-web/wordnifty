export type VowelMode = "occurrences" | "distinct";

// Spelling only. Y is controlled separately and never added to AEIOU.
export function countVowels(word: string, mode: VowelMode = "occurrences") {
  const vowels = [...word.toLowerCase()].filter((letter) =>
    "aeiou".includes(letter),
  );
  return mode === "distinct" ? new Set(vowels).size : vowels.length;
}
