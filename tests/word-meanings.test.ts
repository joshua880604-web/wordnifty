import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import wordListPath from "word-list";
import { createMeaningLookup } from "../src/lib/word-meanings";

const meaning = { pos: "n", id: "oewn-07755101-n", definition: "fruit with red or yellow or green skin and sweet to tart crisp whitish flesh", examples: [] };
const file = "meanings-ap-0123456789abcdef.json";
const manifest = { version: "oewn-2025", files: { ap: { file, count: 1 } } };
const response = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });

describe("optional local word meanings", () => {
  it("is lazy, shares concurrent downloads and does not request word-specific URLs", async () => {
    const get = vi.fn(async (url: unknown) => response(String(url).includes("manifest") ? manifest : { apple: [meaning] }));
    const lookup = createMeaningLookup(get as typeof fetch);
    expect(get).not.toHaveBeenCalled();
    expect(await Promise.all([lookup("APPLE"), lookup("apple")])).toEqual([[meaning], [meaning]]);
    expect(await lookup("apple")).toEqual([meaning]);
    expect(get.mock.calls.map(([url]) => url)).toEqual(["/meanings/manifest.json", `/meanings/${file}`]);
    expect(await lookup("apples")).toBeUndefined();
    expect(await lookup("zzzzz")).toBeUndefined();
    expect(get).toHaveBeenCalledTimes(2);
    for (const invalid of ["", "a", "two words", "../apple", "école", "x".repeat(46)]) expect(await lookup(invalid)).toBeUndefined();
    expect(get).toHaveBeenCalledTimes(2);
  });
  it("recovers from manifest and shard failures on explicit retry", async () => {
    let manifestCalls = 0, shardCalls = 0;
    const get = vi.fn(async (url: unknown) => {
      if (String(url).includes("manifest")) return response(++manifestCalls === 1 ? {} : manifest, manifestCalls === 1 ? 503 : 200);
      return response(++shardCalls === 1 ? {} : { apple: [meaning] }, shardCalls === 1 ? 503 : 200);
    });
    const lookup = createMeaningLookup(get as typeof fetch);
    await expect(lookup("apple")).rejects.toThrow();
    await expect(lookup("apple")).rejects.toThrow();
    expect(await lookup("apple")).toEqual([meaning]);
    expect(manifestCalls).toBe(2);
    expect(shardCalls).toBe(2);
  });
  it("rejects unsafe shard paths and malformed entries, and ignores inherited properties", async () => {
    const unsafe = createMeaningLookup((async () => response({ ...manifest, files: { ap: { file: "https://other.invalid/apple", count: 1 } } })) as typeof fetch);
    await expect(unsafe("apple")).rejects.toThrow(/shard/);
    for (const changed of [{ ...meaning, pos: "constructor" }, { ...meaning, id: "invalid" }, { ...meaning, examples: [12] }]) {
      const lookup = createMeaningLookup((async (url: unknown) => response(String(url).includes("manifest") ? manifest : { apple: [changed] })) as typeof fetch);
      await expect(lookup("apple")).rejects.toThrow(/entry/);
    }
    const lookup = createMeaningLookup((async (url: unknown) => response(String(url).includes("manifest") ? { ...manifest, files: { co: { file: "meanings-co-0123456789abcdef.json", count: 0 } } } : {})) as typeof fetch);
    expect(await lookup("constructor")).toBeUndefined();
  });
  it("retains an auditable exact-lemma source, separate from the matching list", () => {
    const compressed = readFileSync(new URL("../data/meanings/en.json.gz", import.meta.url));
    const meta = JSON.parse(readFileSync(new URL("../data/meanings/metadata.json", import.meta.url), "utf8"));
    expect(createHash("sha256").update(compressed).digest("hex")).toBe(meta.dataset_sha256);
    const { entries, forms } = JSON.parse(gunzipSync(compressed).toString("utf8"));
    const matching = new Set(readFileSync(wordListPath, "utf8").split(/\r?\n/));
    expect(Object.keys(entries)).toHaveLength(59202);
    expect(Object.keys(entries).filter((word) => word.length === 5)).toHaveLength(4001);
    expect(Object.keys(entries).every((word) => /^[a-z]{2,45}$/.test(word) && matching.has(word))).toBe(true);
    expect(entries.apple[0]).toEqual(meaning);
    expect(entries.book.some((value: { pos: string }) => value.pos === "v")).toBe(true);
    expect(entries.constructor[0].pos).toBe("n");
    expect(Object.hasOwn(entries, "mice")).toBe(false);
    expect(Object.hasOwn(entries, "crwth")).toBe(false);
    expect(Object.keys(forms)).toHaveLength(4238);
    expect(Object.values(forms).reduce((n: number, refs: any) => n + refs.length, 0)).toBe(4298);
    expect(Object.keys(forms).filter((word) => !Object.hasOwn(entries, word))).toHaveLength(3644);
    expect(new Set([...Object.keys(entries), ...Object.keys(forms)]).size).toBe(62846);
    expect(forms.mice[0]).toMatchObject({ lemma: "mouse", pos: "n", entry: "oewn-mouse-n" });
    expect(forms.ran[0]).toMatchObject({ lemma: "run", pos: "v" });
    expect(forms.clung[0].lemma).toBe("cling");
    expect(forms.saw[0].lemma).toBe("see");
    expect(entries.saw).toHaveLength(4);
    expect(forms.goes.map((ref: any) => ref.pos)).toEqual(["n"]);
    expect(Object.hasOwn(forms, "flies")).toBe(false);
    expect(forms.torn.map((ref: any) => ref.entry)).toEqual(["oewn-tear-v-1", "oewn-tear-v-2"]);
    for (const [word, refs] of Object.entries(forms) as [string, any[]][]) {
      expect(matching.has(word)).toBe(true);
      for (const ref of refs) {
        expect(ref.lemma).not.toBe(word);
        expect(ref.senses.length).toBeGreaterThan(0);
        expect(ref.senses.every((id: string) => entries[ref.lemma].some((m: any) => m.id === id && m.pos === ref.pos))).toBe(true);
      }
    }
  });
  it("loads only listed forms and shares the manifest while preserving independent exact entries", async () => {
    const ref = { lemma: "see", pos: "v", entry: "oewn-see-v", senses: ["oewn-02133754-v"] };
    const formFile = "forms-sa-0123456789abcdef.json";
    const index = { version: "oewn-2025", files: { sa: { file: "meanings-sa-0123456789abcdef.json", count: 1 } }, formFiles: { sa: { file: formFile, words: ["saw"], count: 1 } } };
    let formCalls = 0;
    const get = vi.fn(async (url: unknown) => {
      if (String(url).includes("manifest")) return response(index);
      if (String(url).includes("/forms-")) {
        formCalls++;
        if (formCalls === 1) return response({}, 503);
        return response({ saw: [formCalls === 2 ? { ...ref, senses: [] } : ref] });
      }
      return response({ saw: [meaning] });
    });
    const lookup = createMeaningLookup(get as typeof fetch);
    expect(await lookup("saw")).toEqual([meaning]);
    await expect(lookup.forms("saw")).rejects.toThrow();
    expect(await lookup("saw")).toEqual([meaning]);
    await expect(lookup.forms("saw")).rejects.toThrow(/form entry/);
    expect(await lookup.forms("SAW")).toEqual([ref]);
    expect(await lookup.forms("saw")).toEqual([ref]);
    expect(await lookup.forms("salt")).toBeUndefined();
    expect(await lookup.forms("../saw")).toBeUndefined();
    expect(formCalls).toBe(3);
    expect(get.mock.calls.filter(([url]) => String(url).includes("manifest"))).toHaveLength(1);
  });
  it("rejects self references and invalid source IDs and supports manifests without forms", async () => {
    const ref = { lemma: "mouse", pos: "n", entry: "oewn-mouse-n", senses: ["oewn-02332897-n"] };
    const index = { ...manifest, formFiles: { mi: { file: "forms-mi-0123456789abcdef.json", words: ["mice"], count: 1 } } };
    for (const invalid of [{ ...ref, lemma: "mice" }, { ...ref, pos: "constructor" }, { ...ref, entry: "oewn-other-n" }, { ...ref, senses: ["not-a-synset"] }]) {
      const lookup = createMeaningLookup((async (url: unknown) => response(String(url).includes("manifest") ? index : { mice: [invalid] })) as typeof fetch);
      await expect(lookup.forms("mice")).rejects.toThrow(/form entry/);
    }
    const legacy = createMeaningLookup((async () => response(manifest)) as typeof fetch);
    expect(await legacy.forms("mice")).toBeUndefined();
  });
});
