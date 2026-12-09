"""Import a checksum-pinned OEWN edition. Not run by deployment builds.

Run prepare-dictionary.mjs first, then pass english-wordnet-2025.xml.gz.
Exact lowercase lemmas and explicit source Form links are retained separately.
No stemming, generated definitions, or tense/sense labels are inferred.
"""
import gzip
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path
from lxml import etree

ROOT=Path(__file__).resolve().parents[1]
EXPECTED='9ca6d1dcb75f822fdd66617f7d9da48142ace38dd544d6ad5e2feca1674ad3fe'
source=Path(sys.argv[1])
assert hashlib.sha256(source.read_bytes()).hexdigest()==EXPECTED,'Unexpected source edition/checksum'
manifest=json.loads((ROOT/'public/dictionary/manifest.json').read_text())
words=set()
for item in manifest['files'].values():words.update(json.loads((ROOT/'public/dictionary'/item['file']).read_text()))
entries={};needed=set();synsets={};lexicon={};form_candidates={}
with gzip.open(source,'rb') as stream:
 for event,e in etree.iterparse(stream,events=('start','end'),tag=('Lexicon','LexicalEntry','Synset'),resolve_entities=False,no_network=True):
  if e.tag=='Lexicon':
   if event=='start':lexicon=dict(e.attrib)
   continue
  if event!='end':continue
  if e.tag=='LexicalEntry':
   lemma=e.find('Lemma');word=lemma.get('writtenForm','') if lemma is not None else ''
   if re.fullmatch('[a-z]{2,45}',word) and word in words:
    pos=lemma.get('partOfSpeech');assert pos in ['n','v','a','s','r']
    senses=[x.get('synset') for x in e.findall('Sense')]
    entries.setdefault(word,[]).extend((pos,sid) for sid in senses);needed.update(senses)
    for form in e.findall('Form'):
     spelling=form.get('writtenForm','')
     if spelling!=word and re.fullmatch('[a-z]{2,45}',spelling) and spelling in words:
      ref={'lemma':word,'pos':pos,'entry':e.get('id'),'senses':senses}
      assert re.fullmatch(f'oewn-{word}-{pos}(?:-\\d+)?',ref['entry'])
      links=form_candidates.setdefault(spelling,[])
      if ref not in links:links.append(ref)
  elif e.get('id') in needed:
   d=e.find('Definition');definition=''.join(d.itertext()).strip() if d is not None else ''
   synsets[e.get('id')]={'definition':definition,'examples':[''.join(x.itertext()).strip() for x in e.findall('Example')]}
  e.clear()
  while e.getprevious() is not None:del e.getparent()[0]
assert lexicon['version']=='2025' and lexicon['license']=='https://creativecommons.org/licenses/by/4.0'
lookup={}
for word in sorted(entries):
 senses=[{'pos':pos,'id':sid,**synsets[sid]} for pos,sid in entries[word] if sid in synsets and synsets[sid]['definition']]
 if senses:lookup[word]=senses
forms={word:sorted([ref for ref in refs if ref['lemma'] in lookup and all(any(m['pos']==ref['pos'] and m['id']==sid for m in lookup[ref['lemma']]) for sid in ref['senses'])],key=lambda ref:(ref['lemma'],ref['pos'],ref['entry'])) for word,refs in sorted(form_candidates.items())}
forms={word:refs for word,refs in forms.items() if refs}
covered=set(lookup)|set(forms)
body=json.dumps({'version':'oewn-2025','entries':lookup,'forms':forms},ensure_ascii=False,separators=(',',':')).encode()
compressed=gzip.compress(body,mtime=0)
out=ROOT/'data/meanings';out.mkdir(exist_ok=True,parents=True)
(out/'en.json.gz').write_bytes(compressed)
meta={'version':'oewn-2025','source_url':'https://en-word.net/downloads/english-wordnet-2025.xml.gz',
      'source_sha256':EXPECTED,'dataset_sha256':hashlib.sha256(compressed).hexdigest(),
      'json_sha256':hashlib.sha256(body).hexdigest(),'license':'CC-BY-4.0 with underlying WordNet notice',
      'source_lexicon':lexicon,'dictionary_version':manifest['version'],'dictionary_count':len(words),
      'count':len(lookup),'senses':sum(map(len,lookup.values())),
      'five_letter_count':sum(len(w)==5 for w in lookup),'five_letter_dictionary_count':manifest['files']['5']['count'],
      'form_spelling_count':len(forms),'form_link_count':sum(map(len,forms.values())),
      'form_only_count':len(set(forms)-set(lookup)),'covered_count':len(covered),
      'covered_five_letter_count':sum(len(w)==5 for w in covered),
      'adaptation':'Exact lowercase A–Z lemmas intersected with word-list 4.1.0; all supplied senses, definitions and examples retained. Explicit Form writtenForm links to those headwords are stored separately, with source entry and part of speech. No grammatical tense or sense applicability is inferred. Other relations, pronunciations and spellings omitted. JSON serialization and prefix sharding added. No wording generated or stemmed.'}
(out/'metadata.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({k:meta[k] for k in ['version','count','senses','five_letter_count','form_spelling_count','form_link_count','form_only_count','covered_count','covered_five_letter_count','dataset_sha256']},ensure_ascii=False))
