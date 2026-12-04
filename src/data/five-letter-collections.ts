export const fiveLetterCollections = [
  {
    slug: "5-letter-words-starting-with-a",
    label: "Starting with A",
    field: "starts",
    value: "A",
    examplePattern: "A??LE",
    examples: ["ABOUT", "ACTOR", "ADAPT", "AGREE", "ALARM", "APPLE"],
  },
  {
    slug: "5-letter-words-starting-with-s",
    label: "Starting with S",
    field: "starts",
    value: "S",
    examplePattern: "S?A?E",
    examples: ["SCALE", "SHARE", "SMILE", "SPACE", "STONE", "SWEET"],
  },
  {
    slug: "5-letter-words-ending-in-e",
    label: "Ending in E",
    field: "ends",
    value: "E",
    examplePattern: "??A?E",
    examples: ["ABOVE", "APPLE", "BRAVE", "CRANE", "HOUSE", "STONE"],
  },
  {
    slug: "5-letter-words-ending-in-er",
    label: "Ending in ER",
    field: "ends",
    value: "ER",
    examplePattern: "?A?ER",
    examples: ["AFTER", "BAKER", "LATER", "PAPER", "TIGER", "WATER"],
  },
] as const;

export const fiveLetterGroups = [
  {
    field: "starts",
    id: "starting-letters",
    heading: "Starting letters",
    description:
      "Choose a known beginning, then add any other clues in the finder.",
  },
  {
    field: "ends",
    id: "ending-letters",
    heading: "Ending letters",
    description: "Choose a final letter or consecutive ending such as ER.",
  },
] as const;
