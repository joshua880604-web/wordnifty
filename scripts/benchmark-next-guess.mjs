import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import ts from "typescript";
import wordListPath from "word-list";

const temp = await mkdtemp(resolve(tmpdir(), "wordnifty-guess-bench-"));
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
try {
  for (const name of [
    "dictionary",
    "filters",
    "vowels",
    "five-letter-helper",
    "next-guess",
  ]) {
    const source = await readFile(resolve(`src/lib/${name}.ts`), "utf8");
    const js = ts
      .transpileModule(source, {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ESNext,
        },
      })
      .outputText.replace(/(from\s+["'])(\.\/[^"']+)(["'])/g, "$1$2.mjs$3");
    await writeFile(resolve(temp, `${name}.mjs`), js);
  }
  const { Dictionary } = await import(
    pathToFileURL(resolve(temp, "dictionary.mjs"))
  );
  const { fiveLetterHelper } = await import(
    pathToFileURL(resolve(temp, "five-letter-helper.mjs"))
  );
  const { recommendNextGuesses, EXPLORATION_WORDS } = await import(
    pathToFileURL(resolve(temp, "next-guess.mjs"))
  );
  const words = (await readFile(wordListPath, "utf8"))
    .split(/\r?\n/)
    .filter((w) => /^[a-z]{5}$/.test(w));
  const dictionary = new Dictionary(words),
    available = new Set(words);
  const pool = EXPLORATION_WORDS.filter((w) => available.has(w));
  const cases = [
    {
      name: "might-candidates-only",
      rounds: [
        {
          guess: "might",
          feedback: ["gray", "green", "green", "green", "green"],
        },
      ],
      explore: false,
    },
    {
      name: "might-with-exploration",
      rounds: [
        {
          guess: "might",
          feedback: ["gray", "green", "green", "green", "green"],
        },
      ],
      explore: true,
    },
    {
      name: "crane-clues",
      rounds: [
        {
          guess: "crane",
          feedback: ["gray", "yellow", "gray", "gray", "green"],
        },
      ],
      explore: true,
    },
    {
      name: "large-gray-set",
      rounds: [{ guess: "zzzzz", feedback: Array(5).fill("gray") }],
      explore: true,
    },
    {
      name: "repeated-letter-feedback",
      rounds: [
        {
          guess: "allee",
          feedback: ["green", "yellow", "gray", "gray", "green"],
        },
      ],
      explore: false,
    },
    {
      name: "already-solved",
      rounds: [{ guess: "apple", feedback: Array(5).fill("green") }],
      explore: true,
    },
  ];
  const results = [];
  for (const c of cases) {
    const filtering = [],
      comparisons = [];
    let analysis, expected;
    for (let i = 0; i < 3; i++) {
      const start = performance.now();
      const candidates = fiveLetterHelper(dictionary, c.rounds);
      filtering.push(performance.now() - start);
      const compareStart = performance.now();
      analysis = await recommendNextGuesses(
        candidates,
        pool,
        c.rounds.map((r) => r.guess),
        c.explore,
      );
      comparisons.push(performance.now() - compareStart);
      const hash = createHash("sha256")
        .update(JSON.stringify(analysis))
        .digest("hex");
      expected ??= hash;
      if (hash !== expected) throw new Error(`Unstable comparison: ${c.name}`);
      if (analysis.guessesCompared > 176 || analysis.checkedWords > 256)
        throw new Error("Comparison bound exceeded");
      if (
        analysis.suggestions.some(
          (s) => (s.kind === "candidate") !== candidates.includes(s.word),
        )
      )
        throw new Error("Wrong suggestion label");
    }
    const row = {
      name: c.name,
      filterMedianMs: +median(filtering).toFixed(2),
      compareMedianMs: +median(comparisons).toFixed(2),
      ...analysis,
      sha256: expected,
    };
    results.push(row);
    console.log(JSON.stringify(row));
  }
  const report = {
    node: process.version,
    dictionaryFiveLetterWords: words.length,
    runsPerCase: 3,
    notes:
      "Local Node timings, excluding dictionary construction/download, browser messaging/rendering, and worker checkpoint yields. Shared dictionary indexes may already be warm. Not a phone or field measurement. Sample group sizes are not full-population estimates.",
    results,
  };
  const output = resolve(
    process.argv[2] ?? "artifacts/next-guess-2026-12-07/benchmark.json",
  );
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2));
} finally {
  await rm(temp, { recursive: true, force: true });
}
