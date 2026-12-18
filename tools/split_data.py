#!/usr/bin/env python3
"""بيانات مؤجَّلة: ما لا يُحتاج إليه عند فتح الأطلس يُنقل إلى ملف مستقل يُحمَّل بعد أن يجهز.

ينقل من بيانات index.html إلى assets/later/<بصمة>.json:
  - texts:  نصوص الأحاديث بأسانيدها، من D.wahy.hadith ومن أحاديث كل بطن، على صورة {"المصدر:الرقم": "النص"}
            (تُعرض فقط حين يفتح الزائر نصًّا أو يبحث فيه)
  - border: حدود الدول على الخريطة الكبيرة (تُرسم بعد وصولها)
ويضع مسار الملف في D.later، فيحمّله app.js بعد الجاهزية ويُكمل به البيانات.
أحاديث D.wahy.featured تبقى في الصفحة لأن واجهة «أبرز ما ورد» ترسمها عند الفتح.

يُشغَّل بعد كل تعديل على البيانات (ويشغّله سير fam-pages تلقائيًا):  python3 tools/split_data.py
إن عادت هذه الحقول داخل index.html (من أداة تكتب البيانات كاملة) نُقلت من جديد، والتشغيل مرتين لا يغيّر شيئًا.
"""
import glob
import hashlib
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAT = re.compile(r'(<script id="data" type="application/json">)(.*?)(</script>)', re.S)


def dumps(v, **kw):
    return json.dumps(v, ensure_ascii=False, separators=(',', ':'), **kw)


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

    body = dumps({'texts': later['texts'], 'border': later['border']}, sort_keys=True) + '\n'
    rel = f'assets/later/{hashlib.sha256(body.encode()).hexdigest()[:12]}.json'
    full = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    changed = 0
    if not os.path.exists(full):
        with open(full, 'w', encoding='utf8') as fh:
            fh.write(body)
        changed += 1
    for f in glob.glob(os.path.join(ROOT, 'assets/later/*.json')):
        if os.path.abspath(f) != os.path.abspath(full):
            os.remove(f)
            changed += 1

    D['later'] = rel
    new = dumps(D)
    if '</' in new:
        sys.exit('البيانات فيها «</» وقد تقطع وسم السكربت')
    if new != raw:
        page = page[:m.start(2)] + new + page[m.end(2):]
        with open(path, 'w', encoding='utf8') as fh:
            fh.write(page)
        changed += 1
    print(f'{len(later["texts"])} نصًّا وحدود الدول في {rel}، تغيّر {changed} ملف، '
          f'البيانات في الصفحة {len(raw.encode()) // 1024}KB → {len(new.encode()) // 1024}KB')


if __name__ == '__main__':
    main()
