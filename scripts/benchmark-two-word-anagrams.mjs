import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import ts from "typescript";
import wordListPath from "word-list";

const temp = await mkdtemp(resolve(tmpdir(), "wordnifty-pair-bench-"));
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
try {
  for (const name of ["dictionary", "vowels", "filters", "frequency", "two-word-anagrams"]) {
    const source = await readFile(resolve(`src/lib/${name}.ts`), "utf8");
    const output = ts
      .transpileModule(source, {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ESNext,
        },
      })
      .outputText.replace(/(from\s+["'])(\.\/[^"']+)(["'])/g, "$1$2.mjs$3");
    await writeFile(resolve(temp, `${name}.mjs`), output);
  }
  const { Dictionary } = await import(
    pathToFileURL(resolve(temp, "dictionary.mjs"))
  );
  const { twoWordAnagrams, prepareTwoWordSearch } = await import(
    pathToFileURL(resolve(temp, "two-word-anagrams.mjs"))
  );
  const words = [
    ...new Set(
      (await readFile(wordListPath, "utf8"))
        .split(/\r?\n/)
        .map((w) => w.trim().toLowerCase())
        .filter((w) => /^[a-z]{2,45}$/.test(w)),
    ),
  ].sort();
  const cases = [
    { name: "listen-default", input: "LISTEN", options: {} },
    {
      name: "rail-safety-five-plus-five",
      input: "RAIL SAFETY",
      options: { minWordLength: 5, maxWordLength: 5 },
    },
    {
      name: "rail-safety-required-fairy",
      input: "RAIL SAFETY",
      options: { requiredWord: "FAIRY" },
    },
    { name: "astronomers-default", input: "ASTRONOMERS", options: {} },
    {
      name: "twenty-common-letters",
      input: "aeiourstlnaeiourstln",
      options: {},
    },
    {
      name: "twenty-distinct-letters",
      input: "abcdefghijklmnopqrst",
      options: {},
    },
  ];
  const results = [];
  for (const item of cases) {
    const plan = prepareTwoWordSearch(item.input, item.options);
    const loaded = words.filter((w) => plan.lengths.includes(w.length));
    let expected, result;
    const query = (dictionary) => {
      const start = performance.now();
      result = twoWordAnagrams(dictionary, item.input, item.options);
      const elapsed = performance.now() - start;
      const hash = createHash("sha256")
        .update(JSON.stringify(result))
        .digest("hex");
      expected ??= hash;
      if (hash !== expected)
        throw new Error(`Unstable pair result: ${item.name}`);
      const key = [...plan.value].sort().join("");
      if (
        result.words.some(
          (pair) => [...pair.replace(/ /g, "")].sort().join("") !== key,
        )
      )
        throw new Error(`Letter mismatch: ${item.name}`);
      return elapsed;
    };
    const cold = [];
    for (let i = 0; i < 3; i++) cold.push(query(new Dictionary(loaded)));
    const dictionary = new Dictionary(loaded);
    const warm = [];
    for (let i = 0; i < 5; i++) warm.push(query(dictionary));
    const row = {
      name: item.name,
      inputLetters: plan.value.length,
      dictionaryLengths: plan.lengths,
      loadedWordCount: loaded.length,
      returnedPairs: result.words.length,
      truncated: result.truncated,
      coldMedianMs: +median(cold).toFixed(2),
      warmMedianMs: +median(warm).toFixed(2),
      sha256: expected,
    };
    results.push(row);
    console.log(JSON.stringify(row));
  }
  const report = {
    node: process.version,
    totalDictionaryWords: words.length,
    coldRuns: 3,
    warmRuns: 5,
    notes:
      "Local Node query benchmark; excludes dictionary loading/construction, network, browser messaging and rendering. Cold means a new Dictionary instance. Not a phone or field performance guarantee.",
    results,
  };
  const out = resolve(
    process.argv[2] ?? "artifacts/anagrams-2026-12-07/benchmark.json",
  );
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(report, null, 2));
} finally {
  await rm(temp, { recursive: true, force: true });
}
