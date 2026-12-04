import type { ToolSlug } from "./tools";
import type { Filters } from "../lib/filters";
import type { Feedback } from "../lib/five-letter-helper";

interface SearchExample {
  id: string;
  tool: ToolSlug;
  input?: string;
  filters?: Filters;
  rounds?: readonly { guess: string; feedback: readonly Feedback[] }[];
}

export const searchExamples: readonly SearchExample[] = [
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
  { id: "listen-anagrams", tool: "anagram-solver", input: "LISTEN" },
  { id: "known-positions", tool: "word-finder", input: "C?T" },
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
