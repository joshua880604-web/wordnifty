import { letters } from "./filters";

export function rackUsage(input: string, result: string) {
  const rack = letters(input, true);
  const word = letters(result);
  const remaining = [...rack].map((letter) => (letter === "*" ? "?" : letter));
  const tiles = [...word].map((letter) => {
    let index = remaining.indexOf(letter);
    const blank = index === -1;
    if (blank) index = remaining.indexOf("?");
    if (index === -1)
      throw new Error("Result cannot be made from these tiles.");
    remaining.splice(index, 1);
    return { letter, blank };
  });
  return { tiles, unused: remaining.join("") };
}
