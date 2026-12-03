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
