#!/usr/bin/env python3
"""نسخ الملفات ببصمتها: كل نسخة من الصفحة تطلب ملفاتها هي، فلا تختلط نسختان أثناء النشر.

ينسخ assets/app.js و assets/site.css إلى assets/v/<الاسم>.<بصمة>.<الامتداد>، ويجعل index.html يشير إليهما.
وكذلك البيانات: tools/atlas.json إلى assets/v/data.<بصمة>.js.
يبقى المصدر الذي يُحرَّر: assets/app.js و assets/site.css.
وتبقى آخر النسخ السابقة (KEEP) من هذه الملفات ومن البيانات المؤجَّلة، ليجدها من فتح صفحة أقدم.
الترتيب محفوظ في tools/versions.json، والأحدث أولًا.

يُشغَّل بعد كل تعديل على app.js أو site.css أو البيانات، وبعد split_data.py:  python3 tools/stamp_assets.py
"""
import glob
import hashlib
import json
import os
import re
import sys

import atlas_data

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP = 5
DATA = re.compile(r'(<script src=")assets/v/data\.[0-9a-f]{12}\.js(" defer></script>)')
OLD = re.compile(r'<script id="data" type="application/json">(.*?)</script>', re.S)
REFS = {
    'app': ('assets/app.js', re.compile(r'(<script src=")assets/(?:v/app\.[0-9a-f]{12}|app)\.js(" defer></script>)')),
    'site': ('assets/site.css', re.compile(r'(<link rel="stylesheet" href=")assets/(?:v/site\.[0-9a-f]{12}|site)\.css(">)')),
}


def at(rel):
    return os.path.join(ROOT, rel)


def read(rel):
    with open(at(rel), encoding='utf8') as fh:
        return fh.read()


def write(rel, text):
    os.makedirs(os.path.dirname(at(rel)), exist_ok=True)
    with open(at(rel), 'w', encoding='utf8') as fh:
        fh.write(text)


def main():
    page = old_page = read('index.html')
    if OLD.search(page):
        sys.exit('في index.html بيانات بوسم id="data"، ومصدر البيانات tools/atlas.json. انقلها إليه واحذف الوسم')
    log = json.loads(read('tools/versions.json')) if os.path.exists(at('tools/versions.json')) else {}
    old_log = json.dumps(log)

    now = {}
    for key, (src, pat) in REFS.items():
        body, ext = read(src), src.rsplit('.', 1)[1]
        if ext == 'css':  # المسارات النسبية تُحسب من assets/v/
            body = re.sub(r'url\((["\']?)(?!["\']?(?:data:|https?:|/|#|\.\./))', r'url(\1../', body)
        now[key] = f'assets/v/{key}.{hashlib.sha256(body.encode()).hexdigest()[:12]}.{ext}'
        if not os.path.exists(at(now[key])):
            write(now[key], body)
        page, n = pat.subn(lambda m, rel=now[key]: m.group(1) + rel + m.group(2), page)
        if n != 1:
            sys.exit(f'توقعت إشارة واحدة إلى {src} في index.html، ووجدت {n}')
    D = atlas_data.load()
    body = atlas_data.script(D)
    now['data'] = f'assets/v/data.{hashlib.sha256(body.encode()).hexdigest()[:12]}.js'
    if not os.path.exists(at(now['data'])):
        write(now['data'], body)
    page, n = DATA.subn(lambda m: m.group(1) + now['data'] + m.group(2), page)
    if n != 1:
        sys.exit(f'توقعت إشارة واحدة إلى ملف البيانات في index.html، ووجدت {n}')
    # عدد الأسر في زر «أُسر الأنصار» قبل وصول البيانات
    page, n = re.subn(r'(id="doorN">)\d+ أسرة', lambda m: f"{m.group(1)}{len(D['fams'])} أسرة", page)
    if n != 1:
        sys.exit(f'توقعت عدد أسر واحدًا في index.html، ووجدت {n}')
    for key in ('later', 'recs'):
        rel = D.get(key, '')
        if not re.fullmatch(r'assets/later/[0-9a-f]{12}\.json', rel) or not os.path.exists(at(rel)):
            sys.exit('ملف البيانات المؤجَّلة غير موجود، شغّل split_data.py أولًا')
        now[key] = rel

    for key, rel in now.items():
        log[key] = ([rel] + [r for r in log.get(key, []) if r != rel and os.path.exists(at(r))])[:KEEP]
    kept = {r for rows in log.values() for r in rows}
    gone = [f for f in glob.glob(at('assets/v/*')) + glob.glob(at('assets/later/*.json'))
            if os.path.relpath(f, ROOT).replace(os.sep, '/') not in kept]
    for f in gone:
        os.remove(f)

    if page != old_page:
        write('index.html', page)
    if json.dumps(log) != old_log:
        write('tools/versions.json', json.dumps(log, indent=1) + '\n')
    print(' · '.join(now.values()), f'— محفوظ {len(kept)} ملف، حُذف {len(gone)}')


if __name__ == '__main__':
    main()
