#!/usr/bin/env python3
"""صفحات الأسر الثابتة: صفحة خفيفة لكل أسرة يقرؤها البحث وتُشارك في الواتساب.

يقرأ بيانات الأطلس من index.html ويكتب:
  fam/<key>/index.html   صفحة كل أسرة (key = المعرّف بشرطات بدل الشرطة السفلية، كرابط ‎#fam-key)
  fam/index.html         فهرس الأسر حسب القبيلة والبطن
  batn/<slug>/index.html صفحة كل بطن له محتوى في tools/bellies.py، وbatn/index.html فهرس البطون
  sitemap.xml, robots.txt
  assets/land.svg        اليابسة مرة واحدة تشترك فيها خرائط الصفحات

خيط الأسرة تُقرأ بياناته من assets/app.js نفسه (THR_H وأخواتها)، فلا نسخة ثانية منها هنا.
وصورة المعاينة من assets/og/<key>.jpg إن وُجدت (يصنعها tools/build_og.py)، وإلا فصورة الأطلس العامة.

يُشغَّل بعد كل تعديل على البيانات:  python3 tools/build_pages.py
والتشغيل مرتين يكتب الناتج نفسه، فلا يظهر فرق إن لم تتغير البيانات.
"""
import hashlib
import html
import json
import math
import os
import re
import shutil
import sys
import urllib.parse

from bellies import BELLY, K

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://alansar-atlas.com'
MARK = '<meta name="generator" content="atlas-fam-pages">'

# ---------- أدوات ----------
# الأرقام بشكل واحد في الموقع كله
DIG = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')


def AR(n):
    return f'{n:,}'


def esc(s):
    return html.escape('' if s is None else str(s), quote=True)


def key_of(fid):
    return fid.replace('_', '-')


def write(path, text):
    """يكتب الملف إن تغيّر محتواه فقط، ويرجع True عند الكتابة."""
    if path.endswith('.html'):
        text = text.translate(DIG)
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    data = text.encode('utf8') if isinstance(text, str) else text
    if os.path.exists(full):
        with open(full, 'rb') as fh:
            if fh.read() == data:
                return False
    with open(full, 'wb') as fh:
        fh.write(data)
    return True


def load():
    with open(os.path.join(ROOT, 'index.html'), encoding='utf8') as fh:
        h = fh.read()
    m = re.search(r'<script id="data" type="application/json">(.*?)</script>', h, re.S)
    if not m:
        sys.exit('لم أجد بيانات الأطلس في index.html')
    return json.loads(m.group(1))


# النص يظهر مع خطّه فلا تقفز أسطره بعد ظهورها، والانتظار لا يتجاوز 0.7 ثانية (.w في fam.css). بصمته في build_headers.py
HOLD = ("(function(){var d=document.documentElement,f=document.fonts;if(!f||!f.load)return;"
        "function go(){d.classList.remove('w')}d.classList.add('w');setTimeout(go,700);"
        "Promise.all(['400 1em ThmSans','700 1em ThmSans','700 1em ThmDisplay'].map(function(x){return f.load(x,'\u0623')})).then(go,go)})()")


# ---------- دليل النسب، كما في app.js (EVOf) ----------
def EVOf(bs):
    bs = bs or ''
    if 'وثيقة ومصدر' in bs:
        return ('ev-both', 'ثابتة بوثيقة ومصدر مدوّن', 'نسبها ثابت بأمرين معًا: وثيقة قديمة، ومصدر مدوّن مستقل.')
    if 'وثيقة' in bs:
        return ('ev-doc', 'ثابتة بوثيقة', 'نسبها ثابت بوثيقة أسرية مؤرخة.')
    if re.search('مصدر مدوّن|مصادر قديمة', bs):
        return ('ev-book', 'ثابتة بمصدر مدوّن', 'نسبها ثابت بمصدر مدوّن.')
    if 'رواية الأسرة' in bs:
        return ('ev-oral', 'بحسب رواية الأسرة', 'تذكر الأسرة جدًّا مسمّى من الأنصار، ونسبها قائم على روايتها.')
    if 'فرع من' in bs:
        return ('ev-oral', 'فرع من أسرة في الأطلس', 'هي فرع من أسرة أنصارية مذكورة في الأطلس.')
    if 'رواية' in bs:
        return ('ev-oral', 'رواية منقولة', 'نسبها قائم على رواية منقولة.')
    if 'عامة' in bs:
        return ('ev-oral', 'نسبة عامة تحتاج تفصيلًا', 'تُنسب إلى الأنصار نسبة عامة، بلا جدّ مسمّى بعد.')
    return ('ev-oral', bs or 'لم يُذكر الدليل', '')


# عبارات عامة تكرّر ما قاله دليل النسب، فلا تُعاد في «كيف عرفنا؟»
GS_PLAIN = ('مدوّنات ووثائق تاريخية عن الأسرة.', 'تستند الرواية إلى نقل الأسرة اليوم.')


def EVF(f, fams):
    """الفرع يتبع دليل أسرته الأم، فيُقال على ماذا تقوم (كما في app.js)."""
    v = EVOf(f['bs'])
    if v[0] == 'ev-book' and f.get('dis'):
        return (v[0], 'مذكورة في مصدر مدوّن، واختُلف في نسبها', 'نسبها مذكور في مصدر مدوّن.')
    if v[0] == 'ev-oral' and 'رواية الأسرة' in (f['bs'] or '') and not f.get('c'):
        return (v[0], v[1], 'تنتسب الأسرة إلى الأنصار، ونسبها قائم على روايتها.')
    if 'فرع من' not in (f['bs'] or ''):
        return v
    m, seen = f, set()
    while 'فرع من' in (m['bs'] or '') and m.get('par') in fams and m['id'] not in seen:
        seen.add(m['id'])
        m = fams[m['par']]
    c = EVOf(m['bs'])[0]
    if c == 'ev-oral':
        return (v[0], 'فرع من أسرة على روايتها', f'هي فرع من «{m["n"]}»، ونسب الأسرة الأم قائم على روايتها.')
    by = 'ثابت بوثيقة ومصدر مدوّن معًا' if c == 'ev-both' else 'ثابت بوثيقة أسرية مؤرخة' if c == 'ev-doc' else 'ثابت بمصدر مدوّن'
    return (v[0], 'فرع من أسرة موثّقة', f'هي فرع من «{m["n"]}»، ونسب الأسرة الأم {by}.')


def uniq(L):
    seen, out = set(), []
    for x in L:
        if x and x not in seen:
            seen.add(x)
            out.append(x)
    return out


def anc_txt(f):
    """الجدّ كما يُعرض، ومعه قيده إن وُجد: «على المشهور»."""
    return (f.get('c') or '') + (f'، {f["cq"]}' if f.get('cq') else '')


def now_places(f):
    return uniq([s.get('b') or s.get('p') for s in f['s'] if s['k'] == 'معاصر'])


def gen(b):
    """«بنو X» بعد حرف الجر: «بني X»."""
    return re.sub(r'^بنو ', 'بني ', b or '')


KHAYR = 'قال النبي ﷺ: «خير دور الأنصار بنو النجار، ثم بنو عبد الأشهل، ثم بنو الحارث بن الخزرج، ثم بنو ساعدة، وفي كل دور الأنصار خير».'


def join_ar(L):
    if len(L) <= 1:
        return ''.join(L)
    return '، '.join(L[:-1]) + ' و' + L[-1]


# ---------- الخريطة الصغيرة، كما في app.js (rtLegs/famMapSVG/fit/curve) ----------
def origin_pt(f, D):
    """موضع الأصل المذكور: من المواضع، ثم من مواضع الأسر بالاسم نفسه، ثم من البلدان."""
    o = f['o'].get('p') if f.get('o') else None
    if not o:
        return None
    op = next((p for p in D['places'] if p.get('x') is not None and (p['p'] == o or o.startswith(p['p']))), None)
    if op:
        return (op['x'], op['y'])
    s = next((s for x in D['fams'] for s in x['s'] if s.get('x') is not None and s['p'] == o), None) \
        or next((g for g in D['geo'] if g['name'] == o), None)
    return (s['x'], s['y']) if s else None


def legs(f):
    """خطوط الطريق المحسوب في rt: (من، إلى، هل هو مؤرخ، هل يصل إلى موضع اليوم)، كما في app.js (rtLegs)."""
    w, a = f['rt']['w'], f['rt'].get('a', [])
    e = w[-1]
    return ([(e[2:4], q[2:4], q[4], 1) for q in a if math.hypot(e[2] - q[2], e[3] - q[3]) > 1]
            + [(p[2:4], q[2:4], q[4], 0) for p, q in zip(w, w[1:])])


def rt_name(q):
    n = re.split(r'\s*[(·،؛:/]', q[0])[0].strip() or q[0]
    n = {'المدينة المنورة': 'المدينة', 'مكة المكرمة': 'مكة'}.get(n, n)
    return n.split(' و')[0] if len(n) > 18 else n


def fit(pts, pad, minw, ratio):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    w, h = max(x1 - x0, minw), max(y1 - y0, minw / ratio)
    if w / h < ratio:
        w = h * ratio
    else:
        h = w / ratio
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return [cx - w / 2 - pad, cy - h / 2 - pad, w + pad * 2, h + pad * 2]


def n1(v):
    s = f'{v:.1f}'
    return s[:-2] if s.endswith('.0') else s


def curve(pts):
    d = f'M{n1(pts[0][0])} {n1(pts[0][1])}'
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        mx, my = (ax + bx) / 2, (ay + by) / 2 - math.hypot(bx - ax, by - ay) * .18
        d += f' Q{n1(mx)} {n1(my)} {n1(bx)} {n1(by)}'
    return d


RT_CH = {3: ('الخروج من المدينة', '15–52هـ'), 5: ('رحلة الانتشار', 'ق2–13هـ')}


RT_AR = 1.7   # نسبة خريطة الطريق، كما في app.js و.fk-map.way


def map_svg(f):
    """خريطة الطريق ومفتاحها وتنويهها، كما في app.js (famMapSVG)."""
    rt = f.get('rt')
    if not rt:
        return ''
    w, a = rt['w'], rt.get('a', [])
    Q, L = w + a, legs(f)
    vb = fit([q[2:4] for q in Q], 26, 110, RT_AR)
    k, many = vb[2] / 360, len(a) > 1

    def dot(q, r, col, op=''):
        return f'<circle cx="{n1(q[2])}" cy="{n1(q[3])}" r="{n1(r * k)}" fill="{col}"{op}/>'

    def line(p, q, ok, arm):
        thin = arm and many
        dash = '' if ok else f' stroke-dasharray="{n1(.1 * k)} {n1((4 if thin else 5) * k)}"'
        return (f'<path d="{curve([p, q])}" fill="none" stroke="{"#e4bb62" if ok else "#d98a63"}" '
                f'stroke-width="{n1((1.4 if thin else 2.3) * k)}"{dash} stroke-linecap="round"/>')

    def text(i, x, y, d):
        date = re.sub(r'\s*\(.*?\)', '', Q[i][1])
        return (f'<text x="{x}" y="{y}" text-anchor="middle" font-size="{n1(13 * k)}" stroke-width="{n1(3 * k)}">{esc(rt_name(Q[i]))}'
                + (f' <tspan font-size="{n1(11.5 * k)}">{esc(date)}</tspan>' if d else '') + '</text>')
    now = [q for q in a if len(q) < 6]
    key = ''.join(f'<span><i class="{c}"></i>{t}</span>' for c, t, on in (
        ('ok', 'انتقال مدوّن تاريخه', any(x[2] for x in L)), ('un', 'انتقال لم يُدوَّن تاريخه', any(not x[2] for x in L)), ('now', 'اليوم', now)) if on)
    ch = RT_CH.get(rt.get('ch'))
    return (f'<svg class="fk-map way" viewBox="{" ".join(n1(v) for v in vb)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="طريق الأسرة من المدينة إلى مواضعها اليوم">'
            f'<use href="/assets/land.svg#land" fill="rgba(159,216,198,.10)" stroke="rgba(159,216,198,.28)" stroke-width="{n1(0.6 * k)}"/>'
            + ''.join(line(*x) for x in L)
            + ''.join(dot(q, 2.8, '#e4bb62') for q in w[1:] + [q for q in a if len(q) > 5])
            + dot(w[0], 10, '#e4bb62', ' opacity=".2"') + dot(w[0], 3.6, '#e4bb62')
            + ''.join(dot(q, 7 if many else 10, '#5fd3b8', ' opacity=".22"') + dot(q, 3.2 if many else 3.8, '#5fd3b8') for q in now)
            + ''.join(text(*x) for x in rt['lb']) + '</svg>'
            + (f'<p class="fk-key">{key}</p>' if L else '')
            + (f'<p class="fk-nt">{esc(rt["nt"])}</p>' if rt.get('nt') else '')
            + (f'<p class="fk-nt fk-cht">أول انتقال مؤرخ لها في زمن «{ch[0]}» (<span class="nw">{ch[1]}</span>).</p>' if ch else ''))


# ---------- خيط الأسرة، كما في app.js (famThread) ----------
def thread_data(D):
    """جداول الخيط من app.js، والنصوص الكاملة من ملف البيانات المؤجَّلة."""
    with open(os.path.join(ROOT, 'assets/app.js'), encoding='utf8') as fh:
        js = fh.read()
    T = {}
    for k in 'HCBAP':
        m = re.search(r'^  const THR_' + k + r' = (\{.*\});$', js, re.M)
        if not m:
            sys.exit(f'لم أجد THR_{k} في assets/app.js')
        T[k] = json.loads(m.group(1))
    with open(os.path.join(ROOT, D['later']), encoding='utf8') as fh:
        T['texts'] = json.load(fh)['texts']
    T['rec'] = {r['id']: r for r in D['pts'] + D['urec']}
    T['bel'] = {b['name']: b for b in D['bellies']['bellies']}
    return T


def thread(f, ctx):
    """يرجع (القسم، هل فيه الجدّ، هل فيه حديث البطن)."""
    D, T = ctx['D'], ctx['thr']
    b, c = f.get('b'), f.get('c')
    anc = T['C'].get(c) if c else None
    per = anc or (T['B'].get(b) if not c and b else None)
    H = T['H'].get(b) if b else None
    A = T['A'].get(c) if c else None
    if not per and not H:
        return '', False, False
    N = [f'<li><small>الأسرة</small><b>{esc(f["n"])}</b></li>']
    way = []
    if b:
        way.append(b)
        n = sum(1 for x in D['fams'] if x.get('b') == b)
        say = (f'في الأطلس {AR(n)} {"أسر" if n <= 10 else "أسرة"} من هذا البطن.' if n > 1 else 'هي الأسرة الوحيدة من هذا البطن في الأطلس.')
        go = f'<a class="thr-go" href="{bel_url(ctx, f.get("t"), b)}">صفحة البطن</a>'
        N.append(f'<li><small>بطنها</small><b>{esc(b)}</b><p>{say}</p>{go}</li>')
        if H or A:
            way.append('حديث')
        if H:
            h = next(x for x in T['bel'][b]['hadith'] if f"{x['c']}:{x['no']}" == H[0])
            grade = re.sub(r' \(من [^)]*\)$', '', h['status'].replace('الدرجة: ', ''))
            N.append(f'<li><small>حديث ورد فيه ذكر {esc(gen(b))}</small><q>{esc(H[1])}</q><p>{esc(D.get("bexpl", {}).get(H[0], ""))}</p>'
                     f'<p class="thr-s">{esc(h["cn"])}، رقم {esc(h["no"])} · {esc(grade)}</p>'
                     f'<details><summary>النص كاملًا</summary><p>{esc(T["texts"][H[0]])}</p></details></li>')
        elif A:
            N.append(f'<li><small>حديث ورد فيه ذكر الجدّ</small><q>{esc(A[0])}</q><p>{esc(A[1])}</p><p class="thr-s">{esc(A[2])}</p>'
                     f'<details><summary>النص كاملًا</summary><p>{esc(A[3])}</p></details></li>')
        else:
            N.append(f'<li class="thr-x"><small>الحديث</small><p>لا نص باسم {esc(gen(b))} في أحاديث الكتب الستة في الأطلس.</p></li>')
    if per:
        p = D['people'][per[0]]
        nm = c if anc else p['name'].split(' (')[0]
        way.append(nm)
        N.append(f'<li><small>{"الجدّ المذكور للأسرة" if anc else "صحابي من البطن"}</small><b>{esc(nm)}</b><p>'
                 + ('دليل النسبة إليه مبيَّن في البطاقة أعلاه.' if anc else 'لم يُذكر للأسرة جدّ بعينه، وهذا صحابي من بطنها، لا جدّ لها.') + '</p></li>')
        r, x = T['rec'].get(per[1]) if per[1] else None, T['P'].get(c) if c else None
        if r:
            pl = (r['p'], r['p'] == 'بدر', per[2], per[3], 'ورد اسمه في من شهد بدرًا.' if not per[2] and p['cat'] == 'badr' else '')
        else:
            pl = (x[0], bool(x[1]), x[2], x[3], x[4]) if x else None
        if pl:
            way.append(pl[0])
            N.append(f'<li><small>{"مشهده" if pl[1] else "موضعه"}</small><b>{esc(pl[0])}</b>' + (f'<q>{esc(pl[2])}</q>' if pl[2] else '')
                     + (f'<p>{esc(pl[4])}</p>' if pl[4] else '') + f'<p class="thr-s">{esc(pl[3])}</p></li>')
        else:
            N.append('<li class="thr-x"><small>موضعه</small><p>لم يُسجَّل له موضع في الأطلس بعد.</p></li>')
    sec = ('<section class="box thr" aria-labelledby="h-thr"><h2 id="h-thr">خيط الأسرة إلى زمن النبي ﷺ</h2>'
           f'<p class="thr-way">{" ← ".join(esc(w) for w in way)}</p><ol>{"".join(N)}</ol></section>')
    return sec, bool(anc), bool(H)


def bel_url(ctx, t, b):
    """صفحة البطن إن كانت له صفحة، وإلا فموضعه في فهرس الأسر."""
    return f'/batn/{BELLY[b]["slug"]}/' if b in BELLY else f'/fam/#{ctx["bel_id"][(t, b)]}'


def og_of(key):
    """صورة معاينة الأسرة، ومعها بصمتها لأن واتساب يحفظ الصورة بعنوانها."""
    full = os.path.join(ROOT, f'assets/og/{key}.jpg')
    if not os.path.exists(full):
        return None
    with open(full, 'rb') as fh:
        return f'{SITE}/assets/og/{key}.jpg?v={hashlib.sha256(fh.read()).hexdigest()[:8]}'


# ---------- الهيكل المشترك ----------
CAT = {'badr': 'شهد بدرًا', 'badr_disputed': 'اختُلف في شهوده بدرًا', 'companion': 'صحابي', 'notable': 'من أعلام الأنصار'}

SHARE_JS = """<script>
(function(){var b=document.getElementById('share');if(!b)return;var n=document.getElementById('note');
b.addEventListener('click',function(){var d={title:document.title,text:b.dataset.text,url:location.href.split('#')[0]};
if(navigator.share){navigator.share(d).catch(function(){});return}
var ok=function(){n.textContent='نُسخ رابط الصفحة، ألصقه حيث تشاء.'},no=function(){n.textContent=d.url};
if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(d.url).then(ok,no);else no()});})();
</script>"""


def page(title, desc, path, body, crumbs, extra_head='', og=None, og_alt='أطلس الأنصار'):
    url = SITE + path
    ld = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + p} for i, (n, p) in enumerate(crumbs)],
    }
    nav = ' <span aria-hidden="true">‹</span> '.join(
        f'<a href="{esc(p)}">{esc(n)}</a>' if i < len(crumbs) - 1 else f'<span aria-current="page">{esc(n)}</span>'
        for i, (n, p) in enumerate(crumbs))
    return f"""<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
{MARK}
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{esc(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="أطلس الأنصار">
<meta property="og:locale" content="ar_AR">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{esc(url)}">
<meta property="og:image" content="{esc(og or SITE + '/assets/og.jpg')}">
<meta property="og:image:alt" content="{esc(og_alt)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0f6b5c">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/icon-192.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/thm-display-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/thm-sans-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/thm-sans-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/fam.css">
<script>{HOLD}</script>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>{extra_head}
</head>
<body>
<header class="top"><a class="brand" href="/">أطلس الأنصار</a><a class="top-go" href="/fam/">كل الأسر</a></header>
<main class="wrap">
<nav class="crumbs" aria-label="مسار الصفحة">{nav}</nav>
{body}
</main>
<footer class="foot">
<p><b>عن درجات الإثبات:</b> يذكر الأطلس لكل أسرة دليل نسبها كما هو: وثيقة، أو مصدر مدوّن، أو الاثنان معًا، أو رواية الأسرة. والرواية لا تُعرض على أنها إثبات.</p>
<p><a href="/">أطلس الأنصار</a> · <a href="/fam/">فهرس أسر الأنصار</a> · <a href="/batn/">بطون الأنصار</a> · <a href="/#ask">اسأل الأطلس</a></p>
</footer>
{SHARE_JS}
</body>
</html>
"""


# ---------- صفحة الأسرة ----------
def fam_page(f, ctx):
    D, by_id, med = ctx['D'], ctx['by_id'], ctx['med']
    key = key_of(f['id'])
    path = f'/fam/{key}/'
    ev_c, ev_l, ev_d = EVF(f, by_id)
    t, b, sub = f.get('t'), f.get('b'), f.get('sub')
    tb = ' · '.join(x for x in (t, b, sub) if x) or 'الأنصار'
    kids = sorted((x for x in D['fams'] if x.get('par') == f['id']), key=lambda x: x['n'])
    parent = by_id.get(f.get('par')) if f.get('par') else None
    subs_txt = [n for n in (f.get('subs') or []) if not any(k['n'] == n for k in kids)]
    gs = f['gs'] if f.get('gs') and f['gs'] not in GS_PLAIN else ''
    why = ' '.join(uniq([ev_d, f.get('bn'), gs])) or 'لم يُذكر تفصيل الدليل بعد.'
    now = now_places(f)
    stations = uniq([s.get('b') or s.get('p') for s in f['s'] if s['k'] != 'معاصر'])
    origin = f['o']['p'] if f.get('o') and f['o'].get('p') else ''
    countries = uniq([s.get('c') for s in f['s'] if s['k'] == 'معاصر'])
    anc = ctx['anc'].get(f['id'])

    # الوصف للبحث والمشاركة
    d1 = f"{f['n']}: من أسر الأنصار" + (f'، من {gen(b)}' if b else '') + (f' من {t}' if t else '') + '.'
    d2 = f" جدّها المذكور {anc_txt(f)}." if f.get('c') else ''
    d3 = f' تقيم اليوم في {join_ar(now[:3])}' + (f' وغيرها' if len(now) > 3 else '') + '.' if now else ''
    desc = (d1 + ' ' + f['df'] if f.get('df') else d1 + d2 + d3 + f' دليل النسب: {ev_l}.').strip()

    title = f"{f['n']} من أسر الأنصار" + (f' · {b}' if b else (f' · {t}' if t else '')) + ' | أطلس الأنصار'

    # البطاقة الداكنة كما في الأطلس
    o1, o2 = 'المدينة', 'منطلق الأنصار' + (f'. الأصل المذكور: {origin}' if origin and not origin.startswith('المدينة') else '')
    un = ' un' if not f.get('rt') or any(not x[2] for x in legs(f)) else ''
    if now:
        t1 = join_ar(now) if len(now) <= 3 else '، '.join(now[:2]) + f' و{AR(len(now) - 2)} غيرها'
        to_html = f'<b>{esc(t1)}</b>اليوم'
    elif f.get('tl'):
        to_html = f'<b>{esc(f["tl"][0])}</b>{esc(f["tl"][1])}'
    else:
        to_html = '<b>اليوم</b>بالتواصل مع الأسرة'
    card = f"""<article class="fk" aria-labelledby="fkName">
<span class="fk-stamp">أطلس الأنصار</span>
<span class="fk-tb">{esc(tb)}</span>
<h1 id="fkName">{esc(f['n'])}</h1>
{f'<span class="fk-anc">الجدّ المذكور: {esc(anc_txt(f))}</span>' if f.get('c') else ''}
{f'<p class="fk-df">{esc(f["df"])}</p>' if f.get('df') else ''}
{map_svg(f)}
<div class="fk-route"><span><b>{esc(o1)}</b>{esc(o2)}</span><span class="ln{un}" aria-hidden="true"></span><span>{to_html}</span></div>
<div class="fk-ev"><span class="evb {ev_c}"><i></i>{esc(ev_l)}</span><br><b>كيف عرفنا؟</b> {esc(why)}{' <b>تنبيه:</b> اختُلف في نسبها بين المصادر.' if f.get('dis') else ''}</div>
</article>"""

    act = f"""<div class="acts">
<a class="btn" href="/#fam-{esc(key)}">افتحها في الأطلس <span>الخريطة والملف الكامل ‹</span></a>
<button type="button" class="btn sec" id="share" data-text="{esc(f['n'])}: من أسر الأنصار، ودليل نسبها في «أطلس الأنصار»"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>شاركها مع العائلة</button>
</div>
<p class="note" id="note" aria-live="polite"></p>"""

    thr, thr_anc, thr_had = thread(f, ctx)

    # النسب
    rows = []
    rows.append(('القبيلة', esc(t) if t else 'الأنصار، ولم تُحدَّد القبيلة بعد'))
    if b:
        rows.append(('البطن', f'<a href="{bel_url(ctx, t, b)}">{esc(b)}</a>' + (f' · {esc(sub)}' if sub else '')))
    if f.get('c'):
        a_txt = esc(anc_txt(f))
        if anc:
            a_txt += f' <small>({esc(CAT.get(anc["cat"], ""))})</small>' if CAT.get(anc['cat']) else ''
        rows.append(('الجدّ المذكور', a_txt))
    if parent:
        rows.append(('فرع من', f'<a href="/fam/{key_of(parent["id"])}/">{esc(parent["n"])}</a>'))
    elif f.get('pa'):
        rows.append(('فرع من', esc(f['pa'])))
    rows.append(('دليل النسب', f'<span class="evb {ev_c}"><i></i>{esc(ev_l)}</span>'))
    lineage = '<section class="box" aria-labelledby="h-nasab"><h2 id="h-nasab">نسبها</h2><dl class="kv">' + ''.join(
        f'<div><dt>{k}</dt><dd>{v}</dd></div>' for k, v in rows) + '</dl></section>'

    # الرحلة والمواضع
    trip = []
    if origin:
        trip.append(f'<li><b>الأصل:</b> {esc(origin)}</li>')
    if stations:
        trip.append(f'<li><b>محطات في طريقها:</b> {esc(join_ar(stations))}</li>')
    for mv in ctx['moves'].get(f['id'], []):
        bits = [f"من {mv['f']}" if mv.get('f') else '', f"إلى {mv['t']}" if mv.get('t') else '']
        line = ' '.join(x for x in bits if x)
        if line:
            extra = ' · '.join(x for x in (mv.get('d'), mv.get('c') if mv.get('c') and mv['c'] != 'غير مصنفة' else '') if x)
            trip.append(f'<li><b>انتقال:</b> {esc(line)}' + (f' <small>({esc(extra)})</small>' if extra else '') + '</li>')
    if now:
        trip.append(f'<li><b>اليوم:</b> {esc(join_ar(now))}' + (f' <small>({esc(join_ar(countries))})</small>' if countries else '') + '</li>')
    else:
        trip.append('<li><b>اليوم:</b> لم تُذكر مواضعها المعاصرة بعد.</li>')
    places = '<section class="box" aria-labelledby="h-trip"><h2 id="h-trip">مواضعها</h2><ul class="trip">' + ''.join(trip) + '</ul></section>'

    # الفروع
    branch = ''
    if kids or subs_txt:
        items = ''.join(f'<a href="/fam/{key_of(k["id"])}/">{esc(k["n"])}</a>' for k in kids) + ''.join(f'<span>{esc(n)}</span>' for n in subs_txt)
        branch = f'<section class="box" aria-labelledby="h-br"><h2 id="h-br">فروعها ({AR(len(kids) + len(subs_txt))})</h2><div class="chips">{items}</div></section>'

    # البطن في التاريخ
    hist = ''
    if b:
        men = ctx['bel_men'].get(b, [])
        parts = []
        if anc and f.get('c') and not thr_anc:
            parts.append(f'<p>جدّها المذكور <b>{esc(anc["name"])}</b>' + (f'، {esc(CAT[anc["cat"]])}' if CAT.get(anc['cat']) else '') + '.</p>')
        if men:
            names = [m['name'] for m in men if not anc or m['name'] != anc['name']]
            shown = names[:8]
            more = len(names) - len(shown)
            if shown:
                parts.append(f'<p>ومن رجال {esc(gen(b))} في صدر الإسلام: ' + esc('، '.join(shown)) + (f' و{AR(more)} غيرهم' if more > 0 else '') + '.</p>')
                parts.append('<p class="muted"><small>هؤلاء من البطن نفسه، وليسوا بالضرورة أجدادًا مباشرين للأسرة.</small></p>')
        note = None if thr_had else ctx['bel_note'].get(b)  # الحديث في الخيط أعلاه
        if note:
            parts.append(f'<p class="qnote">{esc(note[0])} <small>({esc(note[1])})</small></p>')
        if parts:
            hist = f'<section class="box" aria-labelledby="h-hist"><h2 id="h-hist">{esc(b)} في التاريخ</h2>' + ''.join(parts) + '</section>'

    # أسر من البطن نفسه
    sib = ''
    if b:
        excl = {f['id'], f.get('par')} | {k['id'] for k in kids}
        same = [x for x in ctx['by_bel'].get((t, b), []) if x['id'] not in excl]
        if same:
            shown = same[:12]
            more = len(same) - len(shown)
            sib = (f'<section class="box" aria-labelledby="h-sib"><h2 id="h-sib">أسر أخرى من {esc(gen(b))}</h2><div class="chips">'
                   + ''.join(f'<a href="/fam/{key_of(x["id"])}/">{esc(x["n"])}</a>' for x in shown)
                   + (f'<a class="more" href="{bel_url(ctx, t, b)}#h-fams">كلها ({AR(len(same))}) ‹</a>' if more > 0 else '')
                   + '</div></section>')

    crumbs = [('أطلس الأنصار', '/'), ('أسر الأنصار', '/fam/')]
    if b:
        crumbs.append((b, bel_url(ctx, t, b)))
    crumbs.append((f['n'], path))
    body = card + thr + act + lineage + places + branch + hist + sib
    og = og_of(key)
    alt = f"{f['n']} من أسر الأنصار، {ev_l}"
    return path, title, page(title, desc, path, body, crumbs, og=og, og_alt=alt if og else 'أطلس الأنصار')


# ---------- الفهرس ----------
def index_page(ctx):
    D = ctx['D']
    order_t = ['الخزرج', 'الأوس', None]
    total = len(D['fams'])
    blocks = []
    for t in order_t:
        bels = [(bt, b) for (bt, b) in ctx['by_bel'] if bt == t]
        bels.sort(key=lambda k: (k[1] is None, -len(ctx['by_bel'][k]), k[1] or ''))
        if not bels:
            continue
        n_t = sum(len(ctx['by_bel'][k]) for k in bels)
        tname = t or 'أسر لم تُحدَّد قبيلتها بعد'
        inner = []
        for k in bels:
            fams = ctx['by_bel'][k]
            bname = k[1] or ('بطن لم يُحدَّد بعد' if t else '')
            lis = ''.join(
                f'<li><a href="/fam/{key_of(x["id"])}/"><b>{esc(x["n"])}</b>'
                f'<span>{esc(join_ar(now_places(x)[:2]) or "—")}</span></a>'
                f'<i class="evb {EVF(x, ctx["by_id"])[0]}" title="{esc(EVF(x, ctx["by_id"])[1])}"></i></li>'
                for x in fams)
            go = f'<a class="bel-go" href="{bel_url(ctx, *k)}">صفحة البطن ‹</a>' if k[1] in BELLY else ''
            head = f'<h3 id="{ctx["bel_id"][k]}">{esc(bname)} <small>{AR(len(fams))}</small>{go}</h3>' if bname else ''
            inner.append(f'<div class="bel">{head}<ul class="flist">{lis}</ul></div>')
        blocks.append(f'<section class="tribe"><h2>{esc(tname)} <small>{AR(n_t)} أسرة</small></h2>{"".join(inner)}</section>')
    title = 'أسر الأنصار: فهرس الأسر حسب القبيلة والبطن | أطلس الأنصار'
    desc = f'فهرس {AR(total)} أسرة من أسر الأنصار من الأوس والخزرج، مرتبة حسب البطن، مع مواضعها اليوم ودرجة إثبات نسب كل أسرة.'
    body = f"""<section class="intro">
<h1>أسر الأنصار</h1>
<p>{AR(total)} أسرة في الأطلس، مرتبة حسب القبيلة ثم البطن. لكل أسرة صفحة فيها نسبها ومواضعها ودليل نسبها. وإن كنت تعرف بطنك فابدأ من <a href="/batn/">بطون الأنصار</a>.</p>
<label class="find"><span class="sr">ابحث عن أسرة</span><input id="ff" type="search" placeholder="ابحث باسم الأسرة أو الموضع" autocomplete="off"></label>
<p class="legend"><span><i class="evb ev-both"></i>ثابتة بوثيقة ومصدر مدوّن</span><span><i class="evb ev-doc"></i>ثابتة بوثيقة</span><span><i class="evb ev-book"></i>ثابتة بمصدر مدوّن</span><span><i class="evb ev-oral"></i>رواية أو فرع</span></p>
</section>
{''.join(blocks)}
<p class="none" id="fnone" hidden>لا أسرة بهذا الاسم في الأطلس بعد. جرّب <a href="/#ask">اسأل الأطلس</a>.</p>
<script>
(function(){{var q=document.getElementById('ff'),none=document.getElementById('fnone');
var n=function(s){{return s.replace(/[\\u064B-\\u0652\\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/(^| )ال/g,'$1').toLowerCase()}};
var L=[].slice.call(document.querySelectorAll('.flist li')).map(function(li){{return [li,n(li.textContent)]}});
q.addEventListener('input',function(){{var v=n(q.value.trim()),c=0;
L.forEach(function(x){{var ok=!v||x[1].indexOf(v)>=0;x[0].hidden=!ok;if(ok)c++}});
document.querySelectorAll('.bel').forEach(function(b){{b.hidden=!b.querySelector('li:not([hidden])')}});
document.querySelectorAll('.tribe').forEach(function(t){{t.hidden=!t.querySelector('.bel:not([hidden])')}});
none.hidden=c>0}});}})();
</script>"""
    crumbs = [('أطلس الأنصار', '/'), ('أسر الأنصار', '/fam/')]
    return page(title, desc, '/fam/', body, crumbs)


# ---------- صفحة البطن ----------
MARKS = re.compile('[\u064b-\u0652\u0640\u0670]')


def plain(s):
    return MARKS.sub('', s).translate(str.maketrans('أإآى', 'اااي'))


def clean(s):
    """النص نفسه بلا علامات اتجاه ولا مسافات زائدة، مع ﷺ مكان صيغة الصلاة."""
    s = re.sub('[\u200e\u200f\u202a-\u202e]', '', s)
    s = re.sub(r'ـ? ?صلى الله عليه وسلم ?ـ?', ' ﷺ ', s)
    s = re.sub(r'\{ ?', '﴿', re.sub(r' ?\}', '﴾', s))
    s = re.sub(r'\s+', ' ', s)
    return re.sub(r' ([،؟:]|\.(?=\s|$))', r'\1', s).strip()


def cut(text, a, z, where):
    """يقتطع من النص المشكول ما بين أول الكلمات (a) وآخرها (z)، بلفظ المصدر."""
    t = re.sub('[\u200e\u200f\u202a-\u202e]', '', re.sub(r'\s+', ' ', text))
    idx = [i for i, c in enumerate(t) if not MARKS.match(c)]
    p = plain(t)
    i = p.find(plain(a))
    j = p.find(plain(z), i) if i >= 0 else -1
    if i < 0 or j < 0:
        sys.exit(f'لم أجد المقطع «{a} … {z}» في {where}')
    j += len(plain(z))
    q = t[idx[i]:idx[j] if j < len(idx) else len(t)]
    q = re.sub(r'\([0-9٠-٩]+\)', '', q)                    # أرقام الهوامش
    q = clean(q.replace('"', '')).strip(' ،.ـ')
    return q + ('﴾' if q.count('﴿') > q.count('﴾') else '')


def grade_of(h):
    return re.sub(r' \(من [^)]*\)$', '', h['status'].replace('الدرجة: ', ''))


def refs(keys, hs):
    """«صحيح البخاري 655 و656 · صحيح مسلم 1520»، ومع الضعيف درجته."""
    by = {}
    for k in keys:
        h = hs[k]
        weak = ' <i class="weak">ضعيف</i>' if 'ضعيف' in h['status'] else ''
        by.setdefault(h['cn'], []).append(esc(h['no']) + weak)
    return ' · '.join(f'{esc(c)} {"، ".join(L)}' for c, L in by.items())


def man_name(p):
    """الاسم بلا شرح النسبة، فالبطن معلوم من الصفحة."""
    return re.sub(r' \([^)]*(?:بني|الخزرجي|الخزرج|الأوس|ابن أخي)[^)]*\)', '', p['name'])


def count(n, one, two, few, many):
    """العدد مع المعدود: أسرة واحدة، أسرتان، 3 أسر، 11 أسرة."""
    r = n % 100
    return one if n == 1 else two if n == 2 else f'{AR(n)} {few if 3 <= r <= 10 else many}'


def n_fams(n):
    return count(n, 'أسرة واحدة', 'أسرتان', 'أسر', 'أسرة')


def bel_men(b, ctx):
    """رجال البطن بلا تكرار للاسم."""
    seen, out = set(), []
    for p in ctx['bel_men'].get(b, []):
        nm = man_name(p)
        if nm in seen:
            continue
        seen.add(nm)
        out.append((nm, p['cat']))
    return out


def bel_spread(fams, med):
    """مواضع أسر البطن اليوم، دون المتلاصق منها."""
    pts = {}
    for f in fams:
        for s in f['s']:
            if s['k'] == 'معاصر' and s.get('x') is not None and math.hypot(s['x'] - med[0], s['y'] - med[1]) > 1:
                pts[(round(s['x']), round(s['y']))] = (s['x'], s['y'])
    return [pts[k] for k in sorted(pts)]


def spread_svg(b, pts, med):
    vb = fit([med] + pts, 26, 110, 2.1)
    k = vb[2] / 360
    return (f'<svg class="fk-map" viewBox="{" ".join(n1(v) for v in vb)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="مواضع أسر {esc(gen(b))} اليوم على الخريطة">'
            f'<use href="/assets/land.svg#land" fill="rgba(159,216,198,.10)" stroke="rgba(159,216,198,.28)" stroke-width="{n1(0.6 * k)}"/>'
            + ''.join(f'<path d="{curve([med, p])}" fill="none" stroke="#5fd3b8" stroke-opacity=".38" stroke-width="{n1(k)}"/>' for p in pts)
            + ''.join(f'<circle cx="{n1(x)}" cy="{n1(y)}" r="{n1(2.8 * k)}" fill="#5fd3b8"/>' for x, y in pts)
            + f'<circle cx="{n1(med[0])}" cy="{n1(med[1])}" r="{n1(10 * k)}" fill="#e4bb62" opacity=".2"/><circle cx="{n1(med[0])}" cy="{n1(med[1])}" r="{n1(3.8 * k)}" fill="#e4bb62"/></svg>')


def src_of(rec, skip='تاريخ قبائل'):
    """مصدر السجل: الكتاب والصفحة إن ذُكرت."""
    s = next(x for x in rec['srcs'] if skip not in x['b'])
    name = {'جمهرة ابن حزم': 'جمهرة أنساب العرب (ابن حزم)'}.get(s['b'], s['b'])
    return s, name + (f"، ص{s['p']}" if s.get('p') else '')


def belly_page(b, ctx):
    D, T, B = ctx['D'], ctx['thr'], BELLY[b]
    bel = T['bel'][b]
    t, g = bel['tribe'], gen(b)
    path = f'/batn/{B["slug"]}/'
    fams = ctx['by_bel'].get((t, b), [])
    men = bel_men(b, ctx)
    hs = {f"{h['c']}:{h['no']}": h for h in bel['hadith']}

    # كل حديث مسجَّل للبطن في موضوع واحد، لا يُنسى ولا يتكرر
    used = [k for x in B['themes'] for k in K(x[2]) + K(x[5])] + [k for _, ks in B['also'] for k in K(ks)]
    if sorted(used) != sorted(hs):
        sys.exit(f'{b}: أحاديث بلا موضوع {sorted(set(hs) - set(used))}، أو زائدة {sorted(set(used) - set(hs))}، أو مكررة')

    # البطاقة
    cs = {}
    for f in fams:
        for c in uniq([s.get('c') for s in f['s'] if s['k'] == 'معاصر']):
            cs[c] = cs.get(c, 0) + 1
    cs = sorted(cs.items(), key=lambda x: (-x[1], x[0]))
    pts = bel_spread(fams, ctx['med']) if fams else []
    stats = [x for x in (
        (AR(len(fams)), 'أسرة في الأطلس') if fams else None,
        (AR(len(men)), 'من رجاله'),
        (AR(len(hs)), 'نصًّا في الكتب الستة') if hs else None) if x]
    where = ''
    if pts:
        where = ('<p class="bt-key"><span><i class="g"></i>المدينة المنورة</span><span><i class="t"></i>مواضع أسره اليوم</span></p>'
                 '<p class="bt-cs"><small>عدد الأسر في كل بلد:</small> ' + ' · '.join(f'{esc(c)} {AR(n)}' for c, n in cs) + '</p>')
    card = f"""<article class="fk bt" aria-labelledby="btName">
<span class="fk-stamp">أطلس الأنصار</span>
<span class="fk-tb">بطن من {esc(t)}</span>
<h1 id="btName">{esc(b)}</h1>
<p class="bt-lead">{esc(B['lead'])}</p>
<ul class="bt-n">{''.join(f'<li><b>{n}</b>{x}</li>' for n, x in stats)}</ul>
{spread_svg(b, pts, ctx['med']) if pts else ''}
{where}
</article>"""

    # التنقل داخل الصفحة
    nav = [('h-fams', 'أسره اليوم') if fams else None,
           ('h-had', 'في الحديث') if B['themes'] or B.get('person') else None,
           ('h-men', 'رجاله') if men else None, ('h-add', 'أضف أسرتك')]
    nav = '<nav class="bt-nav" aria-label="أقسام الصفحة">' + ''.join(f'<a href="#{x[0]}">{x[1]}</a>' for x in nav if x) + '</nav>'

    # الأسر، وهي أول ما يبحث عنه الزائر
    if fams:
        ev = {'ev-both': 0, 'ev-doc': 0, 'ev-book': 0, 'ev-oral': 0}
        lis = []
        for f in fams:
            e = EVF(f, ctx['by_id'])
            ev[e[0]] += 1
            lis.append(f'<li><a href="/fam/{key_of(f["id"])}/"><b>{esc(f["n"])}</b><span>{esc(join_ar(now_places(f)[:2]) or "لم يُذكر موضعها")}</span></a>'
                    f'<i class="evb {e[0]}" title="{esc(e[1])}"></i></li>')
        cutn = 12 if len(lis) > 16 else len(lis)   # القائمة الطويلة تُطوى، فلا تحجب ما بعدها
        lg = [('ev-both', 'ثابتة بوثيقة ومصدر مدوّن'), ('ev-doc', 'ثابتة بوثيقة'), ('ev-book', 'ثابتة بمصدر مدوّن'), ('ev-oral', 'رواية أو فرع')]
        fam_sec = (f'<section class="box" aria-labelledby="h-fams"><h2 id="h-fams">أسر {esc(g)} في الأطلس ({AR(len(fams))})</h2>'
                   '<p class="legend">' + ''.join(f'<span><i class="evb {c}"></i>{x}: {AR(ev[c])}</span>' for c, x in lg if ev[c]) + '</p>'
                   f'<ul class="flist">{"".join(lis[:cutn])}</ul>'
                   + (f'<details class="bt-also"><summary>اعرض بقية الأسر ({AR(len(lis) - cutn)})</summary><ul class="flist">{"".join(lis[cutn:])}</ul></details>' if len(lis) > cutn else '')
                   + '</section>')
    else:
        fam_sec = f'<section class="box" aria-labelledby="h-fams"><h2 id="h-fams">أسر {esc(g)} في الأطلس</h2><p class="muted">لا أسرة مذكورة من هذا البطن في الأطلس حتى الآن.</p></section>'

    # النسب والدار
    root = ''
    if B['nasab'] or B['home']:
        rows = []
        if B['nasab']:
            s = uniq([src_of(T['rec'][i])[1] if i in T['rec'] else i for i in B['nasab'][1]])
            rows.append('<div><dt>النسب</dt><dd>' + esc(B['nasab'][0]) + (f'<br><small>{esc(B["nasab_note"])}</small>' if B.get('nasab_note') else '')
                        + f'<br><small>{esc(" · ".join(s))}</small></dd></div>')
        if B['home']:
            i, a, z = B['home']
            s, nm = src_of(T['rec'][i])
            q = cut(s['q'], a, z, i).replace('ساعده', 'ساعدة')
            rows.append(f'<div><dt>الدار في المدينة</dt><dd class="bt-q"><q>{esc(q)}</q><small>{esc(nm)}</small></dd></div>')
        root = f'<section class="box" aria-labelledby="h-root"><h2 id="h-root">{"نسبه وداره" if B["home"] and B["nasab"] else "داره" if B["home"] else "نسبه"}</h2><dl class="kv">{"".join(rows)}</dl></section>'

    # الحديث
    had = ''
    items = []
    for ti, note, k, a, z, more in B['themes']:
        k, h = K(k)[0], hs[K(k)[0]]
        full = clean(T['texts'][k])
        items.append(f'<li><h3>{esc(ti)}</h3><p>{esc(note)}</p><q>{esc(cut(T["texts"][k], a, z, k))}</q>'
                     f'<p class="thr-s">{esc(h["cn"])}، رقم {esc(h["no"])} · {esc(grade_of(h))}</p>'
                     + (f'<p class="thr-s">ورد أيضًا في: {refs(K(more), hs)}</p>' if more else '')
                     + f'<details><summary>النص كاملًا</summary><p>{esc(full)}</p></details></li>')
    if B.get('person'):
        A = T['A'][B['person']]
        items.append(f'<li><h3>حديث عن رجل منه</h3><p>{esc(A[1])}</p><q>{esc(A[0])}</q><p class="thr-s">{esc(A[2])}</p>'
                     f'<details><summary>النص كاملًا</summary><p>{esc(A[3])}</p></details></li>')
    if items:
        intro = (f'<p class="muted">في الكتب الستة {AR(len(hs))} نصًّا فيها ذكر {esc(g)}، وهذه موضوعاتها.</p>' if len(hs) > 10 else
                 f'<p class="muted">في الكتب الستة {count(len(hs), "نص واحد", "نصّان", "نصوص", "نصًّا")} فيها ذكر {esc(g)}، وهذه موضوعاتها.</p>' if hs else
                 f'<p class="muted">لا نص باسم {esc(g)} في أحاديث الكتب الستة في الأطلس.</p>')
        also = ('<details class="bt-also"><summary>نصوص أخرى فيها ذكر البطن</summary><ul>'
                + ''.join(f'<li>{esc(x)}: <span>{refs(K(ks), hs)}</span></li>' for x, ks in B['also']) + '</ul></details>') if B['also'] else ''
        had = f'<section class="box bt-had" aria-labelledby="h-had"><h2 id="h-had">{esc(b)} في الحديث</h2>{intro}<ol>{"".join(items)}</ol>{also}</section>'

    # الرجال
    grp = [('badr', 'شهدوا بدرًا'), ('companion', 'صحابة آخرون'), ('notable', 'من أعلامه'), ('badr_disputed', 'اختُلف في شهودهم بدرًا')]
    men_sec = ''
    if men:
        parts = []
        for c, ti in grp:
            L = [n for n, x in men if x == c]
            if L:
                parts.append(f'<h3>{ti} <small>{AR(len(L))}</small></h3><p>{esc("، ".join(L))}.</p>')
        men_sec = (f'<section class="box bt-men" aria-labelledby="h-men"><h2 id="h-men">من رجال {esc(g)}</h2>{"".join(parts)}'
                   '<p class="muted"><small>هؤلاء من البطن نفسه، وليسوا بالضرورة أجدادًا لأسره المذكورة هنا.</small></p></section>')

    # من يعرف بطنه ولا يجد أسرته
    mail = 'mailto:info@alansar-atlas.com?subject=' + urllib.parse.quote(f'أسرة من {g}') + '&amp;body=' + urllib.parse.quote(
        f'السلام عليكم\r\nاسم الأسرة: \r\nالبطن: {b}\r\nموضعها اليوم: \r\nالجدّ المعروف إن وُجد: \r\nما لديكم من وثيقة أو مصدر أو رواية: \r\n')
    add = f"""<section class="box bt-add" aria-labelledby="h-add"><h2 id="h-add">أسرتك من {esc(g)} ولا تجدها هنا؟</h2>
<p>{f'المذكور هنا {n_fams(len(fams))} مما وصل إلى الأطلس، وليس كل أسر البطن.' if fams else 'لم تصل إلى الأطلس أسرة من هذا البطن بعد.'} أرسل اسم الأسرة وموضعها وما لديك من وثيقة أو مصدر أو رواية. تُراجَع المعلومة قبل إضافتها، ويُكتب دليلها كما هو.</p>
<div class="acts"><a class="btn" href="{mail}">أرسل معلومات أسرتك</a><a class="btn sec" href="/fam/">ابحث في كل الأسر</a></div></section>"""
    share = f"""<div class="acts one"><button type="button" class="btn sec" id="share" data-text="{esc(b)}: نسبهم ورجالهم وأسرهم اليوم في «أطلس الأنصار»">شارك صفحة البطن</button></div>
<p class="note" id="note" aria-live="polite"></p>"""

    title = f'{b} من {t}: نسبهم ورجالهم وأسرهم اليوم | أطلس الأنصار'
    desc = (B['lead'] + (f' في الأطلس {n_fams(len(fams))} من هذا البطن' + (f' في {join_ar([c for c, _ in cs[:3]])}' + (' وغيرها' if len(cs) > 3 else '') if cs else '') + '.' if fams else ''))
    crumbs = [('أطلس الأنصار', '/'), ('بطون الأنصار', '/batn/'), (b, path)]
    og = og_of('batn-' + B['slug'])
    return path, page(title, desc, path, card + nav + fam_sec + root + had + men_sec + add + share, crumbs, og=og,
                      og_alt=f'{b} من {t} في أطلس الأنصار' if og else 'أطلس الأنصار')


def bellies_index(ctx):
    D = ctx['D']
    blocks = []
    for t in ('الخزرج', 'الأوس'):
        L = [x for x in D['bellies']['bellies'] if x['tribe'] == t]
        nf = lambda x: len(ctx['by_bel'].get((t, x['name']), []))
        own = sorted((x for x in L if x['name'] in BELLY), key=lambda x: (-nf(x), -len(x['hadith']), x['name']))
        rest = sorted((x for x in L if x['name'] not in BELLY), key=lambda x: (-len(bel_men(x['name'], ctx)), x['name']))
        cards = ''.join(
            f'<li><a href="/batn/{BELLY[x["name"]]["slug"]}/"><b>{esc(x["name"])}</b><span>{esc(BELLY[x["name"]]["lead"])}</span>'
            f'<small>{" · ".join(y for y in (n_fams(nf(x)) if nf(x) else "", AR(len(bel_men(x["name"], ctx))) + " من رجاله", (str(len(x["hadith"])) + " نصًّا") if x["hadith"] else "") if y)}</small></a></li>'
            for x in own)
        other = ''.join(f'<li><b>{esc(x["name"])}</b>: {esc("، ".join(n for n, _ in bel_men(x["name"], ctx)))}</li>' for x in rest if bel_men(x['name'], ctx))
        blocks.append(f'<section class="tribe"><h2>بطون {esc(t)}</h2><ul class="blist">{cards}</ul>'
                      + (f'<details class="box bt-also"><summary>بطون أخرى يذكرها الأطلس برجالها ({AR(len(rest))})</summary><ul>{other}</ul></details>' if other else '') + '</section>')
    title = 'بطون الأنصار من الأوس والخزرج | أطلس الأنصار'
    desc = f'صفحة لكل بطن من {AR(len(BELLY))} بطنًا من الأوس والخزرج: نسبه وداره في المدينة، وما ورد فيه من حديث، ورجاله، وأسره اليوم.'
    body = f"""<section class="intro"><h1>بطون الأنصار</h1>
<p>البطن فرع من القبيلة تجتمع فيه أسر كثيرة. إن كنت تعرف بطنك فافتح صفحته: نسبه، وما ورد فيه من حديث، ورجاله، وأسره اليوم.</p></section>
{''.join(blocks)}"""
    return page(title, desc, '/batn/', body, [('أطلس الأنصار', '/'), ('بطون الأنصار', '/batn/')])


# ---------- الملفات المساندة ----------
def fonts():
    """خطوط الهوية ملفات ثابتة في assets/fonts (تشترك فيها الصفحة الرئيسية وصفحات الأسر)."""
    need = ['thm-sans-400', 'thm-sans-700', 'thm-display-700']
    missing = [n for n in need if not os.path.exists(os.path.join(ROOT, f'assets/fonts/{n}.woff2'))]
    if missing:
        sys.exit('خطوط ناقصة في assets/fonts: ' + ', '.join(missing))


def main():
    D = load()
    fams = D['fams']
    by_id = {f['id']: f for f in fams}
    medp = next((p for p in D['places'] if p['p'] == 'المدينة المنورة' and p.get('x') is not None), None)
    med = (medp['x'], medp['y']) if medp else None

    by_bel = {}
    for f in sorted(fams, key=lambda x: x['n']):
        by_bel.setdefault((f.get('t'), f.get('b')), []).append(f)
    bel_id = {k: f'b{i + 1}' for i, k in enumerate(sorted(by_bel, key=lambda k: (k[0] or '~', k[1] or '~')))}

    # الجدّ المذكور إن كان من رجال الأطلس: people.fam فيه st:<id>:<n>
    anc = {}
    for p in D['people'].values():
        for ref in p.get('fam') or []:
            m = re.match(r'st:(.+):\d+$', ref)
            if m and m.group(1) in by_id and m.group(1) not in anc:
                anc[m.group(1)] = p
    # رجال كل بطن: أهل بدر أولًا ثم الصحابة ثم الأعلام
    rank = {'badr': 0, 'companion': 1, 'notable': 2, 'badr_disputed': 3}
    bel_men = {}
    for p in sorted(D['people'].values(), key=lambda p: (rank.get(p['cat'], 9), p['name'])):
        if p.get('bc'):
            bel_men.setdefault(p['bc'], []).append(p)
    # سطر واحد عن البطن من نص ثابت (حديث بنصه في النسخة المرجعية)
    bel_note = {}
    for c in D['bellies'].get('curated', []):
        if c.get('belly') not in bel_note and c.get('note') and str(c.get('basis', '')).startswith('نص'):
            ref = str(c.get('ref'))
            if re.search(r'رقم (3789|3790)', ref):
                note = KHAYR
            elif 'مسلم · رقم 1519' in ref:
                note = 'قال النبي ﷺ لبني سلمة لما أرادوا أن ينتقلوا قرب المسجد: «يا بني سلمة، دياركم تُكتب آثاركم».'
            else:
                note = c['note']
            bel_note[c['belly']] = (note, c.get('ref', ''))

    ctx = dict(D=D, by_id=by_id, med=med, by_bel=by_bel, bel_id=bel_id, anc=anc, bel_men=bel_men,
               bel_note=bel_note, moves=D.get('moves', {}), thr=thread_data(D))

    fonts()
    write('assets/land.svg', f'<svg xmlns="http://www.w3.org/2000/svg"><path id="land" d="{D["land"]}"/></svg>\n')

    changed = 0
    keys = set()
    for f in fams:
        path, _, text = fam_page(f, ctx)
        keys.add(key_of(f['id']))
        changed += write(path.lstrip('/') + 'index.html', text)
    changed += write('fam/index.html', index_page(ctx))
    miss = {b for _, b in by_bel if b} - set(BELLY)
    if miss:
        print('بطون فيها أسر ولا صفحة لها: ' + '، '.join(sorted(miss)))
    with open(os.path.join(ROOT, 'assets/app.js'), encoding='utf8') as fh:
        m = re.search(r'^  const BATN = (\{.*\});$', fh.read(), re.M)
    if not m or json.loads(m.group(1)) != {b: v['slug'] for b, v in BELLY.items()}:
        sys.exit('قائمة BATN في assets/app.js لا تطابق tools/bellies.py')
    slugs = set()
    for b in BELLY:
        path, text = belly_page(b, ctx)
        slugs.add(BELLY[b]['slug'])
        changed += write(path.lstrip('/') + 'index.html', text)
    changed += write('batn/index.html', bellies_index(ctx))

    # صفحات أسر حُذفت من البيانات: تُحذف ما دامت من صنع هذا السكربت
    for top, keep in (('fam', keys), ('batn', slugs)):
        for d in sorted(os.listdir(os.path.join(ROOT, top))):
            full = os.path.join(ROOT, top, d)
            if os.path.isdir(full) and d not in keep:
                idx = os.path.join(full, 'index.html')
                if os.path.exists(idx) and MARK in open(idx, encoding='utf8').read():
                    shutil.rmtree(full)
                    changed += 1

    urls = [SITE + '/', SITE + '/fam/', SITE + '/batn/'] + [f'{SITE}/batn/{k}/' for k in sorted(slugs)] + [f'{SITE}/fam/{k}/' for k in sorted(keys)]
    changed += write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                     + ''.join(f'  <url><loc>{u}</loc></url>\n' for u in urls) + '</urlset>\n')
    changed += write('robots.txt', f'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin/\n\nSitemap: {SITE}/sitemap.xml\n')
    print(f'{len(fams)} أسرة و{len(slugs)} بطنًا، تغيّر {changed} ملف')


if __name__ == '__main__':
    main()
