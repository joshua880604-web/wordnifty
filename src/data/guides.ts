import type { ToolSlug } from "./tools";

interface Guide {
  slug: string;
  title: string;
  description: string;
  summary: string;
  tools: readonly ToolSlug[];
  sections: readonly { id: string; label: string }[];
}

export const guides: readonly Guide[] = [
  {
    slug: "how-to-unscramble-words",
    title: "How to Unscramble Words",
    description:
      "Learn how to unscramble words using letter counts, blank tiles, and length filters. Compare shorter tile words with exact anagrams and try worked examples.",
    summary:
      "Choose between using some letters and using every letter. Work through repeated tiles, blanks, and simple ways to narrow your search.",
    tools: ["word-unscrambler", "anagram-solver"],
    sections: [
      { id: "choose-a-tool", label: "Choose the right tool" },
      { id: "two-word-anagrams", label: "Make two-word anagrams" },
      { id: "count-your-letters", label: "Count repeated letters" },
      { id: "use-a-blank", label: "Use a blank tile" },
      { id: "narrow-your-search", label: "Narrow the results" },
      { id: "check-the-dictionary", label: "Check missing matches" },
    ],
  },
  {
    slug: "word-finder-patterns-and-filters",
    title: "Word Finder Patterns and Filters",
    description:
      "Use word finder patterns, included letters, consecutive sequences, and exclusions correctly. See how C?T, AB, repeated letters, and vowel filters work.",
    summary:
      "Learn the difference between fixed positions, letters in any order, and consecutive fragments, then combine clues without making them conflict.",
    tools: ["word-finder"],
    sections: [
      { id: "fixed-positions", label: "Match known positions" },
      { id: "letters-or-sequence", label: "Letters or a sequence?" },
      { id: "beginnings-and-endings", label: "Add a beginning or ending" },
      { id: "repeats-and-exclusions", label: "Repeats and exclusions" },
      { id: "resolve-conflicts", label: "Resolve conflicting clues" },
    ],
  },
  {
    slug: "repeated-letters-and-color-clues",
    title: "Repeated Letters and Color Clues",
    description:
      "Understand green, yellow, and gray clues when a five-letter guess repeats a letter. Follow an APPLE example and load one-round or two-round feedback.",
    summary:
      "A gray copy can limit a letter that also appears green or yellow. Follow two worked guesses and learn how to keep the full feedback history.",
    tools: ["five-letter-word-helper"],
    sections: [
      { id: "read-the-colors", label: "Read the three colors" },
      { id: "worked-example", label: "Work through ALLEE" },
      { id: "add-a-round", label: "Add another round" },
      { id: "enter-your-feedback", label: "Enter your own clues" },
      { id: "next-guess", label: "Compare your next guess" },
      { id: "avoid-common-mistakes", label: "Avoid common mistakes" },
    ],
  },
];

export function getGuide(slug: string) {
  const guide = guides.find((entry) => entry.slug === slug);
  if (!guide) throw new Error(`Unknown guide: ${slug}`);
  return guide;
}
