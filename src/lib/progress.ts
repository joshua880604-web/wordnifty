import type { Round } from "./five-letter-helper";

export const PROGRESS_TTL = 7 * 24 * 60 * 60 * 1000;
export const PROGRESS_FIELDS = [
  "letters",
  "min",
  "max",
  "length",
  "starts",
  "ends",
  "contains",
  "excludes",
  "sequence",
  "unique",
  "vowels",
  "vowelMode",
  "excludeY",
  "useAll",
  "anagramMode",
  "minWordLength",
  "maxWordLength",
  "requiredWord",
  "excludedWords",
  "sort",
  "exploration",
  "hardMode",
] as const;
export interface ToolProgress {
  fields: Record<string, string | boolean>;
  rounds: Round[];
}

export function readProgress(
  raw: string | null,
  now = Date.now(),
): ToolProgress | undefined {
  if (!raw || raw.length > 12_000) return undefined;
  try {
    const saved = JSON.parse(raw);
    if (
      saved.version !== 1 ||
      !Number.isFinite(saved.updatedAt) ||
      saved.updatedAt > now + 60_000 ||
      now - saved.updatedAt > PROGRESS_TTL ||
      !saved.state
    )
      return undefined;
    const { fields, rounds } = saved.state;
    if (
      !fields ||
      typeof fields !== "object" ||
      Array.isArray(fields) ||
      !Array.isArray(rounds) ||
      rounds.length > 6
    )
      return undefined;
    const clean: ToolProgress["fields"] = {};
    for (const key of PROGRESS_FIELDS) {
      const value = fields[key];
      if (value === undefined) continue;
      if (
        typeof value !== "boolean" &&
        (typeof value !== "string" ||
          value.length > (key === "excludedWords" ? 200 : 90))
      )
        return undefined;
      if (
        ["unique", "useAll", "exploration", "hardMode", "excludeY"].includes(key)
          ? typeof value !== "boolean"
          : typeof value !== "string"
      )
        return undefined;
      clean[key] = value;
    }
    if (
      rounds.some(
        (r: Round) =>
          !r ||
          typeof r.guess !== "string" ||
          !/^[a-z]{5}$/i.test(r.guess) ||
          !Array.isArray(r.feedback) ||
          r.feedback.length !== 5 ||
          r.feedback.some(
            (color) => !["gray", "yellow", "green"].includes(color),
          ),
      )
    )
      return undefined;
    return {
      fields: clean,
      rounds: rounds.map((r: Round) => ({
        guess: r.guess.toLowerCase(),
        feedback: [...r.feedback],
      })),
    };
  } catch {
    return undefined;
  }
}

export function encodeProgress(state: ToolProgress, now = Date.now()) {
  return JSON.stringify({ version: 1, updatedAt: now, state });
}
