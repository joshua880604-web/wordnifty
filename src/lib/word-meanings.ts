export interface WordMeaning {
  pos: "n" | "v" | "a" | "s" | "r";
  id: string;
  definition: string;
  examples: string[];
}
export interface WordFormReference {
  lemma: string;
  pos: WordMeaning["pos"];
  entry: string;
  senses: string[];
}
interface MeaningManifest {
  version: string;
  files: Record<string, { file: string; count: number }>;
  formFiles?: Record<string, { file: string; count: number; words: string[] }>;
}
export const partOfSpeech = { n: "Noun", v: "Verb", a: "Adjective", s: "Adjective", r: "Adverb" } as const;

function validMeanings(value: unknown): value is WordMeaning[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 100 && value.every((m) =>
    m && typeof m === "object" && Object.hasOwn(partOfSpeech, m.pos) &&
    typeof m.id === "string" && /^oewn-\d{8}-[nvasr]$/.test(m.id) &&
    typeof m.definition === "string" && m.definition.length > 0 && m.definition.length < 10000 &&
    Array.isArray(m.examples) && m.examples.every((example: unknown) => typeof example === "string" && example.length < 10000),
  );
}

function validForms(value: unknown, word: string): value is WordFormReference[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 16 && value.every((ref) =>
    ref && typeof ref === "object" && typeof ref.lemma === "string" && /^[a-z]{2,45}$/.test(ref.lemma) && ref.lemma !== word &&
    Object.hasOwn(partOfSpeech, ref.pos) && typeof ref.entry === "string" && new RegExp(`^oewn-${ref.lemma}-${ref.pos}(?:-\\d+)?$`).test(ref.entry) &&
    Array.isArray(ref.senses) && ref.senses.length > 0 && ref.senses.length <= 100 &&
    ref.senses.every((id: unknown) => typeof id === "string" && /^oewn-\d{8}-[nvasr]$/.test(id)),
  );
}

// Lookup downloads a shared two-letter-prefix shard, not a word-specific URL.
// Failed requests are evicted so a subsequent explicit retry can recover.
export function createMeaningLookup(fetcher: typeof fetch = fetch) {
  let manifest: Promise<MeaningManifest> | undefined;
  const shards = new Map<string, Promise<Record<string, unknown>>>();
  async function getManifest() {
    if (!manifest) {
      const pending = (async () => {
        const response = await fetcher("/meanings/manifest.json");
        if (!response.ok) throw new Error("Meanings manifest unavailable.");
        const value = await response.json();
        if (value.version !== "oewn-2025" || !value.files || typeof value.files !== "object")
          throw new Error("Unsupported meanings edition.");
        return value as MeaningManifest;
      })();
      manifest = pending;
      pending.catch(() => { if (manifest === pending) manifest = undefined; });
    }
    return manifest;
  }
  async function readShard(file: string) {
    if (!shards.has(file)) {
      const pending = (async () => {
        const response = await fetcher(`/meanings/${file}`);
        if (!response.ok) throw new Error("Meanings unavailable.");
        const value = await response.json();
        if (!value || typeof value !== "object" || Array.isArray(value))
          throw new Error("Invalid meanings data.");
        return value as Record<string, unknown>;
      })();
      shards.set(file, pending);
      pending.catch(() => { if (shards.get(file) === pending) shards.delete(file); });
    }
    return shards.get(file)!;
  }
  const lookup = async (value: string): Promise<WordMeaning[] | undefined> => {
    const word = value.toLowerCase();
    if (!/^[a-z]{2,45}$/.test(word)) return undefined;
    const index = await getManifest();
    const prefix = word.slice(0, 2);
    if (!Object.hasOwn(index.files, prefix)) return undefined;
    const file = index.files[prefix].file;
    if (!new RegExp(`^meanings-${prefix}-[a-f0-9]{16}\\.json$`).test(file))
      throw new Error("Invalid meanings shard.");
    const entries = await readShard(file);
    if (!Object.hasOwn(entries, word)) return undefined;
    const meanings = entries[word];
    if (!validMeanings(meanings)) { shards.delete(file); throw new Error("Invalid meanings entry."); }
    return meanings;
  };
  const forms = async (value: string): Promise<WordFormReference[] | undefined> => {
    const word = value.toLowerCase();
    if (!/^[a-z]{2,45}$/.test(word)) return undefined;
    const index = await getManifest();
    const prefix = word.slice(0, 2);
    if (!index.formFiles || !Object.hasOwn(index.formFiles, prefix)) return undefined;
    const entry = index.formFiles[prefix];
    if (!Array.isArray(entry.words)) throw new Error("Invalid form index.");
    if (!entry.words.includes(word)) return undefined;
    if (!new RegExp(`^forms-${prefix}-[a-f0-9]{16}\\.json$`).test(entry.file)) throw new Error("Invalid form shard.");
    const entries = await readShard(entry.file);
    if (!Object.hasOwn(entries, word) || !validForms(entries[word], word)) { shards.delete(entry.file); throw new Error("Invalid form entry."); }
    return entries[word] as WordFormReference[];
  };
  return Object.assign(lookup, { forms });
}
