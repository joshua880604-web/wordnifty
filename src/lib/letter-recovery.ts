import { letters, validateFilters, type Filters } from "./filters";
import { prepareTwoWordSearch, type TwoWordOptions } from "./two-word-anagrams";

export type RecoveryField = "letters" | "min" | "max" | "starts" | "ends" | "contains" | "excludes" | "useAll" | "minWordLength" | "maxWordLength" | "requiredWord" | "excludedWords";
export interface RecoveryAction { field: RecoveryField; label: string; value?: string | false }
export interface LetterRecovery {
  message: string;
  invalidInput: boolean;
  actions: RecoveryAction[];
  handoff?: { href: string; label: string };
}
const names = { min: "minimum length", max: "maximum length", starts: "starting letters", ends: "ending letters", contains: "required letters", excludes: "excluded letters" } as const;
const counts = (text: string) => {
  const result = new Map<string, number>();
  for (const letter of text) result.set(letter, (result.get(letter) ?? 0) + 1);
  return result;
};

export function rackRecovery(input: string, filters: Filters): LetterRecovery {
  function report(message: string, fields: (keyof typeof names | "useAll")[] = [], invalidInput = false): LetterRecovery {
    return { message, invalidInput, actions: [
      { field: "letters", label: "Edit tiles" },
      ...[...new Set(fields)].slice(0, 3).map((field): RecoveryAction => invalidInput
        ? { field, label: `Edit ${field === "useAll" ? "Use all tiles" : names[field]}` }
        : { field, label: field === "useAll" ? "Allow shorter words" : `Remove ${names[field]}`, value: field === "useAll" ? false : "" }),
    ] };
  }
  let rack: string;
  try { rack = letters(input, true); }
  catch { return report("Use English letters A–Z, with ? or * for each blank tile.", [], true); }
  const blanks = (rack.match(/[?*]/g) ?? []).length;
  if (rack.length > 20 || blanks > 2)
    return report("Enter up to 20 tiles with at most two blanks. Each ? or * is one tile.", [], true);
  for (const field of ["starts", "ends", "contains", "excludes"] as const) {
    try { letters(filters[field]); }
    catch { return report(`Use English letters A–Z in ${names[field]}. Blanks belong in your rack.`, [field], true); }
  }
  let f: Filters;
  try { f = validateFilters(filters); }
  catch (error) { return report(error instanceof Error ? error.message : "Check your word lengths.", ["min", "max"], true); }
  const min = f.min ?? 2;
  if (min > rack.length)
    return report(`Your rack has ${rack.length} ${rack.length === 1 ? "tile" : "tiles"}, but the minimum word length is ${min}. Blanks each count as one tile.`, f.min === undefined ? [] : ["min"]);
  if (f.useAll && rack.length > (f.max ?? 45))
    return report(`Use all tiles requires a ${rack.length}-letter word, but the maximum length is ${f.max}.`, ["useAll", "max"]);
  const excluded = new Set(f.excludes);
  const excludedTiles = [...rack].filter((letter) => excluded.has(letter));
  if (f.useAll && excludedTiles.length)
    return report(`Use all tiles needs every tile, but Exclude letters rules out ${[...new Set(excludedTiles)].join(", ").toUpperCase()} from your rack.`, ["useAll", "excludes"]);
  const usable = excluded.size === 26 ? 0 : rack.length - excludedTiles.length;
  if (min > usable)
    return report(`Only ${usable} ${usable === 1 ? "tile remains" : "tiles remain"} usable after excluded letters, but a word needs at least ${min}.`, f.min === undefined ? ["excludes"] : ["excludes", "min"]);
  const requiredFields = ["starts", "ends", "contains"] as const;
  const overlap = requiredFields.filter((field) => [...(f[field] ?? "")].some((letter) => excluded.has(letter)));
  if (overlap.length)
    return report("Some letters are both required by your conditions and excluded. Remove one condition to try again.", ["excludes", ...overlap]);
  const maximum = Math.min(rack.length, f.max ?? 20);
  for (const field of requiredFields) {
    if ((f[field]?.length ?? 0) > maximum)
      return report(`Your ${names[field]} need at least ${f[field]!.length} letter positions, but this search allows at most ${maximum}.`, [field, ...(f.max !== undefined && f.max < rack.length ? ["max" as const] : [])]);
  }
  const starts = f.starts ?? "";
  const ends = f.ends ?? "";
  const contains = counts(f.contains ?? "");
  const available = counts(rack.replace(/[?*]/g, ""));
  const limit = Math.min(maximum, usable);
  let minimumPositions = Infinity;
  let fewestMissing = Infinity;
  let missing: [string, number][] = [];

  // CA and AT share an A in CAT, but need separate As in a four-letter word.
  // Check every allowed length before blaming a missing tile.
  const shortest = f.useAll ? rack.length : Math.max(min, starts.length, ends.length);
  for (let length = shortest; length <= limit; length++) {
    const shared = Math.max(0, starts.length + ends.length - length);
    if (shared && !starts.endsWith(ends.slice(0, shared))) continue;
    const required = counts(starts + ends.slice(shared));
    for (const [letter, count] of contains)
      required.set(letter, Math.max(required.get(letter) ?? 0, count));
    const positions = [...required.values()].reduce((sum, n) => sum + n, 0);
    minimumPositions = Math.min(minimumPositions, positions);
    if (positions > length) continue;
    const deficits: [string, number][] = [];
    let total = 0;
    for (const [letter, count] of required) {
      const deficit = count - (available.get(letter) ?? 0);
      if (deficit > 0) {
        deficits.push([letter, deficit]);
        total += deficit;
      }
    }
    if (total < fewestMissing) {
      fewestMissing = total;
      missing = deficits;
    }
    if (total <= blanks) break;
  }
  if (minimumPositions === Infinity)
    return report("The starting and ending letters conflict where they overlap. Try a different beginning or ending.", ["starts", "ends"]);
  if (fewestMissing === Infinity) {
    const message = minimumPositions > limit
      ? `Your conditions require at least ${minimumPositions} letter positions, but this search allows at most ${limit}.`
      : "The beginning and ending leave too few spaces for the other required letters.";
    return report(message, requiredFields.filter((field) => !!f[field]));
  }
  if (fewestMissing > blanks) {
    const relevant = requiredFields.filter((field) => missing.some(([letter]) => f[field]?.includes(letter)));
    const needed = missing.map(([letter, count]) => `${letter.toUpperCase()} × ${count}`).join(", ");
    const remaining = fewestMissing - blanks;
    const coverage = blanks ? ` Your ${blanks === 1 ? "blank covers one" : "two blanks cover two"}. You still need ${remaining} more.` : "";
    const reason = shortest >= starts.length + ends.length && missing.some(([letter]) => starts.includes(letter) && ends.includes(letter))
      ? "The beginning and ending need separate tiles. " : "";
    return report(`${reason}Your rack has ${fewestMissing} missing ${fewestMissing === 1 ? "copy" : "copies"} (${needed}).${coverage}`, relevant);
  }
  const active = ["useAll", "contains", "ends", "starts", "excludes", "min", "max"] as const;
  return report("No entry in this dictionary matches your tiles and all selected conditions. Change one condition at a time to keep your other clues.", active.filter((field) => !!f[field]));
}

export function anagramRecovery(input: string, mode: "single" | "two", options: TwoWordOptions = {}): LetterRecovery {
  let invalidInput = false;
  let value = "";
  let message = mode === "two"
    ? "No dictionary pair matches all these conditions while using every input letter. Try removing one restriction; the other settings will stay in place."
    : "No single dictionary entry uses all these letters. Recheck repeated letters, or try finding shorter words in Word Unscrambler.";
  try {
    value = letters(input);
    if (value.length > 20) throw new Error("Enter up to 20 letters.");
    if (mode === "two") prepareTwoWordSearch(input, options);
  } catch (error) {
    invalidInput = true;
    message = error instanceof Error ? error.message : "Check your letters and options.";
  }
  const actions: RecoveryAction[] = [{ field: "letters", label: "Edit letters" }];
  if (mode === "two") {
    if (options.requiredWord?.trim()) actions.push({ field: "requiredWord", label: "Remove required word", value: "" });
    if (options.excludedWords?.trim()) actions.push({ field: "excludedWords", label: "Remove excluded words", value: "" });
    if (invalidInput) {
      actions.push({ field: "minWordLength", label: "Review word lengths" });
      if (options.requiredWord?.trim()) actions.push({ field: "requiredWord", label: "Edit required word" });
    }
    // With a valid required word the other word's length is already fixed.
    if ((invalidInput || !options.requiredWord?.trim()) && value.length >= 4 && value.length <= 20) {
      if ((options.minWordLength ?? 3) > 2) actions.push({ field: "minWordLength", label: "Allow 2-letter words", value: "2" });
      if (options.maxWordLength !== undefined && options.maxWordLength < 18)
        actions.push({ field: "maxWordLength", label: "Use any maximum length", value: "" });
    }
  }
  let handoff: LetterRecovery["handoff"];
  try {
    const rack = letters(input, true);
    const blanks = (rack.match(/[?*]/g) ?? []).length;
    if (rack.length >= 2 && rack.length <= 20 && blanks <= 2) {
      handoff = { href: `/word-unscrambler/#letters=${encodeURIComponent(rack.toUpperCase())}`, label: blanks ? "Use blank tiles in Word Unscrambler" : "Find shorter words in Word Unscrambler" };
      if (blanks) message = "Anagram Solver needs known letters. Use Word Unscrambler to search with blank tiles.";
    }
  } catch { /* Invalid rack characters also need editing in the destination. */ }
  return { message, actions, invalidInput, handoff };
}
