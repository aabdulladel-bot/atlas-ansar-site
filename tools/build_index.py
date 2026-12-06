"""Builds worker/fams-index.json: a compact list of the atlas families for the document reader.
Run after any change to the data in index.html (the apply workflow runs it)."""
import json, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
s = (ROOT / 'index.html').read_text(encoding='utf-8')
m = re.search(r'<script id="data" type="application/json">([\s\S]*?)</script>', s)
D = json.loads(m.group(1))
out = []
for f in D['fams']:
    places = []
    for st in f.get('s') or []:
        p = st.get('b') or st.get('p')
        if p and p not in places:
            places.append(p)
    out.append({k: v for k, v in {
        'id': f['id'], 'name': f['n'], 'tribe': f.get('t'), 'belly': f.get('b'),
        'companion': f.get('c'), 'parent_id': f.get('par'), 'parent': f.get('pa'),
        'degree': f.get('bs'), 'grounds': f.get('gs'), 'origin': (f.get('o') or {}).get('p'),
        'places': places[:8], 'subs': f.get('subs') or [],
    }.items() if v not in (None, '', [])})
places = sorted({p['p'] for p in D['places'] if p.get('x') is not None})
idx = {'families': out, 'mapped_places': places}
(ROOT / 'worker' / 'fams-index.json').write_text(json.dumps(idx, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(len(out), 'families,', len(places), 'places,', (ROOT / 'worker' / 'fams-index.json').stat().st_size, 'bytes')
