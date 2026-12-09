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
    const { entries } = JSON.parse(gunzipSync(compressed).toString("utf8"));
    const matching = new Set(readFileSync(wordListPath, "utf8").split(/\r?\n/));
    expect(Object.keys(entries)).toHaveLength(59202);
    expect(Object.keys(entries).filter((word) => word.length === 5)).toHaveLength(4001);
    expect(Object.keys(entries).every((word) => /^[a-z]{2,45}$/.test(word) && matching.has(word))).toBe(true);
    expect(entries.apple[0]).toEqual(meaning);
    expect(entries.book.some((value: { pos: string }) => value.pos === "v")).toBe(true);
    expect(entries.constructor[0].pos).toBe("n");
    expect(Object.hasOwn(entries, "mice")).toBe(false);
    expect(Object.hasOwn(entries, "crwth")).toBe(false);
  });
});
