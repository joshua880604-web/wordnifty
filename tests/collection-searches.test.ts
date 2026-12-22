import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import wordListPath from "word-list";
import { Dictionary } from "../src/lib/dictionary";
import { wordFinder } from "../src/lib/word-finder";
import { collectionSearches } from "../src/data/collection-searches";
import { fiveLetterCollections, collectionFilters } from "../src/data/five-letter-collections";

const words = [
  ...new Set(
    readFileSync(wordListPath, "utf8")
      .split(/\r?\n/)
      .map((word) => word.trim().toLowerCase())
      .filter((word) => /^[a-z]{5}$/.test(word)),
  ),
];
const dictionary = new Dictionary(words);

describe("collection examples remain within the page's actual dictionary condition", () => {
  for (const collection of fiveLetterCollections.filter(
    (entry) => entry.searches?.length,
  )) {
    it(`${collection.slug}: complete default set and independently checked combination examples`, () => {
      const defaults = collectionFilters(collection);
      const accept = (word: string) =>
        (!defaults.starts || word.startsWith(defaults.starts.toLowerCase())) &&
        (!defaults.ends || word.endsWith(defaults.ends.toLowerCase()));
      const full = wordFinder(dictionary, "", {
        min: 5,
        max: 5,
        ...defaults,
      });
      expect(new Set(full)).toEqual(new Set(words.filter(accept)));
      for (const id of collection.searches!) {
        const example = collectionSearches.find((entry) => entry.id === id)!;
        expect(example).toBeDefined();
        const found = wordFinder(
          dictionary,
          example.input ?? "",
          example.filters,
        );
        const independent = words.filter((word) => {
          const f = example.filters;
          return (
            accept(word) &&
            (!example.input ||
              [...example.input.toLowerCase()].every(
                (letter, i) => letter === "?" || word[i] === letter,
              )) &&
            (!f.starts || word.startsWith(f.starts.toLowerCase())) &&
            (!f.ends || word.endsWith(f.ends.toLowerCase())) &&
            (!f.contains ||
              [...f.contains.toLowerCase()].every((letter) =>
                word.split(letter).length >= f.contains!.toLowerCase().split(letter).length,
              )) &&
            (!f.unique || new Set(word).size === word.length)
          );
        });
        expect(new Set(found)).toEqual(new Set(independent));
        expect(found.length).toBeGreaterThan(0);
        for (const word of example.words)
          expect(found).toContain(word.toLowerCase());
      }
    });
  }
  it("keeps consecutive endings distinct from letters elsewhere in the word", () => {
    const run = (id: string) => {
      const e = collectionSearches.find((entry) => entry.id === id)!;
      return wordFinder(dictionary, e.input ?? "", e.filters);
    };
    expect(run("e-ending-i")).not.toContain("eight");
    expect(run("e-containing-i")).toContain("eight");
    expect(run("et-ending-eet")).toContain("sweet");
    expect(run("et-ending-eet")).not.toContain("quiet");
    expect(run("et-ending-iet")).toEqual(["quiet"]);
    expect(run("y-ending-ry").every((word) => !word.endsWith("yr"))).toBe(true);
    expect(run("er-ending-eer")).toContain("cheer");
    expect(run("er-ending-eer")).not.toContain("eager");
    expect(run("er-ending-iser")).toEqual(["miser", "riser", "wiser"]);
    expect(run("e-ending-ee")).toContain("three");
    expect(run("e-ending-ee")).not.toContain("these");
    expect(run("ee-ending-see")).toEqual(["besee", "fusee", "resee", "upsee"]);
    expect(run("ee-containing-r")).toContain("rupee");
    expect(run("ee-containing-r")).not.toContain("emcee");
    expect(run("sh-ending-e")).toHaveLength(18);
    expect(run("sh-ending-e")).toContain("shine");
    expect(run("sh-ending-e")).not.toContain("shirt");
    expect(run("s-ending-ue")).toEqual(["salue", "segue", "sprue"]);
    expect(run("c-prefix-clu")).toHaveLength(7);
    expect(run("c-containing-e")).toContain("chest");
    expect(run("c-containing-e")).not.toContain("actor");
    expect(run("or-ending-tor")).toHaveLength(7);
    expect(run("or-ending-nor")).toHaveLength(6);
    expect(run("or-ending-hor")).toEqual(["abhor", "ephor", "ichor"]);
    expect(run("or-ending-oor")).toEqual(["floor", "smoor", "spoor", "stoor"]);
    expect(run("ot-starting-a")).toEqual(["abbot", "afoot", "allot", "argot", "ariot", "ascot", "assot"]);
    expect(run("ot-starting-ab")).toEqual(["abbot"]);
    expect(run("ot-ending-oot")).toHaveLength(11);
    expect(run("ot-starting-pi")).toEqual(["picot", "pilot", "pinot", "pivot"]);
    expect(run("te-ending-ate")).toHaveLength(25);
    expect(run("te-ending-ite")).toHaveLength(18);
    expect(run("te-ending-ite")).toContain("quite");
    expect(run("te-ending-ite")).not.toContain("quiet");
    expect(run("te-ending-ute")).toHaveLength(12);
    expect(run("te-ending-tte")).toHaveLength(11);
    expect(run("en-ending-een")).toHaveLength(9);
    expect(run("en-containing-a")).toHaveLength(28);
    expect(run("en-ending-aten")).toEqual(["eaten", "laten", "oaten", "paten"]);
    expect(run("en-ending-aven")).toHaveLength(5);
    expect(run("re-prefix-rea")).toHaveLength(20);
    expect(run("re-prefix-rec")).toHaveLength(13);
    expect(run("re-prefix-rem")).toHaveLength(7);
    expect(run("re-prefix-res")).toHaveLength(15);
    expect(run("ca-prefix-can")).toHaveLength(18);
    expect(run("ca-ending-i")).toEqual(["cacti", "campi", "cardi", "carpi"]);
    expect(run("ca-prefix-cal")).toHaveLength(14);
    expect(run("h-ending-th")).toHaveLength(79);
    expect(run("h-ending-ph")).toHaveLength(17);
    expect(run("h-ending-ch")).toHaveLength(125);
    expect(run("it-ending-sit")).toHaveLength(7);
    expect(run("it-ending-bit")).toHaveLength(9);
    expect(run("it-ending-lit")).toHaveLength(5);
    expect(run("d-prefix-de")).toHaveLength(133);
    expect(run("d-prefix-do")).toHaveLength(145);
    expect(run("d-ending-e")).toHaveLength(62);
    expect(run("g-ending-e")).toHaveLength(87);
    expect(run("g-prefix-gi")).toHaveLength(53);
    expect(run("g-third-a")).toHaveLength(76);
    expect(run("se-starting-a")).toHaveLength(7);
    expect(run("se-second-o")).toHaveLength(38);
    expect(run("se-ending-ise")).toHaveLength(19);
    expect(run("i-prefix-in")).toHaveLength(53);
    expect(run("i-prefix-im")).toHaveLength(23);
    expect(run("i-ending-e")).toHaveLength(20);
    expect(run("i-prefix-in")).toContain("index");
    expect(run("i-prefix-in")).not.toContain("privy");
    expect(run("u-prefix-un")).toHaveLength(77);
    expect(run("u-prefix-up")).toHaveLength(19);
    expect(run("u-prefix-ur")).toHaveLength(31);
    expect(run("u-prefix-up")).toContain("upper");
    expect(run("u-prefix-up")).not.toContain("quick");
    expect(run("el-ending-eel")).toHaveLength(9);
    expect(run("el-ending-eel")).toContain("wheel");
    expect(run("el-ending-eel")).not.toContain("three");
    expect(run("el-second-a")).toHaveLength(16);
    expect(run("el-second-a")).not.toContain("angel");
    expect(run("el-no-repeats")).toHaveLength(60);
    expect(run("el-no-repeats")).toContain("bagel");
    expect(run("el-no-repeats")).not.toContain("level");
    expect(run("el-no-repeats")).not.toContain("wheel");
    expect(run("r-prefix-ra")).toHaveLength(139);
    expect(run("r-prefix-re")).toHaveLength(179);
    expect(run("r-prefix-ro")).toHaveLength(127);
    expect(run("r-prefix-re")).toContain("reach");
    expect(run("r-prefix-re")).not.toContain("raise");
    expect(run("ly-ending-ily")).toHaveLength(12);
    expect(run("ly-ending-ily")).toContain("daily");
    expect(run("ly-ending-ily")).not.toContain("early");
    expect(run("ly-ending-lly")).toHaveLength(42);
    expect(run("ly-ending-lly")).toContain("belly");
    expect(run("ly-ending-lly")).not.toContain("daily");
    expect(run("ly-starting-s")).toHaveLength(15);
    expect(run("ly-starting-s")).toContain("shyly");
    expect(run("ly-starting-s")).not.toContain("jelly");
    expect(run("t-prefix-to")).toHaveLength(141);
    expect(run("t-prefix-tea")).toHaveLength(12);
    expect(run("t-first-ending-e")).toHaveLength(97);
    expect(run("t-first-ending-e")).toContain("table");
    expect(run("t-first-ending-e")).not.toContain("latte");
    expect(run("m-prefix-mo")).toHaveLength(161);
    expect(run("m-prefix-mi")).toHaveLength(108);
    expect(run("m-prefix-my")).toHaveLength(15);
    expect(run("m-prefix-my")).toContain("myths");
    expect(run("m-prefix-my")).not.toContain("money");
    expect(run("al-ending-eal")).toHaveLength(11);
    expect(run("al-ending-ral")).toHaveLength(22);
    expect(run("al-ending-ial")).toHaveLength(8);
    expect(run("al-ending-eal")).toContain("ideal");
    expect(run("al-ending-eal")).not.toContain("stale");
    expect(run("t-ending-at")).toContain("bleat");
    expect(run("t-ending-at")).not.toContain("table");
    expect(run("t-ending-rt")).toHaveLength(51);
    expect(run("le-ending-ale")).toContain("scale");
    expect(run("le-ending-ale")).not.toContain("bleat");
    expect(run("le-second-a")).toContain("cable");
    expect(run("le-second-a")).not.toContain("agile");
    expect(run("le-starting-a")).toContain("agile");
    expect(run("le-starting-a")).not.toContain("cable");
    expect(
      wordFinder(dictionary, "", { min: 5, max: 5, ends: "E", contains: "EE" }),
    ).toContain("these");
  });
});
