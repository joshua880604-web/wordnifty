# English frequency adaptation

Source: wordfreq 3.1.1 official PyPI wheel (`wordfreq-3.1.1-py3-none-any.whl`). Author: Robyn Speer and contributors. Source SHA-256: `4b1c6ecffc6198be3396d5cf871c4423ca71c907c231348d352dd54d62b97473`.

Data license: **CC BY-SA 4.0**. This adaptation retains 28,312 lowercase A–Z tokens of length 2–45 and Zipf >= 3.00; integer scores are Zipf × 100, derived from the documented cBpack bins. Dataset JSON SHA-256: `51f4ada372e38ff8319cb1c86d28e6638f215ee41a856727bd0fc4de9d799dde`.

The standard Node build verifies this checksum, intersects with word-list 4.1.0 (23,244 matching ratings), and generates content-hashed length shards under public/frequency. No Python runtime, external API, or network download is needed for normal builds. Refresh explicitly with `scripts/import-frequency.py` and the checksum-verified source wheel (development dependency: Python msgpack).

Read [the distributed adaptation notice and full upstream acknowledgements](../../public/licenses/wordfreq-data-notice.md) and [CC BY-SA 4.0](../../public/licenses/CC-BY-SA-4.0.txt). Source attribution includes Google Books Ngrams, Leeds Internet Corpus, Wikipedia, ParaCrawl, OPUS OpenSubtitles, and SUBTLEX authors. SUBTLEX is freely available data. The data license is separate from application code. No endorsement is implied.
