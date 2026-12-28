#!/usr/bin/env python3
"""نسخ الملفات ببصمتها: كل نسخة من الصفحة تطلب ملفاتها هي، فلا تختلط نسختان أثناء النشر.

ينسخ assets/app.js و assets/site.css إلى assets/v/<الاسم>.<بصمة>.<الامتداد>، ويجعل index.html يشير إليهما.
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

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP = 5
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
    for key in ('later', 'recs'):
        m = re.search(rf'"{key}":"(assets/later/[0-9a-f]{{12}}\.json)"', page)
        if not m or not os.path.exists(at(m.group(1))):
            sys.exit('ملف البيانات المؤجَّلة غير موجود، شغّل split_data.py أولًا')
        now[key] = m.group(1)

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
