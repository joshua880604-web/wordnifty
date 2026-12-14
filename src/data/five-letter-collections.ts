import type { Filters } from "../lib/filters";

export interface FiveLetterCollectionDefinition {
  slug: string;
  label: string;
  field: "starts" | "ends";
  value: string;
  examplePattern: string;
  examples: readonly string[];
  searches?: readonly string[];
  groupBy?: "prefix" | "suffix";
  groupLength?: number;
  filters?: Pick<Filters, "starts" | "ends">;
  group?: "combinations";
}

export const fiveLetterCollections: readonly FiveLetterCollectionDefinition[] =
  [
    {
      slug: "5-letter-words-starting-with-a",
      label: "Starting with A",
      field: "starts",
      value: "A",
      examplePattern: "A??LE",
      examples: ["ABOUT", "ACTOR", "ADAPT", "AGREE", "ALARM", "APPLE"],
    },
    {
      slug: "5-letter-words-starting-with-c",
      label: "Starting with C",
      field: "starts",
      value: "C",
      examplePattern: "C?A?E",
      examples: ["CABLE", "CACHE", "CARAT", "CHARM", "CLUMP", "CRANE"],
      searches: ["c-prefix-car", "c-prefix-clu", "c-containing-e"],
    },
    {
      slug: "5-letter-words-starting-with-d",
      label: "Starting with D",
      field: "starts",
      value: "D",
      examplePattern: "DE???",
      examples: ["DANCE", "DEATH", "DELTA", "DODGE", "DONOR", "DRIVE"],
      searches: ["d-prefix-de", "d-prefix-do", "d-ending-e"],
    },
    {
      slug: "5-letter-words-starting-with-e",
      label: "Starting with E",
      field: "starts",
      value: "E",
      examplePattern: "E???E",
      examples: ["EARLY", "EARTH", "EIGHT", "ENJOY", "EVENT", "EVERY"],
      searches: ["e-ending-e", "e-ending-i", "e-containing-i", "e-prefix-em"],
    },
    {
      slug: "5-letter-words-starting-with-g",
      label: "Starting with G",
      field: "starts",
      value: "G",
      examplePattern: "G???E",
      examples: ["GIANT", "GLASS", "GLIDE", "GLOVE", "GRADE", "GRAPE"],
      searches: ["g-ending-e", "g-prefix-gi", "g-third-a"],
    },
    {
      slug: "5-letter-words-starting-with-i",
      label: "Starting with I",
      field: "starts",
      value: "I",
      examplePattern: "I???E",
      examples: ["IDEAL", "IMAGE", "INDEX", "INNER", "ISSUE", "IVORY"],
      searches: ["i-prefix-in", "i-prefix-im", "i-ending-e"],
    },
    {
      slug: "5-letter-words-starting-with-m",
      label: "Starting with M",
      field: "starts",
      value: "M",
      examplePattern: "M???E",
      examples: ["MAGIC", "MAJOR", "METAL", "MIGHT", "MODEL", "MONEY"],
      searches: ["m-prefix-mo", "m-prefix-mi", "m-prefix-my"],
    },
    {
      slug: "5-letter-words-starting-with-o",
      label: "Starting with O",
      field: "starts",
      value: "O",
      examplePattern: "O???E",
      examples: ["OCEAN", "OFFER", "OFTEN", "OLIVE", "ORDER", "OTHER"],
      searches: ["o-ending-e", "o-ending-en", "o-prefix-op"],
    },
    {
      slug: "5-letter-words-starting-with-r",
      label: "Starting with R",
      field: "starts",
      value: "R",
      examplePattern: "R???E",
      examples: ["RADIO", "RAISE", "REACH", "READY", "ROBOT", "ROUGH"],
      searches: ["r-prefix-ra", "r-prefix-re", "r-prefix-ro"],
    },
    {
      slug: "5-letter-words-starting-with-s",
      label: "Starting with S",
      field: "starts",
      value: "S",
      examplePattern: "S?A?E",
      examples: ["SCALE", "SHARE", "SMILE", "SPACE", "STONE", "SWEET"],
      searches: ["s-prefix-st", "s-prefix-sh", "s-ending-e"],
    },
    {
      slug: "5-letter-words-starting-with-sh",
      label: "Starting with SH",
      field: "starts",
      value: "SH",
      examplePattern: "SH??E",
      examples: ["SHADE", "SHAPE", "SHARE", "SHEEP", "SHIRT", "SHORE"],
      searches: ["sh-ending-e", "sh-prefix-shi", "sh-prefix-she", "sh-prefix-sho"],
      groupLength: 3,
    },
    {
      slug: "5-letter-words-starting-with-st",
      label: "Starting with ST",
      field: "starts",
      value: "ST",
      examplePattern: "ST??E",
      examples: ["STACK", "STAND", "STICK", "STONE", "STORE", "STRIP"],
      searches: ["st-prefix-sta", "st-prefix-sti", "st-prefix-str", "st-ending-e"],
      groupLength: 3,
    },
    {
      slug: "5-letter-words-starting-with-t",
      label: "Starting with T",
      field: "starts",
      value: "T",
      examplePattern: "T???E",
      examples: ["TABLE", "TEACH", "THINK", "TOAST", "TOUCH", "TRUST"],
      searches: ["t-prefix-to", "t-prefix-tea", "t-first-ending-e"],
    },
    {
      slug: "5-letter-words-starting-with-u",
      label: "Starting with U",
      field: "starts",
      value: "U",
      examplePattern: "UN???",
      examples: ["ULTRA", "UMBRA", "UNCLE", "UNDER", "UNION", "URBAN"],
      searches: ["u-prefix-un", "u-prefix-up", "u-prefix-ur"],
    },
    {
      slug: "5-letter-words-ending-in-al",
      label: "Ending in AL",
      field: "ends",
      value: "AL",
      examplePattern: "??RAL",
      examples: ["CORAL", "IDEAL", "MORAL", "ROYAL", "TRIAL", "VIRAL"],
      searches: ["al-ending-eal", "al-ending-ral", "al-ending-ial"],
      groupBy: "suffix",
      groupLength: 3,
    },
    {
      slug: "5-letter-words-ending-in-e",
      label: "Ending in E",
      field: "ends",
      value: "E",
      examplePattern: "??A?E",
      examples: ["ABOVE", "APPLE", "BRAVE", "CRANE", "HOUSE", "STONE"],
      searches: ["e-ending-ee"],
    },
    {
      slug: "5-letter-words-ending-in-ee",
      label: "Ending in EE",
      field: "ends",
      value: "EE",
      examplePattern: "???EE",
      examples: ["AGREE", "EMCEE", "PUREE", "RUPEE", "SPREE", "THREE"],
      searches: ["ee-containing-r", "ee-ending-see"],
    },
    {
      slug: "5-letter-words-ending-in-el",
      label: "Ending in EL",
      field: "ends",
      value: "EL",
      examplePattern: "?A?EL",
      examples: ["ANGEL", "BAGEL", "CAMEL", "HAZEL", "HOTEL", "LEVEL"],
      searches: ["el-ending-eel", "el-second-a", "el-no-repeats"],
      groupBy: "suffix",
      groupLength: 3,
    },
    {
      slug: "5-letter-words-ending-in-er",
      label: "Ending in ER",
      field: "ends",
      value: "ER",
      examplePattern: "?A?ER",
      examples: ["AFTER", "BAKER", "LATER", "PAPER", "TIGER", "WATER"],
      searches: ["er-ending-eer", "er-ending-iser"],
    },
    {
      slug: "5-letter-words-ending-in-et",
      label: "Ending in ET",
      field: "ends",
      value: "ET",
      examplePattern: "??EET",
      examples: ["ASSET", "FLEET", "QUIET", "SHEET", "SWEET", "UPSET"],
      searches: ["et-ending-eet", "et-ending-iet", "et-starting-s"],
    },
    {
      slug: "5-letter-words-ending-in-h",
      label: "Ending in H",
      field: "ends",
      value: "H",
      examplePattern: "???TH",
      examples: ["BEACH", "EARTH", "FRESH", "GRAPH", "NORTH", "WATCH"],
      searches: ["h-ending-th", "h-ending-ph", "h-ending-ch"],
      groupBy: "suffix",
      groupLength: 2,
    },
    {
      slug: "5-letter-words-ending-in-it",
      label: "Ending in IT",
      field: "ends",
      value: "IT",
      examplePattern: "??SIT",
      examples: ["ADMIT", "DEBIT", "FRUIT", "HABIT", "ORBIT", "VISIT"],
      searches: ["it-ending-sit", "it-ending-bit", "it-ending-lit"],
      groupBy: "suffix",
      groupLength: 3,
    },
    {
      slug: "5-letter-words-ending-in-le",
      label: "Ending in LE",
      field: "ends",
      value: "LE",
      examplePattern: "?A?LE",
      examples: ["AGILE", "AMPLE", "APPLE", "CABLE", "SMILE", "TABLE"],
      searches: ["le-ending-ale", "le-second-a", "le-starting-a"],
    },
    {
      slug: "5-letter-words-ending-in-ly",
      label: "Ending in LY",
      field: "ends",
      value: "LY",
      examplePattern: "??ILY",
      examples: ["APPLY", "BADLY", "BELLY", "DAILY", "EARLY", "FULLY"],
      searches: ["ly-ending-ily", "ly-ending-lly", "ly-starting-s"],
      groupBy: "suffix",
      groupLength: 3,
    },
    {
      slug: "5-letter-words-ending-in-se",
      label: "Ending in SE",
      field: "ends",
      value: "SE",
      examplePattern: "A??SE",
      examples: ["AMUSE", "ARISE", "CLOSE", "HORSE", "HOUSE", "MOUSE"],
      searches: ["se-starting-a", "se-second-o", "se-ending-ise"],
      groupBy: "suffix",
      groupLength: 3,
    },
    {
      slug: "5-letter-words-ending-in-t",
      label: "Ending in T",
      field: "ends",
      value: "T",
      examplePattern: "A???T",
      examples: ["ABOUT", "ADAPT", "ALERT", "BEAST", "CRAFT", "TRUST"],
      searches: ["t-ending-at", "t-ending-rt", "t-starting-a"],
      groupBy: "suffix",
      groupLength: 2,
    },
    {
      slug: "5-letter-words-ending-in-y",
      label: "Ending in Y",
      field: "ends",
      value: "Y",
      examplePattern: "?A??Y",
      examples: ["DAILY", "EARLY", "HAPPY", "MONEY", "PARTY", "READY"],
      searches: ["y-second-a", "y-second-i", "y-containing-l", "y-ending-ry"],
      groupBy: "suffix",
      groupLength: 2,
    },
    {
      slug: "5-letter-words-starting-with-s-and-ending-with-e",
      label: "Starting S, ending E",
      field: "starts",
      value: "S",
      filters: { ends: "E" },
      group: "combinations",
      examplePattern: "S?A?E",
      examples: ["SCALE", "SHARE", "SMILE", "SPACE", "STONE", "SUITE"],
      searches: ["sh-ending-e", "st-ending-e", "s-ending-ne", "s-ending-ue"],
    },
  ];

export function collectionFilters(collection: FiveLetterCollectionDefinition): Pick<Filters, "starts" | "ends"> {
  return { ...collection.filters, [collection.field]: collection.value };
}

export function collectionNavigationLabel(collection: FiveLetterCollectionDefinition) {
  const filters = collectionFilters(collection);
  return filters.starts && filters.ends
    ? `5 letter words starting with ${filters.starts} and ending in ${filters.ends}`
    : `5 letter words ${collection.field === "starts" ? "starting with" : "ending in"} ${collection.value}`;
}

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
  {
    field: "combinations",
    id: "first-and-last",
    heading: "First and last",
    description: "Combine a known beginning with a known ending.",
  },
] as const;
