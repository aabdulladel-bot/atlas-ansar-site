"""يطبّق قرار المشرف المعتمد على بيانات الأطلس في index.html.
Usage: python3 tools/apply_change.py payload.json
The payload comes from the Worker's approval (repository_dispatch client_payload):
  {"ref": "ANS-XXXXXX", "action": "update_family|add_branch|add_family|add_place", "change": {...}, "note": "..."}
Everything is validated here again; nothing from the payload reaches a shell."""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
HTML = ROOT / 'index.html'
OPEN = '<script id="data" type="application/json">'
DEGREES = ['مصادر قديمة متعددة', 'مصدر مدوّن', 'وثيقة أسرية مؤرخة', 'رواية متوارثة عن تدوين قديم',
           'جد مسمّى في رواية الأسرة', 'فرع من أسرة مقبولة', 'رواية منقولة', 'نسبة أنصارية عامة']
ACTIONS = ['update_family', 'add_branch', 'add_family', 'add_place']


def die(msg):
    print('error:', msg, file=sys.stderr)
    sys.exit(1)


def text(v, n):
    if v is None:
        return ''
    if not isinstance(v, str):
        die('field is not text')
    v = re.sub(r'[\x00-\x08\x0b-\x1f\x7f]', '', v).strip()
    return v[:n]


def load():
    s = HTML.read_text(encoding='utf-8')
    i = s.index(OPEN) + len(OPEN)
    j = s.index('</script>', i)
    return s, i, j, json.loads(s[i:j])


def save(s, i, j, D):
    blob = json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    HTML.write_text(s[:i] + blob + s[j:], encoding='utf-8')


def stations(D, names):
    """Map place names to stations, using the coordinates the atlas already has."""
    out = []
    for name in names:
        pl = next((p for p in D['places'] if p['p'] == name and p.get('x') is not None), None)
        st = {'p': name, 'pf': name, 'c': pl.get('c') if pl else '', 'k': 'معاصر', 'b': name}
        if pl:
            st['x'], st['y'] = pl['x'], pl['y']
        out.append(st)
    return out


def main(path):
    P = json.loads(pathlib.Path(path).read_text(encoding='utf-8'))
    ref = text(P.get('ref'), 12)
    if not re.fullmatch(r'ANS-[A-Z2-9]{6}', ref):
        die('bad ref')
    action = P.get('action')
    if action not in ACTIONS:
        die('bad action')
    c = P.get('change') or {}
    ch = {k: text(c.get(k), n) for k, n in [('family_id', 80), ('parent_id', 80), ('name', 200), ('tribe', 60), ('belly', 120),
                                           ('companion', 200), ('degree', 60), ('grounds_ar', 400), ('note_ar', 1200)]}
    places = [text(p, 80) for p in (c.get('places') or []) if isinstance(p, str)][:12]
    places = [p for p in places if p]
    if ch['degree'] and ch['degree'] not in DEGREES:
        die('bad degree')

    s, i, j, D = load()
    fams = D['fams']
    by_id = {f['id']: f for f in fams}
    note = f"{ch['note_ar']} (طلب {ref})" if ch['note_ar'] else f"أُضيف بوثيقة في الطلب {ref}"

    if action in ('update_family', 'add_place'):
        f = by_id.get(ch['family_id']) or die('unknown family')
        if action == 'update_family':
            if not ch['degree']:
                die('degree required')
            f['bs'] = ch['degree']
            if ch['grounds_ar']:
                f['gs'] = ch['grounds_ar']
            for coll in ('pts', 'urec'):
                for p in D.get(coll) or []:
                    if p.get('fid') == f['id'] and p.get('basis') is not None:
                        p['basis'] = ch['degree']
        if places:
            have = {st.get('p') for st in f.get('s') or []}
            f['s'] = (f.get('s') or []) + [st for st in stations(D, places) if st['p'] not in have]
        f['nt'] = (f.get('nt') + '؛ ' if f.get('nt') else '') + note
        f['docs'] = sorted(set((f.get('docs') or []) + [ref]))
        target = f
    else:
        parent = None
        if action == 'add_branch':
            parent = by_id.get(ch['parent_id']) or die('unknown parent')
        if not ch['name']:
            die('name required')
        if any(f['n'] == ch['name'] for f in fams):
            die('a family with this name already exists')
        new_id = 'sub_' + ref[4:].lower()
        if new_id in by_id:
            die('already applied')
        target = {
            'id': new_id, 'n': ch['name'],
            't': ch['tribe'] or (parent or {}).get('t') or '',
            'b': ch['belly'] or (parent or {}).get('b'),
            'c': ch['companion'] or (parent or {}).get('c'),
            'sub': '', 'pa': parent['n'] if parent else None, 'par': parent['id'] if parent else None,
            'bs': ch['degree'] or ('فرع من أسرة مقبولة' if parent else 'نسبة أنصارية عامة'),
            'bn': '', 'o': (parent or {}).get('o') if parent else None, 'ln': None,
            's': stations(D, places), 'nt': note, 'dis': False, 'via': None, 'subs': [],
            'gs': ch['grounds_ar'] or 'أُضيفت بوثيقة مرفوعة إلى الأطلس.', 'docs': [ref],
        }
        # the new family goes right after its parent (or at the end), so the tree keeps its order
        at = fams.index(parent) + 1 if parent else len(fams)
        fams.insert(at, target)
        D['stats']['fams'] = len(fams)

    save(s, i, j, D)
    print(json.dumps({'ref': ref, 'action': action, 'family': target['id'], 'name': target['n'], 'degree': target['bs']}, ensure_ascii=False))


if __name__ == '__main__':
    main(sys.argv[1])
