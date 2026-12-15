import { Dictionary, signature } from "./dictionary";
import { letters, type Filters } from "./filters";
import { commonFirst, type FrequencyScores } from "./frequency";

export const TWO_WORD_RESULT_LIMIT = 1_000;
export interface TwoWordOptions {
  minWordLength?: number;
  maxWordLength?: number;
  requiredWord?: string;
  excludedWords?: string;
}

function counts(text: string) {
  const result = new Uint8Array(26);
  for (const letter of text) result[letter.charCodeAt(0) - 97]++;
  return result;
}

export function prepareTwoWordSearch(
  input: string,
  options: TwoWordOptions = {},
) {
  const value = letters(input);
  if (value.length > 20)
    throw new Error("Use up to 20 letters for two-word anagrams.");
  const min = options.minWordLength ?? 3;
  const max = options.maxWordLength ?? 18;
  if (!Number.isInteger(min) || min < 2 || min > 10)
    throw new Error(
      "Minimum letters per word must be a whole number from 2 to 10.",
    );
  if (!Number.isInteger(max) || max < 2 || max > 18)
    throw new Error(
      "Maximum letters per word must be a whole number from 2 to 18.",
    );
  if (min > max)
    throw new Error("Minimum letters per word must not exceed the maximum.");
  const required = (options.requiredWord ?? "").trim().toLowerCase();
  if (required && !/^[a-z]{2,18}$/.test(required))
    throw new Error(
      "Require one complete word of 2–18 English letters, without spaces.",
    );
  const excluded = new Set(
    (options.excludedWords ?? "")
      .trim()
      .toLowerCase()
      .split(/[\s,]+/)
      .filter(Boolean),
  );
  if (
    excluded.size > 25 ||
    [...excluded].some((word) => !/^[a-z]+$/.test(word))
  )
    throw new Error(
      "Exclude up to 25 complete words, separated by spaces or commas.",
    );
  if (required && excluded.has(required))
    throw new Error(
      "The required word is also excluded. Remove it from one of these fields.",
    );
  const available = counts(value);
  if (!value)
    return {
      value,
      min,
      max,
      required,
      excluded,
      available,
      lengths: [] as number[],
    };
  if (value.length < 2 * min)
    throw new Error(
      `Two words need at least ${2 * min} letters with this minimum. Add letters or lower Min. letters per word.`,
    );
  if (value.length > 2 * max)
    throw new Error(
      `Two words of at most ${max} letters cannot use all ${value.length} input letters. Increase Max. letters per word.`,
    );
  if (required) {
    if (
      required.length < min ||
      required.length > max ||
      value.length - required.length < min ||
      value.length - required.length > max
    )
      throw new Error(
        "The required word and its remaining letters must both fit your word-length limits.",
      );
    const needed = counts(required);
    const missing = [...needed].flatMap((count, i) =>
      count > available[i] ? [`${String.fromCharCode(65 + i)} × ${count - available[i]}`] : [],
    );
    if (missing.length)
      throw new Error(`The required word needs letters or extra copies (${missing.join(", ")}).`);
  }
  const lengths = required
    ? [...new Set([required.length, value.length - required.length])].sort(
        (a, b) => a - b,
      )
    : Array.from(
        { length: Math.min(max, value.length - min) - min + 1 },
        (_, i) => min + i,
      ).filter(
        (length) =>
          value.length - length >= min && value.length - length <= max,
      );
  return { value, min, max, required, excluded, available, lengths };
}

interface PairRanking {
  phrases: ReadonlySet<string>;
  scores?: FrequencyScores;
  sort: Filters["sort"];
}

export function shortLength(pair: string) {
  const space = pair.indexOf(" ");
  return Math.min(space, pair.length - space - 1);
}

// An unordered match can have a recorded spelling in the opposite direction.
// Keep one result even if both directions occur in the source.
function orderPairs(pairs: string[], ranking?: PairRanking) {
  if (!ranking) return pairs.sort();
  const { phrases, scores, sort } = ranking;
  const oriented = pairs.map((pair) => {
    if (phrases.has(pair)) return pair;
    const reversed = pair.split(" ").reverse().join(" ");
    return phrases.has(reversed) ? reversed : pair;
  });
  if (sort === "length")
    return oriented.sort((a, b) => shortLength(b) - shortLength(a) || a.localeCompare(b));
  if (sort !== "common") return oriented.sort();
  const ordered = scores ? commonFirst(oriented, scores) : oriented.sort();
  return ordered.sort((a, b) => Number(phrases.has(b)) - Number(phrases.has(a)));
}

export function pairDiagnosis(dictionary: Dictionary, query: ReturnType<typeof prepareTwoWordSearch>) {
  if (!query.required) return;
  const word = query.required;
  if (!dictionary.byLength.get(word.length)?.includes(word))
    return `${word.toUpperCase()} is absent from this word list. Change the required word or remove it.`;
  let rest = query.value;
  for (const letter of word) rest = rest.replace(letter, "");
  const partners = dictionary.matchingSignature(rest);
  const detail = `${word.toUpperCase()} leaves ${rest.toUpperCase()} for the other word.`;
  if (!partners.length) return `${detail} No word in this list uses exactly those remaining letters.`;
  if (partners.every((partner) => query.excluded.has(partner)))
    return `${detail} Your exclusions block ${partners.length === 1 ? "the only match" : "all " + partners.length + " matches"} (${partners.map((partner) => partner.toUpperCase()).join(", ")}).`;
}

export function twoWordAnagrams(
  dictionary: Dictionary,
  input: string,
  options: TwoWordOptions = {},
  ranking?: PairRanking,
) {
  const query = prepareTwoWordSearch(input, options);
  // Build only input-compatible groups. Indexing every loaded dictionary word
  // or comparing all word pairs would waste memory and grow quadratically.
  const index = new Map<string, string[]>();
  const used = new Uint8Array(26);
  for (const length of query.lengths) {
    for (const word of dictionary.byLength.get(length) ?? []) {
      if (query.excluded.has(word)) continue;
      used.fill(0);
      let fits = true;
      for (let i = 0; i < word.length; i++) {
        const letter = word.charCodeAt(i) - 97;
        if (++used[letter] > query.available[letter]) {
          fits = false;
          break;
        }
      }
      if (!fits) continue;
      const key = signature(word);
      const group = index.get(key) ?? [];
      group.push(word);
      index.set(key, group);
    }
  }
  let result: string[] = [];
  let truncated = false;
  const keys = query.required
    ? [signature(query.required)]
    : [...index.keys()].sort();
  for (const key of keys) {
    const first = query.required
      ? index.get(key)?.includes(query.required)
        ? [query.required]
        : []
      : index.get(key)!;
    if (!first.length) continue;
    const remaining = query.available.slice();
    for (const letter of key) remaining[letter.charCodeAt(0) - 97]--;
    const complement = [...remaining]
      .map((count, i) => String.fromCharCode(97 + i).repeat(count))
      .join("");
    if (!query.required && key > complement) continue;
    const second = index.get(complement);
    if (!second) continue;
    for (const a of first) {
      for (const b of second) {
        if (!query.required && key === complement && a > b) continue;
        // Keep the best K across batches, including phrases discovered late.
        if (result.length === 2 * TWO_WORD_RESULT_LIMIT) {
          result = orderPairs(result, ranking).slice(0, TWO_WORD_RESULT_LIMIT);
          truncated = true;
        }
        result.push(a <= b ? `${a} ${b}` : `${b} ${a}`);
      }
    }
  }
  return {
    words: orderPairs(result, ranking).slice(0, TWO_WORD_RESULT_LIMIT),
    truncated: truncated || result.length > TWO_WORD_RESULT_LIMIT,
  };
}
