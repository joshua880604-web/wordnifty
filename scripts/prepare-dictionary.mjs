import { readFile, mkdir, writeFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import wordListPath from "word-list";

const words = [
  ...new Set(
    (await readFile(wordListPath, "utf8"))
      .split(/\r?\n/)
      .map((word) => word.trim().toLowerCase())
      .filter((word) => /^[a-z]{2,45}$/.test(word)),
  ),
].sort();
if (words.length < 200000) throw new Error("Dictionary is incomplete.");
const directory = new URL("../public/dictionary/", import.meta.url);
await rm(directory, { recursive: true, force: true });
await mkdir(directory, { recursive: true });
const files = {};
for (const length of [...new Set(words.map((word) => word.length))]) {
  const list = words.filter((word) => word.length === length);
  const body = JSON.stringify(list);
  const hash = createHash("sha256").update(body).digest("hex").slice(0, 16);
  const file = `words-${length}-${hash}.json`;
  await writeFile(new URL(file, directory), body);
  files[length] = { file, count: list.length };
}
await writeFile(
  new URL("manifest.json", directory),
  JSON.stringify({ version: "word-list-4.1.0", count: words.length, files }),
);
await writeFile(
  new URL("license.txt", directory),
  await readFile(
    new URL("../node_modules/word-list/license", import.meta.url),
    "utf8",
  ),
);
console.log(
  `Prepared ${words.length.toLocaleString("en")} words in ${Object.keys(files).length} length shards.`,
);

// This separately licensed, checked-in adaptation makes builds reproducible
// without downloading Python packages or contacting a frequency service.
const frequencySource = await readFile(
  new URL("../data/frequency/en.json", import.meta.url),
);
if (
  createHash("sha256").update(frequencySource).digest("hex") !==
  "51f4ada372e38ff8319cb1c86d28e6638f215ee41a856727bd0fc4de9d799dde"
)
  throw new Error("Frequency source checksum mismatch.");
const frequency = JSON.parse(frequencySource);
const frequencyDirectory = new URL("../public/frequency/", import.meta.url);
await rm(frequencyDirectory, { recursive: true, force: true });
await mkdir(frequencyDirectory, { recursive: true });
const frequencyFiles = {};
let frequencyCount = 0;
for (const length of Object.keys(files).map(Number)) {
  const entries = Object.fromEntries(
    words
      .filter(
        (word) =>
          word.length === length && Object.hasOwn(frequency.entries, word),
      )
      .map((word) => [word, frequency.entries[word]]),
  );
  const count = Object.keys(entries).length;
  if (!count) continue;
  const body = JSON.stringify(entries);
  const file = `frequency-${length}-${createHash("sha256").update(body).digest("hex").slice(0, 16)}.json`;
  await writeFile(new URL(file, frequencyDirectory), body);
  frequencyFiles[length] = { file, count };
  frequencyCount += count;
}
await writeFile(
  new URL("manifest.json", frequencyDirectory),
  JSON.stringify({
    version: frequency.version,
    count: frequencyCount,
    license: frequency.license,
    files: frequencyFiles,
  }),
);
console.log(
  `Prepared ${frequencyCount.toLocaleString("en")} frequency ratings; all dictionary matches remain available.`,
);
