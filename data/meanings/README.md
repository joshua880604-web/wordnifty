# Reproducible word meanings

`en.json.gz` is a separately licensed adaptation of **Open English Wordnet
2025**, not a new source of matching words. Attribution, license texts and
changes are retained in `public/licenses/word-meanings-notice.md` and its linked
notices. Source and adaptation SHA-256 values, exact coverage counts and edition
metadata are recorded in `metadata.json`.

Deployment builds use the checked-in adaptation and Node.js built-ins. They do
not contact a dictionary service or run the Python importer.

To reproduce the adaptation, use Python 3 with `lxml`, install the locked Node
dependencies, prepare the matching dictionary, download the versioned source
linked in metadata, and run:

```sh
node scripts/prepare-dictionary.mjs
python scripts/import-meanings.py /path/to/english-wordnet-2025.xml.gz
node scripts/prepare-meanings.mjs
```

The importer rejects an unexpected source checksum. It retains exact lowercase
A–Z lemmas that are already in word-list 4.1.0, including all supplied senses,
definitions and examples. Explicit source Form links are retained separately,
with lexical entry and sense IDs, for matching spellings whose headword has
exact meanings. Definitions are not copied onto the form spelling. Source
entries with the same spelling/POS but different numbered IDs remain
auditable. No tense, sense applicability, regular inflection or text is inferred.
Build preparation verifies the adaptation checksums and generates shared,
content-hashed prefix shards in the ignored `public/meanings/` directory.

For the optional two-word phrase index, run
`python scripts/import-phrases.py /path/to/english-wordnet-2025.xml.gz`
after preparing the dictionary. This writes `phrases.txt.gz`. The build checks
the uncompressed SHA-256 and splits the list by total letter count. The
extraction rules and attribution are in the shared word meanings notice.
