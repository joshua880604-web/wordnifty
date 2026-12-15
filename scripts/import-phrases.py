"""Extract exact two-word headwords from the same pinned edition as meanings."""
import gzip
import hashlib
import json
import re
import sys
from pathlib import Path
from lxml import etree

root = Path(__file__).resolve().parents[1]
out = root / "data/meanings"
metadata = json.loads((out / "metadata.json").read_text())
source = Path(sys.argv[1])
if hashlib.sha256(source.read_bytes()).hexdigest() != metadata["source_sha256"]:
    raise ValueError("Unexpected source edition/checksum")
directory = root / "public/dictionary"
manifest = json.loads((directory / "manifest.json").read_text())
words = set()
for item in manifest["files"].values():
    words.update(json.loads((directory / item["file"]).read_text()))
phrases = set()
with gzip.open(source, "rb") as stream:
    for _, entry in etree.iterparse(stream, tag="LexicalEntry", resolve_entities=False, no_network=True):
        lemma = entry.find("Lemma")
        text = lemma.get("writtenForm", "") if lemma is not None else ""
        if (len(text) <= 21 and re.fullmatch("[a-z]{2,18} [a-z]{2,18}", text)
                and all(part in words for part in text.split())):
            phrases.add(text)
        entry.clear()
        while entry.getprevious() is not None:
            del entry.getparent()[0]
body = ("\n".join(sorted(phrases)) + "\n").encode()
(out / "phrases.txt.gz").write_bytes(gzip.compress(body, mtime=0))
print(len(phrases), hashlib.sha256(body).hexdigest())
for phrase in ("ice cream", "green tea", "hot dog", "school bus", "fairy tale", "real estate"):
    print(phrase, phrase in phrases)
