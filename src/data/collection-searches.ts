import type { Filters } from "../lib/filters";

export interface CollectionSearch {
  id: string;
  tool: "word-finder";
  label: string;
  description: string;
  input?: string;
  filters: Filters;
  words: readonly string[];
}

export const collectionSearches: readonly CollectionSearch[] = [
  {
    id: "o-ending-e",
    tool: "word-finder",
    label: "O first, E last",
    description: "Fix the first and last positions.",
    input: "O???E",
    filters: { min: 5, max: 5, starts: "O", ends: "E" },
    words: ["OLIVE", "OUNCE", "OXIDE"],
  },
  {
    id: "o-ending-en",
    tool: "word-finder",
    label: "O first, EN last",
    description: "Keep E and N together at the end.",
    input: "O??EN",
    filters: { min: 5, max: 5, starts: "O", ends: "EN" },
    words: ["OFTEN", "OAKEN", "OLDEN"],
  },
  {
    id: "o-prefix-op",
    tool: "word-finder",
    label: "Starts with OP",
    description: "Narrow the beginning to two letters.",
    filters: { min: 5, max: 5, starts: "OP" },
    words: ["OPENS", "OPERA", "OPINE"],
  },
  {
    id: "e-ending-e",
    tool: "word-finder",
    label: "E first and last",
    description: "Require an E at both ends.",
    input: "E???E",
    filters: { min: 5, max: 5, starts: "E", ends: "E" },
    words: ["EAGLE", "ELITE", "EXILE"],
  },
  {
    id: "e-ending-i",
    tool: "word-finder",
    label: "E first, I last",
    description: "A smaller set that includes less familiar words.",
    input: "E???I",
    filters: { min: 5, max: 5, starts: "E", ends: "I" },
    words: ["ENNUI", "ENOKI", "ENVOI"],
  },
  {
    id: "e-containing-i",
    tool: "word-finder",
    label: "Starts E, includes I",
    description: "Allow I anywhere after the first E.",
    filters: { min: 5, max: 5, starts: "E", contains: "I" },
    words: ["EIGHT", "ELITE", "EXILE"],
  },
  {
    id: "e-prefix-em",
    tool: "word-finder",
    label: "Starts with EM",
    description: "Use a known second letter.",
    filters: { min: 5, max: 5, starts: "EM" },
    words: ["EMAIL", "EMPTY", "EMBER"],
  },
  {
    id: "et-ending-eet",
    tool: "word-finder",
    label: "Ends in EET",
    description: "Require two adjacent Es before the final T.",
    input: "??EET",
    filters: { min: 5, max: 5, ends: "EET" },
    words: ["SHEET", "SWEET", "FLEET"],
  },
  {
    id: "et-ending-iet",
    tool: "word-finder",
    label: "Ends in IET",
    description: "Fix the last three letters.",
    input: "??IET",
    filters: { min: 5, max: 5, ends: "IET" },
    words: ["QUIET"],
  },
  {
    id: "et-starting-s",
    tool: "word-finder",
    label: "S first, ET last",
    description: "Combine a beginning with the ending.",
    filters: { min: 5, max: 5, starts: "S", ends: "ET" },
    words: ["SHEET", "SWEET", "SLEET"],
  },
  {
    id: "y-second-a",
    tool: "word-finder",
    label: "A second, Y last",
    description: "Fix A in position two.",
    input: "?A??Y",
    filters: { min: 5, max: 5, ends: "Y" },
    words: ["PARTY", "HAPPY", "DAILY"],
  },
  {
    id: "y-second-i",
    tool: "word-finder",
    label: "I second, Y last",
    description: "Fix I in position two.",
    input: "?I??Y",
    filters: { min: 5, max: 5, ends: "Y" },
    words: ["DIRTY", "FIFTY", "SILLY"],
  },
  {
    id: "y-containing-l",
    tool: "word-finder",
    label: "Ends Y, includes L",
    description: "Keep L anywhere before the final Y.",
    filters: { min: 5, max: 5, ends: "Y", contains: "L" },
    words: ["EARLY", "DAILY", "LUCKY"],
  },
  {
    id: "y-ending-ry",
    tool: "word-finder",
    label: "Ends in RY",
    description: "Keep R immediately before Y.",
    filters: { min: 5, max: 5, ends: "RY" },
    words: ["EVERY", "STORY", "SORRY"],
  },
];
