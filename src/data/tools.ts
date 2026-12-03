export const tools = [
  {
    slug: "word-unscrambler",
    name: "Word Unscrambler",
    short: "Unscrambler",
    icon: "Aa",
    title: "Turn your letters into possibilities.",
    description:
      "Unscramble letters into English words. Add blank tiles, refine by length, and find the word that fits.",
    card: "A jumble of letters. A whole world of words. Find every word hiding in your tiles.",
    example: "TAC",
    exampleResult: "ACT · CAT · AT · TA",
    steps: [
      "Enter your letters. Use ? or * for a blank tile, up to two blanks.",
      "Open the filters to set a length, beginning, ending, or required letters.",
      "Find words, choose a sort order, and click a word to copy it.",
    ],
    detail:
      "Results use each letter no more often than it appears in your rack. A blank replaces one missing letter. Shorter words are included unless you change the minimum length. “Contains” requires each listed letter, including repeated letters, in any order.",
    faqs: [
      [
        "Can I use a blank tile?",
        "Yes. Enter ? or * for each blank, with a maximum of two. Each blank can represent one English letter.",
      ],
      [
        "Does it handle repeated letters?",
        "Yes. For example, BOOK can make BOOK and BOO, but cannot make a word that needs two Ks.",
      ],
      [
        "Are these tournament words?",
        "The shared dictionary covers a broad range of English words and spelling variants. Acceptance varies by game, so check your game’s rules.",
      ],
    ],
  },
  {
    slug: "anagram-solver",
    name: "Anagram Solver",
    short: "Anagrams",
    icon: "⇄",
    title: "Same letters. A fresh perspective.",
    description:
      "Find single-word anagrams that use every letter exactly once, including every repeated letter.",
    card: "Rearrange every letter to discover a different word. Nothing added, nothing left behind.",
    example: "LISTEN",
    exampleResult: "ENLIST · LISTEN · SILENT · TINSEL",
    steps: [
      "Type a word or a group of letters. Spaces are ignored.",
      "Select Find anagrams to search the dictionary for exact letter matches.",
      "Copy a word or the complete list to use in your puzzle.",
    ],
    detail:
      "Anagrams have the same letter counts as your input. The original word may appear when it is in the dictionary. This tool finds single words, so a phrase is treated as one set of letters rather than split into multi-word answers. Blank tiles are available in the Word Unscrambler.",
    faqs: [
      [
        "Do all letters have to be used?",
        "Yes. Every result uses all input letters and preserves their exact counts.",
      ],
      [
        "Why does my original word appear?",
        "A word has the same letter signature as itself, so it is included if it is in the dictionary.",
      ],
      [
        "Can I find multi-word anagrams?",
        "This version finds single-word anagrams. Spaces in the input are ignored, and results are single dictionary entries.",
      ],
    ],
  },
  {
    slug: "word-finder",
    name: "Word Finder",
    short: "Word Finder",
    icon: "C?",
    title: "Fill in the missing pieces.",
    description:
      "Find words from a pattern, a length, or a few useful clues. Results update as you type.",
    card: "Know a few letters? Match a pattern and narrow down the missing pieces of your puzzle.",
    example: "C?T",
    exampleResult: "CAT · COT · CUT",
    steps: [
      "Enter a pattern such as C?T. Each ? stands for exactly one letter.",
      "Combine length, starting, ending, required, and excluded letters as needed.",
      "Read the live matches and click any word to copy it.",
    ],
    detail:
      "Pattern positions are fixed. A three-character pattern always matches three-letter words. Leave the pattern empty to search using filters alone. “Contains” matches letters in any order and respects repeated letters. “Contains sequence” requires the exact consecutive fragment. “Exclude” removes every word with any listed letter.",
    faqs: [
      [
        "What does ? mean?",
        "One unknown letter at a fixed position. C?T matches CAT, COT, and CUT. A * is also accepted as one unknown position.",
      ],
      [
        "Can I combine filters?",
        "Yes. Every selected condition must be satisfied. If a length conflicts with your pattern, adjust one of them.",
      ],
      [
        "Why are there no matches?",
        "Your clues may conflict, or the word may be absent from this dictionary. Try removing one condition at a time.",
      ],
    ],
  },
  {
    slug: "five-letter-word-helper",
    name: "Five-Letter Word Helper",
    short: "Five-Letter Helper",
    icon: "FIVE",
    title: "Put your clues to work.",
    description:
      "Turn green, yellow, and gray clues into a focused list of five-letter candidates.",
    card: "Keep the greens. Move the yellows. Use every clue to narrow your next five-letter guess.",
    example: "CRANE",
    exampleResult: "Set the tile colors to match your feedback.",
    steps: [
      "Enter a five-letter guess and add a round.",
      "Click each tile to cycle gray → yellow → green until it matches your feedback.",
      "Add further rounds to refine candidates. Remove a round or reset to start again.",
    ],
    detail:
      "Green fixes a letter at that position. Yellow requires the letter elsewhere. Gray limits copies of that letter after green and yellow copies have been counted. The helper replays each guess against every candidate, so repeated-letter feedback is respected across all rounds. The dictionary is broader than many daily puzzle answer lists.",
    faqs: [
      [
        "What if a letter is gray and yellow in the same guess?",
        "The word needs the positive copy, but cannot contain an extra copy for the gray tile. Repeated-letter limits are checked for every round.",
      ],
      [
        "Can I use several rounds?",
        "Yes. Add up to six rounds. Candidates must reproduce all of their feedback exactly.",
      ],
      [
        "Is this an official game tool?",
        "WordNifty is an independent word helper. It is not affiliated with or endorsed by any third-party word game.",
      ],
    ],
  },
] as const;
export type ToolSlug = (typeof tools)[number]["slug"];
