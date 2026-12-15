import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import ts from "typescript";
import wordListPath from "word-list";

if (!global.gc) throw new Error("Run this benchmark with node --expose-gc.");
const directory = await mkdtemp(resolve(tmpdir(), "wordnifty-search-bench-"));
const median = (values) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const round = (value) => Math.round(value * 100) / 100;
try {
  for (const name of [
    "dictionary",
    "vowels",
    "filters",
    "word-finder",
    "anagram",
    "unscramble",
  ]) {
    const source = await readFile(resolve(`src/lib/${name}.ts`), "utf8");
    const output = ts
      .transpileModule(source, {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ESNext,
        },
      })
      .outputText.replace(/(from\s+["'])(\.\/[^"']+)(["'])/g, "$1$2.mjs$3");
    await writeFile(resolve(directory, `${name}.mjs`), output);
  }
  const { Dictionary } = await import(
    pathToFileURL(resolve(directory, "dictionary.mjs"))
  );
  const { wordFinder } = await import(
    pathToFileURL(resolve(directory, "word-finder.mjs"))
  );
  const { anagram } = await import(
    pathToFileURL(resolve(directory, "anagram.mjs"))
  );
  const { unscramble } = await import(
    pathToFileURL(resolve(directory, "unscramble.mjs"))
  );
  const words = [
    ...new Set(
      (await readFile(wordListPath, "utf8"))
        .split(/\r?\n/)
        .map((word) => word.trim().toLowerCase())
        .filter((word) => /^[a-z]{2,45}$/.test(word)),
    ),
  ].sort();
  const five = words.filter((word) => word.length === 5);
  const cases = [
    {
      name: "five-letter-middle",
      words: five,
      query: (dictionary) =>
        wordFinder(dictionary, "??A??", { min: 5, max: 5 }),
    },
    {
      name: "five-letter-prefix-suffix",
      words: five,
      query: (dictionary) =>
        wordFinder(dictionary, "", { min: 5, max: 5, starts: "S", ends: "ER" }),
    },
    {
      name: "all-length-prefix",
      words,
      query: (dictionary) => wordFinder(dictionary, "", { starts: "A" }),
    },
    {
      name: "all-length-contains",
      words,
      query: (dictionary) => wordFinder(dictionary, "", { contains: "AB" }),
    },
    {
      name: "anagram-listen",
      words: words.filter((word) => word.length === 6),
      query: (dictionary) => anagram(dictionary, "LISTEN"),
    },
    {
      name: "unscramble-listen",
      words: words.filter((word) => word.length <= 6),
      query: (dictionary) => unscramble(dictionary, "LISTEN"),
    },
  ];
  const results = [];
  for (const item of cases) {
    const cold = [],
      warm = [],
      heap = [];
    let expectedDigest, count;
    function query(dictionary) {
      const start = performance.now();
      const found = item.query(dictionary);
      const elapsed = performance.now() - start;
      const digest = createHash("sha256")
        .update(found.join("\n"))
        .digest("hex");
      expectedDigest ??= digest;
      if (digest !== expectedDigest)
        throw new Error(`Unstable results in ${item.name}`);
      count = found.length;
      return elapsed;
    }
    for (let run = 0; run < 5; run++) {
      const dictionary = new Dictionary(item.words);
      global.gc();
      const before = process.memoryUsage().heapUsed;
      cold.push(query(dictionary));
      global.gc();
      heap.push(
        Math.max(0, process.memoryUsage().heapUsed - before) / 1024 / 1024,
      );
    }
    const dictionary = new Dictionary(item.words);
    query(dictionary);
    for (let run = 0; run < 20; run++) warm.push(query(dictionary));
    const result = {
      name: item.name,
      resultCount: count,
      resultSha256: expectedDigest,
      coldMedianMs: round(median(cold)),
      warmMedianMs: round(median(warm)),
      retainedIndexMiB: round(median(heap)),
    };
    results.push(result);
    console.log(JSON.stringify(result));
  }
  const report = {
    node: process.version,
    dictionaryWords: words.length,
    coldRuns: 5,
    warmRuns: 20,
    notes:
      "Local Node benchmark. Cold excludes dictionary construction and network. Heap is the retained index delta after GC. Not a mobile or field Core Web Vitals measurement.",
    results,
  };
  const output = resolve(process.argv[2] ?? "artifacts/search-benchmark.json");
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2));
} finally {
  await rm(directory, { recursive: true, force: true });
}
