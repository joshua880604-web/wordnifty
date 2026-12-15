import type { ToolSlug } from "./tools";
import type { Filters } from "../lib/filters";
import type { Feedback } from "../lib/five-letter-helper";
import type { TwoWordOptions } from "../lib/two-word-anagrams";
import { collectionSearches } from "./collection-searches";

interface SearchExample {
  id: string;
  tool: ToolSlug;
  input?: string;
  filters?: Filters;
  anagramMode?: "single" | "two";
  anagramOptions?: TwoWordOptions;
  rounds?: readonly { guess: string; feedback: readonly Feedback[] }[];
}

export const searchExamples: readonly SearchExample[] = [
  ...collectionSearches,
  {
    id: "book-tiles",
    tool: "word-unscrambler",
    input: "BOOK",
    filters: { min: 3, max: 4 },
  },
  {
    id: "blank-tile",
    tool: "word-unscrambler",
    input: "CT?",
    filters: { min: 3, max: 3, starts: "C", ends: "T" },
  },
  { id: "listed-phrase", tool: "anagram-solver", input: "CREAM ICE", anagramMode: "two" },
  { id: "listen-anagrams", tool: "anagram-solver", input: "LISTEN" },
  {
    id: "two-word-anagrams",
    tool: "anagram-solver",
    input: "RAIL SAFETY",
    anagramMode: "two",
    anagramOptions: { minWordLength: 5, maxWordLength: 5 },
  },
  {
    id: "required-word-anagram",
    tool: "anagram-solver",
    input: "RAIL SAFETY",
    anagramMode: "two",
    anagramOptions: { requiredWord: "FAIRY" },
  },
  { id: "known-positions", tool: "word-finder", input: "C?T" },
  {
    id: "positions-and-exclusions",
    tool: "word-finder",
    input: "C?A?E",
    filters: { min: 5, max: 5, excludes: "R" },
  },
  {
    id: "no-repeated-letters",
    tool: "word-finder",
    filters: { min: 5, max: 5, starts: "C", unique: true },
  },
  {
    id: "contains-letters",
    tool: "word-finder",
    filters: { min: 5, max: 5, contains: "AB" },
  },
  {
    id: "contains-sequence",
    tool: "word-finder",
    filters: { min: 5, max: 5, sequence: "AB" },
  },
  {
    id: "next-guess-comparison",
    tool: "five-letter-word-helper",
    rounds: [
      {
        guess: "might",
        feedback: ["gray", "green", "green", "green", "green"],
      },
    ],
  },
  {
    id: "repeated-letter-clues",
    tool: "five-letter-word-helper",
    rounds: [
      {
        guess: "allee",
        feedback: ["green", "yellow", "gray", "gray", "green"],
      },
    ],
  },
  {
    id: "two-round-clues",
    tool: "five-letter-word-helper",
    rounds: [
      {
        guess: "allee",
        feedback: ["green", "yellow", "gray", "gray", "green"],
      },
      {
        guess: "paper",
        feedback: ["yellow", "yellow", "green", "yellow", "gray"],
      },
    ],
  },
];

export function searchExampleHref(id: string) {
  const example = searchExamples.find((entry) => entry.id === id);
  if (!example) throw new Error(`Unknown search example: ${id}`);
  return `/${example.tool}/#example=${encodeURIComponent(example.id)}`;
}
