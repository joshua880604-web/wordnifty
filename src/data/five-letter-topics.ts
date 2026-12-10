import type { Filters } from "../lib/filters";

interface FiveLetterTopic {
  slug: string;
  label: string;
  group: "positions" | "vowels" | "letters";
  pattern?: string;
  filters: Filters;
  examplePattern: string;
  examples: readonly string[];
  searches: readonly string[];
}

export const fiveLetterTopics: readonly FiveLetterTopic[] = [
  {
    slug: "5-letter-words-with-z",
    label: "Z anywhere",
    group: "letters",
    filters: { contains: "Z" },
    examplePattern: "??Z??",
    examples: ["AZURE", "BLAZE", "FROZE", "GLAZE", "PRIZE", "ZEBRA"],
    searches: ["z-starting-z", "z-third", "z-no-repeats"],
  },
  {
    slug: "5-letter-words-with-no-repeating-letters",
    label: "No repeated letters",
    group: "letters",
    filters: { unique: true },
    examplePattern: "S???E",
    examples: ["ABOUT", "BRAIN", "CRANE", "OCEAN", "SHINE", "STORM"],
    searches: ["unique-starting-s", "unique-ending-e", "unique-three-vowels"],
  },
  {
    slug: "5-letter-words-with-a-in-the-middle",
    label: "A in the middle",
    group: "positions",
    pattern: "??A??",
    filters: {},
    examplePattern: "?RA?E",
    examples: ["BRAIN", "CRANE", "GRACE", "PLANT", "SHAPE", "TRAIN"],
    searches: ["middle-a-ear", "middle-a-oat", "middle-a-ending-e"],
  },
  {
    slug: "5-letter-words-with-e-in-the-middle",
    label: "E in the middle",
    group: "positions",
    pattern: "??E??",
    filters: {},
    examplePattern: "??E?R",
    examples: ["AHEAD", "BREAD", "CHEER", "FRESH", "SHELF", "TREND"],
    searches: ["middle-e-ending-r", "middle-e-pair-second", "middle-e-pair-third"],
  },
  {
    slug: "5-letter-words-with-i-in-the-middle",
    label: "I in the middle",
    group: "positions",
    pattern: "??I??",
    filters: {},
    examplePattern: "??I?E",
    examples: ["BRICK", "CHILD", "DRINK", "QUICK", "SHINE", "SMILE"],
    searches: ["middle-i-ending-e", "middle-i-starting-s", "middle-i-only-vowel"],
  },
  {
    slug: "5-letter-words-with-o-in-the-middle",
    label: "O in the middle",
    group: "positions",
    pattern: "??O??",
    filters: {},
    examplePattern: "??O?E",
    examples: ["ABOVE", "ALONE", "BROWN", "CHOSE", "STONE", "WHOLE"],
    searches: ["middle-o-containing-e", "middle-o-pair-second", "middle-o-pair-third"],
  },
  {
    slug: "5-letter-words-with-most-vowels",
    label: "The most vowels",
    group: "vowels",
    filters: { vowels: 4, vowelMode: "occurrences" },
    examplePattern: "QUEUE",
    examples: ["ADIEU", "AUDIO", "EERIE", "OUIJA", "QUEUE"],
    searches: ["vowels-four-occurrences", "vowels-four-kinds", "vowels-three-occurrences"],
  },
  {
    slug: "5-letter-words-with-no-vowels",
    label: "No vowels",
    group: "vowels",
    filters: { vowels: 0 },
    examplePattern: "CRYPT",
    examples: ["CRYPT", "GLYPH", "HYMNS", "LYMPH", "MYTHS", "NYMPH"],
    searches: ["vowels-none", "vowels-none-or-y", "vowels-none-starting-s"],
  },
];
