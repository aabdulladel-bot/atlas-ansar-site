"""بيانات الأطلس: مصدرها tools/atlas.json، وهو الملف الذي يُحرَّر.

ينسخها stamp_assets.py إلى assets/v/data.<بصمة>.js، فتطلبها الصفحة ملفًا مستقلًا يحفظه المتصفح.
ولم تعد البيانات داخل index.html.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, 'tools', 'atlas.json')


def dumps(v, **kw):
    return json.dumps(v, ensure_ascii=False, separators=(',', ':'), **kw)


def load():
    with open(PATH, encoding='utf8') as fh:
        return json.load(fh)


def save(D):
    """يكتب البيانات إن تغيّرت، ويعيد هل كتب."""
    new = dumps(D) + '\n'
    with open(PATH, encoding='utf8') as fh:
        if fh.read() == new:
            return False
    with open(PATH, 'w', encoding='utf8') as fh:
        fh.write(new)
    return True


def script(D):
    """ملف البيانات للمتصفح. الأرقام بشكل واحد في الموقع كله، ولو كُتبت في المصدر بالشكل الآخر."""
    s = dumps(D).translate({0x660 + i: str(i) for i in range(10)})
    for a, b in (('\\', '\\\\'), ("'", "\\'"), ('\u2028', '\\u2028'), ('\u2029', '\\u2029')):
        s = s.replace(a, b)
    return f"window.ATLAS_DATA=JSON.parse('{s}');dispatchEvent(new Event('atlas:data'));\n"
