import { Dictionary } from "./dictionary";
import { letters, sortWords, type Filters } from "./filters";

export function anagram(
  dictionary: Dictionary,
  input: string,
  sort: Filters["sort"] = "alpha",
): string[] {
  const value = letters(input);
  if (!value) return [];
  if (value.length > 20) throw new Error("Enter up to 20 letters.");
  return sortWords([...dictionary.matchingSignature(value)], sort);
}
