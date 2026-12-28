#!/usr/bin/env python3
"""سياسة الحماية (CSP) في _headers: لا يعمل في الموقع إلا كوده.

تُحسب بصمة كل كود مكتوب داخل الصفحات (index.html وfam/ وbatn/) وتوضع في السياسة، فأي كود غيره يمنعه المتصفح.
لذلك لا تُكتب في الصفحات سمات مثل onclick="…"، والأداة توقف البناء إن وجدتها.

يُشغَّل بعد build_pages.py:  python3 tools/build_headers.py
"""
import base64
import glob
import hashlib
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAG = re.compile(r'<script(?![^>]*\bsrc=)([^>]*)>(.*?)</script>', re.S)
DATA = re.compile(r'type="application/(?:ld\+)?json"')
ON = re.compile(r'<[a-z][^<>]*\son[a-z]+\s*=\s*["\']', re.I)
BEACON = 'https://static.cloudflareinsights.com', 'https://cloudflareinsights.com'  # إحصاء الزيارات في Cloudflare


def main():
    pages = [os.path.join(ROOT, 'index.html')] + sorted(glob.glob(os.path.join(ROOT, 'fam', '**', '*.html'), recursive=True)
                                                       + glob.glob(os.path.join(ROOT, 'batn', '**', '*.html'), recursive=True))
    seen = []
    for f in pages:
        with open(f, encoding='utf8', newline='') as fh:
            h = fh.read()
        for attrs, body in TAG.findall(h):
            if DATA.search(attrs) or not body.strip():
                continue
            x = "'sha256-" + base64.b64encode(hashlib.sha256(body.encode()).digest()).decode() + "'"
            if x not in seen:
                seen.append(x)
        bare = TAG.sub('', h)
        if ON.search(bare):
            sys.exit(f'كود داخل وسم تمنعه سياسة الحماية في {os.path.relpath(f, ROOT)}: {ON.search(bare).group(0)[-60:]}')
    if len(seen) > 6:
        sys.exit(f'{len(seen)} أكواد مختلفة داخل الصفحات، والمتوقع بضعة. اجعل الكود واحدًا في كل الصفحات')
    csp = '; '.join([
        "default-src 'none'",
        f"script-src 'self' {BEACON[0]} " + ' '.join(sorted(seen)),
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: blob:",
        f"connect-src 'self' {BEACON[1]}",
        "manifest-src 'self'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ])
    path = os.path.join(ROOT, '_headers')
    with open(path, encoding='utf8') as fh:
        old = fh.read()
    line = f'  Content-Security-Policy: {csp}'
    new = re.sub(r'^  Content-Security-Policy:.*$', lambda m: line, old, flags=re.M) if 'Content-Security-Policy' in old \
        else old.replace('/*\n', '/*\n' + line + '\n', 1)
    if line not in new:
        sys.exit('لم أجد القسم /* في _headers')
    if len(line) > 1900:
        sys.exit('سطر السياسة أطول مما تقبله Cloudflare (2000 حرف)')
    if new != old:
        with open(path, 'w', encoding='utf8') as fh:
            fh.write(new)
    print(f'سياسة الحماية: {len(seen)} بصمة من {len(pages)} صفحة، تغيّر {int(new != old)} ملف')


if __name__ == '__main__':
    main()
