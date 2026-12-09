import { readFile, mkdir, writeFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";

const source = await readFile(new URL("../data/meanings/en.json.gz", import.meta.url));
const metadata = JSON.parse(await readFile(new URL("../data/meanings/metadata.json", import.meta.url), "utf8"));
const digest = (value) => createHash("sha256").update(value).digest("hex");
if (digest(source) !== metadata.dataset_sha256) throw new Error("Meanings source checksum mismatch.");
const json = gunzipSync(source);
if (digest(json) !== metadata.json_sha256) throw new Error("Meanings JSON checksum mismatch.");
const dataset = JSON.parse(json);
if (dataset.version !== "oewn-2025" || Object.keys(dataset.entries).length !== metadata.count)
  throw new Error("Unexpected meanings edition or count.");
const buckets = new Map();
for (const [word, senses] of Object.entries(dataset.entries)) {
  if (!/^[a-z]{2,45}$/.test(word) || !Array.isArray(senses) || !senses.length)
    throw new Error("Invalid meanings entry.");
  const prefix = word.slice(0, 2);
  const bucket = buckets.get(prefix) ?? {};
  bucket[word] = senses;
  buckets.set(prefix, bucket);
}
const directory = new URL("../public/meanings/", import.meta.url);
await rm(directory, { recursive: true, force: true });
await mkdir(directory, { recursive: true });
const files = {};
for (const [prefix, entries] of buckets) {
  const body = JSON.stringify(entries);
  const file = `meanings-${prefix}-${digest(body).slice(0, 16)}.json`;
  await writeFile(new URL(file, directory), body);
  files[prefix] = { file, count: Object.keys(entries).length };
}
await writeFile(new URL("manifest.json", directory), JSON.stringify({
  version: dataset.version, count: metadata.count, fiveLetterCount: metadata.five_letter_count,
  source: "Open English Wordnet 2025", license: "CC-BY-4.0", notice: "/licenses/word-meanings-notice.md", files,
}));
console.log(`Prepared ${metadata.count.toLocaleString("en")} word meanings in ${buckets.size} on-demand prefix shards.`);
