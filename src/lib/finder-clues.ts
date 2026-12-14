import { letters, validateFilters, type Filters } from "./filters";

export type FinderField =
  | "letters"
  | "length"
  | "starts"
  | "ends"
  | "contains"
  | "sequence"
  | "excludes"
  | "unique"
  | "vowels"
  | "excludeY";

export interface FinderCondition {
  field: FinderField;
  label: string;
}
export interface FinderConflict {
  message: string;
  fields: FinderField[];
}

export function inspectFinderClues(pattern: string, filters: Filters) {
  const value = letters(pattern, true).replace(/\*/g, "?");
  const f = validateFilters(filters);
  const conditions: FinderCondition[] = [];
  const conflicts: FinderConflict[] = [];
  const length = value.length || (f.min === f.max ? f.min : undefined);
  if (value)
    conditions.push({
      field: "letters",
      label: `Pattern ${value.toUpperCase()}`,
    });
  if (f.min !== undefined && f.min === f.max)
    conditions.push({ field: "length", label: `${f.min} letters` });
  const names = {
    starts: "Starts with",
    ends: "Ends with",
    contains: "Contains letters",
    sequence: "Contains sequence",
    excludes: "Exclude letters",
  } as const;
  for (const field of Object.keys(names) as (keyof typeof names)[])
    if (f[field])
      conditions.push({
        field,
        label: `${names[field]} ${f[field]!.toUpperCase()}`,
      });
  if (f.unique)
    conditions.push({ field: "unique", label: "No repeated letters" });
  if (f.vowels !== undefined) {
    conditions.push({
      field: "vowels",
      label: `${f.vowels} ${f.vowelMode === "distinct" ? "different vowel letters" : "vowel occurrences"} (AEIOU)`,
    });
    if (length && f.vowels > length)
      conflicts.push({
        message: `A ${length}-letter word cannot contain ${f.vowels} ${f.vowelMode === "distinct" ? "different vowel letters" : "vowel occurrences"}.`,
        fields: ["vowels"],
      });
  }
  if (f.excludeY) conditions.push({ field: "excludeY", label: "Exclude Y" });
  if (
    value &&
    ((f.min && value.length < f.min) || (f.max && value.length > f.max))
  ) {
    conflicts.push({
      message: `Your pattern has ${value.length} positions, but Word length is ${f.min === f.max ? f.min : "outside that length"}.`,
      fields: ["letters", "length"],
    });
    return { pattern: value, conditions, conflicts, lengthMismatch: true };
  }

  const requiredFields = [
    "letters",
    "starts",
    "ends",
    "contains",
    "sequence",
  ] as const;
  const required = {
    letters: value.replace(/\?/g, ""),
    starts: f.starts,
    ends: f.ends,
    contains: f.contains,
    sequence: f.sequence,
  };
  const excluded = new Set(f.excludes);
  const overlap = [
    ...new Set(
      requiredFields
        .flatMap((field) => [...(required[field] ?? "")])
        .filter((letter) => excluded.has(letter)),
    ),
  ];
  if (overlap.length)
    conflicts.push({
      message: `These letters are both required and excluded: ${overlap.join(", ").toUpperCase()}.`,
      fields: [
        "excludes",
        ...requiredFields.filter((field) =>
          [...(required[field] ?? "")].some((letter) => excluded.has(letter)),
        ),
      ],
    });

  const fixed = new Map<number, { letter: string; field: FinderField }>();
  let positionsConflict = false;
  function fix(text: string, offset: number, field: FinderField) {
    for (const [i, letter] of [...text].entries()) {
      if (letter === "?") continue;
      const position = offset + i;
      const previous = fixed.get(position);
      if (previous && previous.letter !== letter) {
        if (!positionsConflict)
          conflicts.push({
            message: `Position ${position + 1} requires both ${previous.letter.toUpperCase()} and ${letter.toUpperCase()}.`,
            fields: [previous.field, field],
          });
        positionsConflict = true;
      } else fixed.set(position, { letter, field });
    }
  }
  if (length) {
    fix(value, 0, "letters");
    for (const field of ["starts", "ends", "sequence"] as const) {
      if ((f[field]?.length ?? 0) > length)
        conflicts.push({
          message: `${names[field]} has ${f[field]!.length} letters, but the word has ${length} positions.`,
          fields: [field, value ? "letters" : "length"],
        });
    }
    if ((f.starts?.length ?? 0) <= length) fix(f.starts ?? "", 0, "starts");
    if ((f.ends?.length ?? 0) <= length)
      fix(f.ends ?? "", length - (f.ends?.length ?? 0), "ends");
  }
  const counts = (text: string) => {
    const result = new Map<string, number>();
    for (const letter of text)
      result.set(letter, (result.get(letter) ?? 0) + 1);
    return result;
  };
  const minimumCounts = counts(
    [...fixed.values()].map((v) => v.letter).join(""),
  );
  // Counts in different clues overlap: required AA and a starting A still need
  // only two As. Merge lower bounds with max, never by adding them together.
  for (const text of [f.contains, f.sequence, f.starts, f.ends])
    for (const [letter, count] of counts(text ?? ""))
      minimumCounts.set(
        letter,
        Math.max(minimumCounts.get(letter) ?? 0, count),
      );
  const requiredVowels = [...minimumCounts].filter(([letter]) =>
    "aeiou".includes(letter),
  );
  const minimumVowels = f.vowelMode === "distinct"
    ? requiredVowels.length
    : requiredVowels.reduce((total, [, count]) => total + count, 0);
  if (f.vowels !== undefined && minimumVowels > f.vowels)
    conflicts.push({
      message: `Your letter clues require at least ${minimumVowels} ${f.vowelMode === "distinct" ? `different vowel ${minimumVowels === 1 ? "letter" : "letters"}` : `vowel ${minimumVowels === 1 ? "occurrence" : "occurrences"}`}, but Vowel count is ${f.vowels}.`,
      fields: ["vowels", ...requiredFields.filter((field) => /[aeiou]/.test(required[field] ?? ""))],
    });
  if (f.excludeY && requiredFields.some((field) => required[field]?.includes("y")))
    conflicts.push({
      message: "Y is both required and excluded.",
      fields: ["excludeY", ...requiredFields.filter((field) => required[field]?.includes("y"))],
    });
  const countFields = conditions
    .filter((c) => requiredFields.some((field) => field === c.field))
    .map((c) => c.field);
  const repeated = new Set(
    [...minimumCounts]
      .filter(([, count]) => count > 1)
      .map(([letter]) => letter),
  );
  if (f.unique && repeated.size)
    conflicts.push({
      message:
        "Your clues require a repeated letter, but No repeated letters is selected.",
      fields: [
        "unique",
        ...requiredFields.filter((field) =>
          [...(required[field] ?? "")].some((letter) => repeated.has(letter)),
        ),
      ],
    });
  const minimumLength = [...minimumCounts.values()].reduce((a, b) => a + b, 0);
  if (length && !positionsConflict && minimumLength > length)
    conflicts.push({
      message: `Your clues require at least ${minimumLength} letters, but the word has ${length} positions.`,
      fields: [...countFields, "length"],
    });
  if (
    length &&
    f.sequence &&
    f.sequence.length <= length &&
    !positionsConflict
  ) {
    const fits = Array.from(
      { length: length - f.sequence.length + 1 },
      (_, offset) => offset,
    ).some((offset) =>
      [...f.sequence!].every(
        (letter, i) =>
          !fixed.has(offset + i) || fixed.get(offset + i)!.letter === letter,
      ),
    );
    if (!fits)
      conflicts.push({
        message: "The consecutive sequence does not fit your fixed positions.",
        fields: [
          "sequence",
          ...countFields.filter(
            (field) => field !== "sequence" && field !== "contains",
          ),
        ],
      });
  }
  return { pattern: value, conditions, conflicts, lengthMismatch: false };
}

// Return an explicit edit. A zero-result search must never rewrite the clues.
export function thirdLetterEdit(
  pattern: string,
  filters: Filters,
  target: "a" | "i",
) {
  const f = validateFilters(filters);
  const mask = letters(pattern, true).replace(/\*/g, "?") || "?????";
  if (mask.length !== 5 || (f.starts?.length ?? 0) > 2) return;
  const end = f.ends ?? "";
  const contains = f.contains ?? "";
  if (target === "a") {
    // AET can come from the pattern, the ending, or a combination of both.
    if (!"aet".endsWith(end)) return;
    const suffix = mask.slice(2);
    if ([...suffix].some((letter, i) => letter !== "?" && letter !== "aet"[i])) return;
    if (suffix.slice(0, 3 - end.length) + end !== "aet") return;
  } else {
    if (end.length > 2) return;
    if (mask[2] === "?" && contains.includes("i"))
      return {
        label: "Fix I in position 3",
        pattern: mask.slice(0, 2) + "i" + mask.slice(3),
        contains,
      };
    if (mask[2] !== "i") return;
  }

  const relaxed = mask.slice(0, 2) + "?" + mask.slice(3);
  return {
    label: target === "a" ? "Keep ET, allow A anywhere" : "Allow I anywhere",
    pattern: relaxed === "?????" ? "" : relaxed,
    contains: contains.includes(target) ? contains : contains + target,
    ends: target === "a" ? "et" : undefined,
  };
}
