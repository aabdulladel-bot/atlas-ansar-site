#!/usr/bin/env python3
"""بيانات مؤجَّلة: ما لا يُحتاج إليه عند فتح الأطلس يُنقل إلى ملف مستقل يُحمَّل بعد أن يجهز.

ينقل من بيانات index.html إلى assets/later/<بصمة>.json:
  - texts:  نصوص الأحاديث بأسانيدها، من D.wahy.hadith ومن أحاديث كل بطن، على صورة {"المصدر:الرقم": "النص"}
            (تُعرض فقط حين يفتح الزائر نصًّا أو يبحث فيه)
  - border: حدود الدول على الخريطة الكبيرة (تُرسم بعد وصولها)
ويضع مسار الملف في D.later، فيحمّله app.js بعد الجاهزية ويُكمل به البيانات.
وينقل إلى ملف ثانٍ (D.recs) تفاصيل السجلات التي لا تظهر إلا في بطاقة السجل: slots وmeta وq وlin من D.pts وD.urec،
على صورة {"معرّف السجل": {"slots": …}}. ولتعديلها أعدها إلى الصفحة أولًا:  python3 tools/split_data.py --join
ثم عدّل index.html، والتشغيل العادي ينقلها من جديد.
أحاديث D.wahy.featured تبقى في الصفحة لأن واجهة «أبرز ما ورد» ترسمها عند الفتح.

الملفات السابقة يحتفظ stamp_assets.py بآخرها ويحذف ما قبله.

يُشغَّل بعد كل تعديل على البيانات (ويشغّله سير fam-pages تلقائيًا):  python3 tools/split_data.py
إن عادت هذه الحقول داخل index.html (من أداة تكتب البيانات كاملة) نُقلت من جديد، والتشغيل مرتين لا يغيّر شيئًا.
"""
import hashlib
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAT = re.compile(r'(<script id="data" type="application/json">)(.*?)(</script>)', re.S)


def dumps(v, **kw):
    return json.dumps(v, ensure_ascii=False, separators=(',', ':'), **kw)


REC = ('slots', 'meta', 'q', 'lin')


def put(folder, body):
    """يكتب الملف ببصمة محتواه، ويعيد مساره وهل كُتب."""
    rel = f'{folder}/{hashlib.sha256(body.encode()).hexdigest()[:12]}.json'
    full = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    if os.path.exists(full):
        return rel, 0
    with open(full, 'w', encoding='utf8') as fh:
        fh.write(body)
    return rel, 1


def records(D, join=False):
    """تفاصيل السجلات: ما نُقل سابقًا مع ما عاد إلى الصفحة (وما في الصفحة أحدث فيغلب)."""
    recs, old = {}, D.get('recs')
    if old:
        with open(os.path.join(ROOT, old), encoding='utf8') as fh:
            recs = json.load(fh)
    rows = D['pts'] + D['urec']
    if len({r['id'] for r in rows}) != len(rows):
        sys.exit('سجلات مكررة المعرّف في pts أو urec')
    if join:
        for r in rows:
            for k, v in recs.get(r['id'], {}).items():
                r.setdefault(k, v)
        D.pop('recs', None)
        return None
    out = {}
    for r in rows:
        x = {**recs.get(r['id'], {}), **{k: r.pop(k) for k in REC if k in r}}
        if x:
            out[r['id']] = x
    return out


def main():
    path = os.path.join(ROOT, 'index.html')
    with open(path, encoding='utf8') as fh:
        page = fh.read()
    m = PAT.search(page)
    if not m:
        sys.exit('لم أجد بيانات الأطلس في index.html')
    raw = m.group(2)
    D = json.loads(raw)

    # ما نُقل سابقًا، ثم ما عاد منه داخل الصفحة (ما في الصفحة أحدث فيغلب)
    later = {'texts': {}, 'border': ''}
    old = D.get('later')
    if old and os.path.exists(os.path.join(ROOT, old)):
        with open(os.path.join(ROOT, old), encoding='utf8') as fh:
            later.update(json.load(fh))

    hadith = list(D.get('wahy', {}).get('hadith', []))
    for b in D.get('bellies', {}).get('bellies', []):
        hadith += b.get('hadith', [])
    keys = {f"{h['c']}:{h['no']}" for h in hadith}
    for h in hadith:
        if 'text' in h:
            later['texts'][f"{h['c']}:{h['no']}"] = h.pop('text')
    later['texts'] = {k: v for k, v in later['texts'].items() if k in keys}
    missing = sorted(keys - later['texts'].keys())
    if missing:
        sys.exit('أحاديث بلا نص في الصفحة ولا في الملف المؤجَّل: ' + ', '.join(missing[:10]))

    if 'border' in D:
        later['border'] = D.pop('border')
    if not later['border']:
        sys.exit('حدود الدول غير موجودة في الصفحة ولا في الملف المؤجَّل')

    if '--join' in sys.argv:
        records(D, join=True)
        new = dumps(D)
        with open(path, 'w', encoding='utf8') as fh:
            fh.write(page[:m.start(2)] + new + page[m.end(2):])
        print('عادت تفاصيل السجلات إلى index.html للتعديل. شغّل الأداة بلا --join بعده')
        return

    rel, changed = put('assets/later', dumps({'texts': later['texts'], 'border': later['border']}, sort_keys=True) + '\n')
    D['later'] = rel
    D['recs'], n = put('assets/later', dumps(records(D), sort_keys=True) + '\n')
    changed += n
    new = dumps(D)
    if '</' in new:
        sys.exit('البيانات فيها «</» وقد تقطع وسم السكربت')
    if new != raw:
        page = page[:m.start(2)] + new + page[m.end(2):]
        with open(path, 'w', encoding='utf8') as fh:
            fh.write(page)
        changed += 1
    print(f'{len(later["texts"])} نصًّا وحدود الدول في {rel}، وتفاصيل السجلات في {D["recs"]}، تغيّر {changed} ملف، '
          f'البيانات في الصفحة {len(raw.encode()) // 1024}KB → {len(new.encode()) // 1024}KB')


if __name__ == '__main__':
    main()
