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
const formBuckets = new Map();
for (const [word, refs] of Object.entries(dataset.forms)) {
  if (!/^[a-z]{2,45}$/.test(word) || !Array.isArray(refs) || !refs.length || refs.some((ref) =>
    ref.lemma === word || !Object.hasOwn(dataset.entries, ref.lemma) || !new RegExp(`^oewn-${ref.lemma}-${ref.pos}(?:-\\d+)?$`).test(ref.entry) ||
    !Array.isArray(ref.senses) || !ref.senses.length || !ref.senses.every((sid) => dataset.entries[ref.lemma].some((m) => m.pos === ref.pos && m.id === sid))))
    throw new Error("Invalid source form reference.");
  const prefix = word.slice(0, 2);
  const bucket = formBuckets.get(prefix) ?? {};
  bucket[word] = refs;
  formBuckets.set(prefix, bucket);
}
if (Object.keys(dataset.forms).length !== metadata.form_spelling_count) throw new Error("Form reference count mismatch.");
const formFiles = {};
for (const [prefix, entries] of formBuckets) {
  const body = JSON.stringify(entries);
  const file = `forms-${prefix}-${digest(body).slice(0, 16)}.json`;
  await writeFile(new URL(file, directory), body);
  formFiles[prefix] = { file, count: Object.keys(entries).length, words: Object.keys(entries) };
}
await writeFile(new URL("manifest.json", directory), JSON.stringify({
  version: dataset.version, count: metadata.count, fiveLetterCount: metadata.five_letter_count,
  formSpellingCount: metadata.form_spelling_count, formLinkCount: metadata.form_link_count,
  formOnlyCount: metadata.form_only_count, coveredCount: metadata.covered_count,
  coveredFiveLetterCount: metadata.covered_five_letter_count,
  source: "Open English Wordnet 2025", license: "CC-BY-4.0", notice: "/licenses/word-meanings-notice.md", files, formFiles,
}));
console.log(`Prepared ${metadata.count.toLocaleString("en")} word meanings in ${buckets.size} on-demand prefix shards.`);
console.log(`Prepared ${metadata.form_link_count.toLocaleString("en")} explicit form links in ${formBuckets.size} on-demand prefix shards.`);

// Phrase lookups use a shared file per input length, never the user's text.
const phraseData = gunzipSync(await readFile(new URL("../data/meanings/phrases.txt.gz", import.meta.url)));
if (digest(phraseData) !== "3c3b176133f099dd7e0e041dd9e3bf1904883d89f6d436919cf675788b9d6a12")
  throw new Error("Phrase source checksum mismatch.");
const phrases = phraseData.toString().trim().split("\n");
const phraseDirectory = new URL("../public/phrases/", import.meta.url);
await mkdir(phraseDirectory, { recursive: true });
for (let length = 4; length <= 20; length++) {
  const shard = phrases.filter((phrase) => phrase.length === length + 1);
  await writeFile(new URL(`oewn-2025-${length}.json`, phraseDirectory), JSON.stringify(shard));
}
console.log(`Prepared ${phrases.length.toLocaleString("en")} two-word headwords.`);
