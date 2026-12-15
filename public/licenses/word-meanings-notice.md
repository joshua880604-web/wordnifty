# Word meanings: source, attribution and adaptation

WordNifty's definitions, parts of speech and quoted examples are adapted from
**Open English Wordnet 2025**, by the Open English Wordnet team, derived from
the Princeton University WordNet database. Both projects are credited here;
this attribution does not imply endorsement.

- Project: https://en-word.net/ and https://github.com/globalwordnet/english-wordnet
- Versioned source: https://en-word.net/downloads/english-wordnet-2025.xml.gz
- Source SHA-256: `9ca6d1dcb75f822fdd66617f7d9da48142ace38dd544d6ad5e2feca1674ad3fe`
- Open English Wordnet license: Creative Commons Attribution 4.0 International
  (https://creativecommons.org/licenses/by/4.0/).
- Full retained license and attribution: `/licenses/Open-English-Wordnet-LICENSE.md`.
- Retained underlying WordNet copyright and license notice:
  `/licenses/WordNet-underlying-license.txt`.

## Changes made by WordNifty

We retained exact lowercase A–Z lemmas already present in word-list 4.1.0,
with their supplied senses, definitions and examples. Pronunciations,
relations and other spellings were omitted. Explicit source Form links for
matching spellings are stored separately, with the headword, part of speech,
source lexical entry and its sense identifiers. We converted
the data to JSON and split it into shared two-letter-prefix files for
on-demand loading. We did not generate, rewrite or infer definition text.
The interface groups nouns, verbs, adjectives and adverbs, initially showing
two meanings per part of speech. More supplied meanings and up to two usage
examples per meaning can be expanded.

This adaptation contains 59,202 exact spellings and 109,990 senses, including
4,001 five-letter spellings. It additionally contains 4,298 source Form links
for 4,238 matching spellings; 3,644 of those have no separate exact definition.
The union is 62,846 matching spellings with exact meanings or headword
references, including 4,170 five-letter spellings. Exact definitions appear
first. Headword meanings are displayed separately and limited to senses of
the source entry. Form records do not specify tense or applicable senses;
none are inferred. Missing definitions do not remove a word from
the matching dictionary. No automatic stemming is performed. Parts of speech
are lexical information for individual meanings, not a filter or a game
acceptance classification.

The adapted data is available through `/meanings/manifest.json` and the
JSON files linked from that manifest. The application code is separate
from these licensed dictionary data files. Applicable attribution and
license notices must be retained when reusing the data.

## Two-word phrases

The separate phrase index is adapted from the same Open English Wordnet
2025 source under CC BY 4.0 with the underlying WordNet notice above.
WordNifty retained lowercase two-word headwords separated by one space,
with 2–18 A–Z letters per word and at most 20 total letters. Both words
must occur in word-list 4.1.0. We deduplicated the headwords, preserved
their word order and grouped them by total letters. No inflections were
generated. The index omits definitions and sense identifiers.
