import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Dictionary } from "./dictionary";
import { wordFinder } from "./word-finder";
import type { Filters } from "./filters";

// Build-time only. Browser searches load the same generated dictionary shard.
const dictionary = (async () => {
  const directory = resolve("public/dictionary");
  const manifest = JSON.parse(
    await readFile(resolve(directory, "manifest.json"), "utf8"),
  );
  const words: string[] = JSON.parse(
    await readFile(resolve(directory, manifest.files["5"].file), "utf8"),
  );
  return new Dictionary(words);
})();

export async function fiveLetterWords(pattern = "", filters: Filters = {}) {
  return wordFinder(await dictionary, pattern, {
    ...filters,
    min: 5,
    max: 5,
    sort: "alpha",
  });
}
