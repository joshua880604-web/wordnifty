/// <reference lib="webworker" />
import { relatedWords } from "../lib/word-relations";
import { Dictionary } from "../lib/dictionary";
import { rackFilterCounts, unscramble } from "../lib/unscramble";
import { anagram } from "../lib/anagram";
import {
  prepareTwoWordSearch,
  twoWordAnagrams,
  pairDiagnosis,
  type TwoWordOptions,
} from "../lib/two-word-anagrams";
import { finderAlternatives, type FinderAlternatives } from "../lib/finder-insights";
import { wordFinder } from "../lib/word-finder";
import { candidateHistory, type Round } from "../lib/five-letter-helper";
import {
  EXPLORATION_WORDS,
  recommendNextGuesses,
  type GuessAnalysis,
} from "../lib/next-guess";
import { letters, validateFilters, type Filters } from "../lib/filters";
import type { ToolSlug } from "../data/tools";
import { commonFirst } from "../lib/frequency";
import { sortWords } from "../lib/filters";

type Manifest = {
  count: number;
  files: Record<string, { file: string; count: number }>;
};
const dictionary = new Dictionary();
const loading = new Map<number, Promise<void>>();
let manifestPromise: Promise<Manifest> | undefined;
let latestRequest = 0;
const frequencyScores = new Map<string, number>();
const frequencyLoading = new Map<number, Promise<void>>();
const frequencyLoaded = new Set<number>();
let frequencyManifest: Promise<Manifest> | undefined;
const phraseFiles = new Map<number, Promise<Set<string>>>();
function loadPhrases(length: number) {
  const cached = phraseFiles.get(length);
  if (cached) return cached;
  const request = fetch(`/phrases/oewn-2025-${length}.json`)
    .then(async (response) => {
      if (!response.ok) throw new Error("Phrase download failed");
      const data = await response.json();
      if (!Array.isArray(data) || data.some((phrase) =>
        typeof phrase !== "string" || phrase.length !== length + 1 ||
        !/^[a-z]{2,18} [a-z]{2,18}$/.test(phrase)))
        throw new Error("Invalid phrase data");
      return new Set<string>(data);
    })
    .catch((error) => {
      phraseFiles.delete(length);
      throw error;
    });
  phraseFiles.set(length, request);
  return request;
}

async function loadFrequency(length: number) {
  if (frequencyLoaded.has(length)) return;
  frequencyManifest ??= fetch("/frequency/manifest.json")
    .then((r) => {
      if (!r.ok) throw new Error("Frequency download failed");
      return r.json();
    })
    .catch((error) => {
      frequencyManifest = undefined;
      throw error;
    });
  const manifest = await frequencyManifest;
  const shard = manifest.files[length];
  if (!shard) {
    frequencyLoaded.add(length);
    return;
  }
  if (!frequencyLoading.has(length))
    frequencyLoading.set(
      length,
      fetch(`/frequency/${shard.file}`)
        .then(async (r) => {
          if (!r.ok) throw new Error("Frequency download failed");
          const data = await r.json();
          if (
            !data ||
            Array.isArray(data) ||
            typeof data !== "object" ||
            Object.keys(data).length !== shard.count ||
            Object.entries(data).some(
              ([word, score]) =>
                !/^[a-z]+$/.test(word) ||
                word.length !== length ||
                typeof score !== "number" ||
                !Number.isInteger(score) ||
                score < 300 ||
                score > 900,
            )
          )
            throw new Error("Invalid frequency data");
          for (const [word, score] of Object.entries(data))
            frequencyScores.set(word, score as number);
          frequencyLoaded.add(length);
        })
        .finally(() => {
          frequencyLoading.delete(length);
        }),
    );
  await frequencyLoading.get(length);
}
function getManifest() {
  manifestPromise ??= fetch("/dictionary/manifest.json")
    .then((response) => {
      if (!response.ok)
        throw new Error(
          "Could not load the word list. Check your connection and try again.",
        );
      return response.json();
    })
    .catch((error) => {
      manifestPromise = undefined;
      throw error;
    });
  return manifestPromise;
}
async function load(length: number, manifest: Manifest) {
  const shard = manifest.files[length];
  if (!shard || dictionary.byLength.has(length)) return;
  if (!loading.has(length)) {
    loading.set(
      length,
      fetch(`/dictionary/${shard.file}`)
        .then(async (response) => {
          if (!response.ok)
            throw new Error(
              "Word list download failed. Check your connection and try again.",
            );
          const words = await response.json();
          if (
            !Array.isArray(words) ||
            words.length !== shard.count ||
            words.some(
              (word) =>
                typeof word !== "string" ||
                word.length !== length ||
                !/^[a-z]+$/.test(word),
            )
          )
            throw new Error(
              "Word list is incomplete. Please reload and try again.",
            );
          dictionary.add(length, words);
        })
        .finally(() => {
          loading.delete(length);
        }),
    );
  }
  await loading.get(length);
}
self.onmessage = async (
  event: MessageEvent<{ relatedWord: string } | {
    id: number;
    tool: ToolSlug;
    input: string;
    filters: Filters;
    rounds: Round[];
    anagramMode?: "single" | "two";
    anagramOptions?: TwoWordOptions;
    suggestNextGuess?: boolean;
    allowExploration?: boolean;
  }>,
) => {
  if ("relatedWord" in event.data) {
    const word = event.data.relatedWord;
    const port = event.ports[0];
    try {
      if (!/^[a-z]{2,45}$/.test(word)) throw new Error("Invalid word");
      await load(word.length, await getManifest());
      // Frequency affects ordering only.
      await loadFrequency(word.length).catch(() => undefined);
      port.postMessage(relatedWords(dictionary, word, frequencyScores));
    } catch {
      port.postMessage(null);
    } finally {
      port.close();
    }
    return;
  }
  const {
    id,
    tool,
    input,
    filters,
    rounds,
    anagramMode,
    anagramOptions,
    suggestNextGuess,
    allowExploration,
  } = event.data;
  latestRequest = id;
  try {
    const normalized = validateFilters(filters);
    const value = letters(input, tool !== "anagram-solver");
    const pairQuery =
      tool === "anagram-solver" && anagramMode === "two"
        ? prepareTwoWordSearch(input, anagramOptions)
        : undefined;
    if (tool === "anagram-solver" && value.length > 20)
      throw new Error("Enter up to 20 letters.");
    if (
      tool === "word-unscrambler" &&
      (value.length > 20 || (value.match(/[?*]/g)?.length ?? 0) > 2)
    )
      throw new Error("Enter up to 20 letters with at most two blank tiles.");
    if (
      tool === "word-finder" &&
      value &&
      ((normalized.min && value.length < normalized.min) ||
        (normalized.max && value.length > normalized.max))
    )
      throw new Error(
        "Pattern length must agree with the selected word length.",
      );
    const manifest = await getManifest();
    if (id !== latestRequest) return;
    const lengths = Object.keys(manifest.files)
      .map(Number)
      .filter((length) => {
        if (tool === "five-letter-word-helper") return length === 5;
        if (tool === "anagram-solver")
          return pairQuery
            ? pairQuery.lengths.includes(length)
            : length === value.length;
        if (tool === "word-finder" && value) return length === value.length;
        if (tool === "word-unscrambler" && normalized.useAll)
          return length === value.length;
        return (
          length >= (normalized.min ?? 2) &&
          length <=
            Math.min(
              normalized.max ?? 45,
              tool === "word-unscrambler" ? value.length : 45,
            )
        );
      });
    await Promise.all(lengths.map((length) => load(length, manifest)));
    // A newer query can arrive while a dictionary shard is downloading.
    if (id !== latestRequest) return;
    let words: string[];
    let truncated = false;
    let frequencyUnavailable = false;
    let phrasesUnavailable = false;
    let listedPairs: string[] = [];
    let pairProblem: string | undefined;
    let guessAnalysis: GuessAnalysis | undefined;
    let alternatives: FinderAlternatives | undefined;
    let roundCounts: number[] | undefined;
    let rackCounts: Record<string, number> | undefined;
    if (tool === "word-unscrambler") {
      words = unscramble(dictionary, input, filters);
      if (!words.length) rackCounts = rackFilterCounts(dictionary, input, filters);
    } else if (tool === "anagram-solver") {
      if (pairQuery) {
        const [phrases] = await Promise.all([
          loadPhrases(value.length).catch(() => {
            phrasesUnavailable = true;
            return new Set<string>();
          }),
          filters.sort === "common" && Promise.all(lengths.map(loadFrequency))
            .catch(() => { frequencyUnavailable = true; }),
        ]);
        if (id !== latestRequest) return;
        const result = twoWordAnagrams(dictionary, input, anagramOptions, {
          phrases,
          scores: frequencyUnavailable ? undefined : frequencyScores,
          sort: filters.sort,
        });
        words = result.words;
        truncated = result.truncated;
        listedPairs = words.filter((pair) => phrases.has(pair));
        if (!words.length) pairProblem = pairDiagnosis(dictionary, pairQuery);
      } else words = anagram(dictionary, input, filters.sort);
    } else if (tool === "word-finder") {
      words = wordFinder(dictionary, input, filters);
      if (!words.length) alternatives = finderAlternatives(dictionary, input, filters);
    } else {
      const history = candidateHistory(dictionary, rounds);
      words = history.words;
      roundCounts = history.counts;
      if (suggestNextGuess) {
        const available = new Set(dictionary.byLength.get(5));
        guessAnalysis = await recommendNextGuesses(
          words,
          EXPLORATION_WORDS.filter((word) => available.has(word)),
          rounds.map((r) => r.guess),
          rounds.length < 5 && !!allowExploration,
          async () => {
            await new Promise<void>((resolve) => setTimeout(resolve, 0));
            return id === latestRequest;
          },
        );
        if (!guessAnalysis || id !== latestRequest) return;
      }
    }
    if (!pairQuery && filters.sort === "common" && words.length) {
      try {
        const resultLengths = [
          ...new Set(
            words.flatMap((word) => word.split(" ").map((part) => part.length)),
          ),
        ];
        await Promise.all(resultLengths.map(loadFrequency));
        words = commonFirst(words, frequencyScores);
      } catch {
        // Optional ranking must never turn valid matches into a search error.
        frequencyUnavailable = true;
        words = sortWords(words, "alpha");
      }
    } else if (!pairQuery && (filters.sort === "length" || filters.sort === "alpha"))
      words = sortWords(words, filters.sort);
    if (id !== latestRequest) return;
    self.postMessage({
      id,
      words,
      truncated,
      guessAnalysis,
      roundCounts,
      alternatives,
      rackCounts,
      listedPairs,
      phrasesUnavailable,
      pairProblem,
      total: manifest.count,
      frequencyUnavailable,
    });
  } catch (error) {
    if (id !== latestRequest) return;
    self.postMessage({
      id,
      error:
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
    });
  }
};
