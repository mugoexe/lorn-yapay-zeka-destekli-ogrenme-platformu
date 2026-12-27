"""Compare two folders produced by notebook-diverse.test.ts on the eight reference PDFs."""
from pathlib import Path
import json
import re
import sys
from collections import Counter

targets = {
    '01_': 'model maliyet sistem veri',
    '03_': 'client server json retry',
    '04_': 'prompt context schema test',
    '05_': 'tool function schema validation',
    '06_': 'rag chunk embedding index',
    'YZP': 'model token api inference',
    'fiz': 'hareket kuvvet ivme momentum',
    'ist': 'mod medyan ortalama dağılım',
}


def words(s):
    return re.findall(r'\w+', s.replace('İ','i').lower())


def measure(d):
    refs = dict(d['refs'])
    turns = d['turns']
    text = d['text']
    pages = {p for p, _ in d['chunks']}
    questions = [t['text'] for t in turns[::2]]
    dialogue = ' '.join(t['text'] for t in turns)
    required = targets[d['file'][:3]].split()
    marked = set(map(int,re.findall(r'\[(\d+)\]',text)))
    noise = r'[\ue000-\uf8ff�]|YZP205\s*[•·]|\.{5,}|(?:^|\s)Hafta kısaca'
    def coverage(s):
        return sum(any(w.startswith(t) for w in words(s)) for t in required)
    def linked(s):
        return [int(x) for x in re.findall(r'\[(\d+)\]',s)]
    def supported(s, locations):
        vocabulary = set(words(' '.join(c for p,c in d['chunks'] if p in locations)))
        matches = [w for w in words(s) if len(w)>3]
        return bool(matches) and sum(w in vocabulary for w in matches) >= .70*len(matches)
    evidence = [line for line in text.splitlines() if linked(line) and '?' not in line]
    def spoken(t):
        return list(map(int,re.findall(r'\d+',t['sourceRef'].split(' · s.')[-1])))
    return [
        marked==set(refs) and set(refs.values())<=pages and bool(refs),
        len(set(refs.values()))>=10 and max(refs.values())-min(refs.values())>=.6*len(pages),
        coverage(text)>=3,
        len(evidence)>=6 and all(supported(s,[refs.get(i) for i in linked(s)]) for s in evidence),
        sum(len(set(linked(s)))>=2 and '?' not in s for s in evidence)>=2,
        not re.search(noise, text + dialogue),
        coverage(dialogue)>=3,
        len(questions)>=8 and len(set(questions))==len(questions) and
        all(t['speaker']==['OGRENCI','ANLATICI'][i%2] for i,t in enumerate(turns)),
        len(set(p for t in turns for p in spoken(t)))>=10 and
        all(set(spoken(t))<=pages and supported(t['text'],spoken(t)) for t in turns[1::2]),
        '### Eleştirel okuma' in text and '?' in text.split('### Eleştirel okuma')[-1],
    ]


if __name__ == '__main__':
    scores = Counter()
    files = sorted(Path(sys.argv[1]).glob('*.pdf.json'))
    assert len(files)==len(targets)
    for f in files:
        a,b = (json.loads((Path(folder)/f.name).read_text()) for folder in sys.argv[1:3])
        assert a['chunks']==b['chunks']
        x,y = measure(a),measure(b)
        scores.update(before=sum(x),after=sum(y))
        print(f.name[:7],a['pages'],sum(x),sum(y),'miss', [i+1 for i,v in enumerate(y) if not v])
    print(scores)
