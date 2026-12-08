"""Import the English frequency subset from the pinned official PyPI wheel.

Development-only: python3 scripts/import-frequency.py /path/to/wordfreq-3.1.1-py3-none-any.whl
Requires msgpack. Normal website builds use the checked-in JSON, not Python/network.
"""
import gzip
import hashlib
import json
from pathlib import Path
import re
import sys
import zipfile
import msgpack

root = Path(__file__).resolve().parent.parent
wheel = Path(sys.argv[1])
digest = "4b1c6ecffc6198be3396d5cf871c4423ca71c907c231348d352dd54d62b97473"
if hashlib.sha256(wheel.read_bytes()).hexdigest() != digest:
    raise ValueError("Unexpected wordfreq wheel checksum")
with zipfile.ZipFile(wheel) as archive:
    data = msgpack.unpackb(gzip.decompress(archive.read("wordfreq/data/large_en.msgpack.gz")), raw=False)
    if data[0] != {"format": "cB", "version": 1}:
        raise ValueError("Unexpected frequency format")
    # cB bins enumerate -log10(frequency)*100; Zipf*100 = 900-bin.
    entries = {word: 900-index for index, words in enumerate(data[1:])
               if 900-index >= 300 for word in words if re.fullmatch(r"[a-z]{2,45}", word)}
    notice = archive.read("wordfreq-3.1.1.dist-info/METADATA").decode().split("## License\n", 1)[1].rstrip() + "\n"
payload = {"version": "wordfreq-3.1.1-en-zipf3", "source": "https://pypi.org/project/wordfreq/3.1.1/",
           "sourceSha256": digest, "license": "CC-BY-SA-4.0", "scale": "Zipf times 100; minimum 300",
           "entries": dict(sorted(entries.items()))}
target = root / "data/frequency/en.json"
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(payload, separators=(",", ":")) + "\n")
(root / "public/licenses/wordfreq-data-notice.md").write_text(
    "# WordNifty English frequency adaptation\n\n"
    "Derived from wordfreq 3.1.1 by Robyn Speer and contributors.\n"
    "Source: https://github.com/rspeer/wordfreq/ and https://pypi.org/project/wordfreq/3.1.1/\n\n"
    "Changes by WordNifty (2026-12-08): retain lowercase ASCII entries of 2–45 letters with Zipf >= 3.00; "
    "store integer Zipf scores, intersect with the site dictionary, and split by length. "
    "This adapted dataset is distributed under CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/. "
    "No endorsement is implied. This dataset license is separate from the site's application code.\n\n"
    "## Original wordfreq data licensing and acknowledgements\n" + notice)
print(f"Imported {len(entries):,} frequency entries; SHA-256 {hashlib.sha256(target.read_bytes()).hexdigest()}")
