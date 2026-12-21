export const tools = [
  {
    slug: "word-unscrambler",
    searchTitle: "Word Unscrambler with Up to 2 Blank Tiles",
    searchDescription:
      "Unscramble up to 20 tiles. Type ? for each blank and see which letters the blanks replace. Filter by length or use every tile for an exact match.",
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
        "What words can I make with these letters?",
        "Try TAC. ACT and CAT use all three tiles. AT and TA leave C unused. When several lengths match, choose a length to see and copy just those words. All lengths brings the other matches back.",
      ],
      [
        "Can I use a blank tile?",
        "Yes. Tap Add blank or type ? or * for each blank, up to two. For example, ALE?? can make APPLE. The two underlined Ps each use one blank.",
      ],
      [
        "Does it handle repeated letters?",
        "Yes. BOOK can make BOOK and BOO. A word starting and ending with K needs two Ks, so you would need an extra K or a blank.",
      ],
      [
        "Why are there no matching words?",
        "Check the word lengths, required and excluded letters, and Use all tiles. Each blank supplies one missing letter copy. When no match is found, the tool explains common conflicts and offers changes to one condition at a time. The number beside a letter filter shows how many words you would get by removing just that filter.",
      ],
      [
        "Are these tournament words?",
        "The shared dictionary covers a broad range of English words and spelling variants. Acceptance varies by game, so check your game’s rules.",
      ],
    ],
  },
  {
    slug: "anagram-solver",
    searchTitle: "Anagram Solver for One or Two Words",
    searchDescription:
      "Turn LISTEN into SILENT or RAIL SAFETY into FAIRY TALES. Use all your letters, set word lengths or require a word in a two-word anagram.",
    name: "Anagram Solver",
    short: "Anagrams",
    icon: "⇄",
    title: "Same letters. A fresh perspective.",
    description:
      "Find one-word or two-word anagrams using all your letters. Set word lengths, require a word, and exclude unwanted words.",
    card: "Rearrange every letter into one word or a pair. Nothing added, nothing left behind.",
    example: "LISTEN",
    exampleResult: "ENLIST · LISTEN · SILENT · TINSEL",
    steps: [
      "Type a word or a group of letters. Spaces are ignored.",
      "Choose One word or Two words. For pairs, set each word’s length or require a complete word.",
      "Find anagrams, then copy a result or the returned list.",
    ],
    detail:
      "Every result preserves your exact input letter counts. One word finds single dictionary entries. Two words uses the letters across exactly two entries, with word order ignored and no duplicate reversed pairs. Set per-word lengths, require a whole word, or exclude complete words to focus the results. Common first highlights two-word entries from Open English Wordnet. Choose a length split such as 3 + 5 to see just those pairs. Blank tiles are available in Word Unscrambler.",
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
        "Can I use blank tiles or find shorter words?",
        "Anagram Solver uses every known letter. Use Word Unscrambler for blanks or shorter words made from part of your rack. When an anagram search has no result, the recovery link carries your letters to that tool so you can try a broader search.",
      ],
      [
        "Can I find multi-word anagrams?",
        "Choose Two words for exact pairs using up to 20 input letters. Each word has at least three letters by default; you can lower this to two. Spaces are ignored. Try CREAM ICE and select Dictionary phrases to find ICE CREAM. Other pairs can also make sense.",
      ],
      [
        "What if there are too many pairs?",
        "The tool shows up to 1,000 pairs after sorting. The length and phrase buttons filter that set. Copy includes just the selected pairs. Require a word, exclude unwanted words, or narrow the per-word lengths to focus the list.",
      ],
    ],
  },
  {
    slug: "word-finder",
    searchTitle: "Word Finder by Pattern & Missing Letters",
    searchDescription:
      "Use ? for each missing letter. Try C?T for CAT, COT and CUT, then narrow the list by length, starting letters, endings or letters to exclude.",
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
      "Combine your clues, or select No repeated letters to use each letter at most once.",
      "Click a word to copy it, open ⓘ to see why it fits, or compare two or three matches.",
    ],
    detail:
      "Pattern positions are fixed. A three-character pattern always matches three-letter words. Leave the pattern empty to search using filters alone. “Contains letters” matches letters in any order and respects repeated requirements. “Contains sequence” requires the exact consecutive fragment. “Exclude letters” removes every word with any listed letter. “No repeated letters” allows each letter at most once, even in non-adjacent positions. Remove an active clue individually to broaden your search.",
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
        "How can I compare similar words?",
        "Choose Compare words and select two or three matches. Open the comparison to see where they differ, which letters each word adds and whether any letters repeat. Exit comparison to copy individual words again.",
      ],
      [
        "Can I switch between a sequence and letters in any order?",
        "Yes. With just one of those two fields filled, use the switch below the active clues. For example, AB together matches CABLE. In any order, AB also matches BAKER. If both fields contain clues, they stay separate.",
      ],
      [
        "Why are there no matches?",
        "Your clues may conflict, or the word may be absent from this dictionary. The tool explains conflicts such as a required letter also being excluded, and shows how many words would match when you relax a clue where counts are available. Select a suggestion to apply it. Undo last change restores the previous search.",
      ],
      [
        "Can I find words without repeated letters?",
        "Yes. Select No repeated letters to allow each letter only once anywhere in a word. CRANE fits; LEVEL does not, even though its repeated letters are not adjacent. Turn the option off if your other clues require a repeated letter.",
      ],
    ],
  },
  {
    slug: "five-letter-word-helper",
    searchTitle: "Five-Letter Word Helper by Tile Color",
    searchDescription:
      "Mark green, yellow and gray tiles for up to six guesses. Check repeated letters, follow hard mode clues and compare how your next guess could narrow the list.",
    name: "Five-Letter Word Helper",
    short: "Five-Letter Helper",
    icon: "FIVE",
    title: "Put your clues to work.",
    description:
      "Use green, yellow, and gray clues to find matching five-letter words and compare next guesses with clear feedback-based reasons.",
    card: "Keep the greens. Move the yellows. Use every clue to narrow your next five-letter guess.",
    example: "CRANE",
    exampleResult: "Set the tile colors to match your feedback.",
    steps: [
      "Enter a five-letter guess and add a round.",
      "Click each tile to cycle gray → yellow → green until it matches your feedback.",
      "Compare next guesses when your feedback is ready. Use a suggestion to fill the next guess, then add the actual feedback from your game.",
    ],
    detail:
      "Green fixes a letter at that position. Yellow requires the letter elsewhere. Gray limits extra copies after positive copies have been counted. Every candidate must reproduce all entered feedback. Next-guess comparisons group matching words by possible feedback; smaller groups narrow the list more. Suggestions normally stay within candidates. Optional exploration words can break earlier clues and are shown only when they separate the checked set better than the best candidate compared. Comparisons cover limited choices and may sample large lists. The dictionary is broader than many daily answer lists.",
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
        "Why are there no candidate words?",
        "First compare every tile with your puzzle. When the tool identifies a definite color conflict, it highlights related tiles; use Review round to jump back to them. It checks position and repeated-letter contradictions, but cannot explain every possible combination. Zero candidates can also mean that no entry in our general dictionary matches your colors.",
      ],
      [
        "Is this an official game tool?",
        "WordNifty is an independent word helper. It is not affiliated with or endorsed by any third-party word game.",
      ],
      [
        "Do suggestions always follow my clues?",
        "Candidate suggestions match every entered clue. Exploration is off by default; when enabled, an exploration word may break earlier clues. Keep it off if your game requires guesses to reuse every known clue. These are general-dictionary suggestions, so game acceptance can differ.",
      ],
      [
        "How does Hard mode work?",
        "Turn on Hard mode to keep greens fixed and move yellows to new positions. The next guess must include at least the confirmed number of each letter. Gray tiles still narrow the candidate list. Hard mode disables exploration guesses. Individual games may use different rules.",
      ],
      [
        "How are next guesses compared?",
        "The helper compares a limited set of choices by the feedback groups they produce. Average group size assumes each checked word is equally likely. Large candidate lists use a clearly labelled sample. Open Feedback preview to see exact group sizes across all candidates and example words. On the last turn, the helper shows up to three matches in your selected order.",
      ],
    ],
  },
] as const;
export type ToolSlug = (typeof tools)[number]["slug"];
