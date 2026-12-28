#!/usr/bin/env python3
"""صورة معاينة لكل أسرة (1200×630) تظهر في واتساب وغيره قبل فتح رابط صفحتها.

فيها اسم الأسرة وقبيلتها وبطنها وجدّها المذكور ودرجة دليلها وطريقها على الخريطة، بألوان الأطلس وخطوطه.
يكتب assets/og/<key>.jpg، ويحفظ بصمة ما رُسم في tools/og.json، فلا يعيد إلا ما تغيّر.

يُشغَّل قبل build_pages.py:  python3 tools/build_og.py   (يحتاج Pillow، وlibfribidi لوصل الحروف العربية)
"""
import hashlib
import itertools
import json
import math
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor

from PIL import Image, ImageDraw, ImageFont, features

sys.dont_write_bytecode = True
import build_pages as P  # noqa: E402

ROOT = P.ROOT
W, H, K = 1200, 630, 2          # يُرسم بضعف المقاس ثم يُصغَّر
RIGHT, TEXTW = 1130, 640
VER = '3'                       # يُرفع عند تغيير التصميم فتُعاد الصور كلها
GOLD, COPPER, TEAL, INK, SOFT = '#e4bb62', '#d98a63', '#5fd3b8', '#ffffff', '#c9d9d3'
EVC = {'ev-both': TEAL, 'ev-doc': TEAL, 'ev-book': GOLD, 'ev-oral': '#dfe9e5'}


def font(name, size):
    return ImageFont.truetype(os.path.join(ROOT, f'assets/fonts/{name}.woff2'), size * K, layout_engine=ImageFont.Layout.RAQM)


AR = dict(direction='rtl', language='ar')


def width(s, f):
    return f.getlength(s, **AR) / K


def wrap(s, f, maxw):
    lines, cur = [], ''
    for w in s.split():
        t = f'{cur} {w}'.strip()
        if cur and width(t, f) > maxw:
            lines.append(cur)
            cur = w
        else:
            cur = t
    return lines + [cur]


def fit_text(s, name, sizes, maxw, maxl):
    """أكبر مقاس يتسع له العرض وعدد الأسطر."""
    for z in sizes:
        f = font(name, z)
        L = wrap(s, f, maxw)
        if len(L) <= maxl and all(width(x, f) <= maxw for x in L):
            return f, z, L
    sys.exit(f'نص لا تتسع له الصورة: {s}')


def name_lines(s):
    """سطر واحد إن اتسع، وإلا سطران أو ثلاثة متقاربة الطول، ولا ينتهي سطر بـ«بن» ولا ينقطع ما بين القوسين إن أمكن."""
    ws = s.split()
    for n, sizes in ((1, (92, 84, 76, 70)), (2, (84, 76, 68, 62, 56)), (3, (62, 56, 50, 44))):
        for z in sizes:
            f, best = font('thm-display-700', z), None
            for cut in itertools.combinations(range(1, len(ws)), n - 1):
                L = [' '.join(ws[a:b]) for a, b in zip((0,) + cut, cut + (len(ws),))]
                ww = [width(x, f) for x in L]
                if max(ww) > TEXTW:
                    continue
                bad = sum(x.split()[-1] in ('بن', 'بنت', 'آل', 'أبي', 'أبو', 'عبد', 'من', 'في', 'بيت') for x in L[:-1])
                bad += sum(x.count('(') != x.count(')') for x in L[:-1])
                cost = max(ww) + 400 * bad
                if best is None or cost < best[0]:
                    best = (cost, L)
            if best:
                return f, z, best[1]
    sys.exit(f'اسم لا تتسع له الصورة: {s}')


def info(f, D, by_id, med):
    rt = f.get('rt') or {'w': [['', '', med[0], med[1], 1]]}
    way, today = [q[2:4] for q in rt['w']], [q[2:4] for q in rt.get('a', [])]
    r1 = lambda L: [[round(x, 1), round(y, 1)] for x, y in L]
    ev_c, ev_l, _ = P.EVF(f, by_id)
    return dict(n=f['n'], tb=' · '.join(x for x in (f.get('t'), f.get('b')) if x), c=P.anc_txt(f), ev=[ev_c, ev_l],
                pts=r1(way), now=r1(today), ok=[[q[4] for q in rt['w'][1:]], [q[4] for q in rt.get('a', [])]])


def info_belly(b, D, med):
    """بطاقة البطن: مواضع أسره اليوم حول المدينة."""
    by = {}
    for p in D['people'].values():
        by.setdefault(p.get('bc'), []).append(p)
    t = next(x['tribe'] for x in D['bellies']['bellies'] if x['name'] == b)
    fams = [f for f in D['fams'] if f.get('b') == b]
    men = len(P.bel_men(b, {'bel_men': by}))
    pts = P.bel_spread(fams, med)
    return dict(n=b, tb=t, c='', kind='batn', star=[[round(x, 1), round(y, 1)] for x, y in pts],
                ev=['ev-doc', (P.n_fams(len(fams)) + ' في الأطلس' if fams else 'نسبه ورجاله') + f' · {men} من رجاله'],
                pts=[[round(med[0], 1), round(med[1], 1)]])


def draw(job):
    key, d, land = job
    im = Image.new('RGB', (W * K, H * K), '#0c1f1a')
    g = ImageDraw.Draw(im, 'RGBA')
    # الخريطة في النصف الأيسر
    box = (50, 70, 390, 490)
    star = d.get('star') or []
    today = d.get('now') or []
    vb = P.fit([tuple(p) for p in d['pts'] + today + star], 14, 110, box[2] / box[3])
    s = box[2] / vb[2]
    at = lambda x, y: ((box[0] + (x - vb[0]) * s) * K, (box[1] + (y - vb[1]) * s) * K)
    for ring in land:
        q = [at(x, y) for x, y in ring]
        if max(x for x, _ in q) < 0 or min(x for x, _ in q) > W * K or max(y for _, y in q) < 0 or min(y for _, y in q) > H * K:
            continue
        g.polygon(q, fill=(28, 58, 50, 255))
        g.line(q + q[:1], fill=(159, 216, 198, 80), width=K)
    # تعتيم إلى اليمين ليُقرأ النص
    m = Image.linear_gradient('L').rotate(90).resize((W * K, H * K))
    m = m.point([max(0, min(255, int((v / 255 - .30) / .28 * 250))) for v in range(256)])
    im.paste(Image.new('RGB', im.size, '#06100d'), (0, 0), m)
    g = ImageDraw.Draw(im, 'RGBA')
    dot = lambda x, y, r, c: g.ellipse([x - r * K, y - r * K, x + r * K, y + r * K], fill=c)
    P2 = [at(*p) for p in d['pts']]
    T2 = [at(*p) for p in today]
    many = len(T2) > 1
    # الطريق خط واحد، ومواضع اليوم تتفرع من آخره
    # المتصل انتقال مدوّن تاريخه، والمنقّط النحاسي لم يُدوَّن تاريخه
    ok = d.get('ok') or [[], []]
    segs = [(P2[-1], q, 2.6 if many else 4, o) for q, o in zip(T2, ok[1]) if P2 and math.dist(P2[-1], q) > 2 * K] + [(a, b, 4, o) for a, b, o in zip(P2, P2[1:], ok[0])]
    for (ax, ay), (bx, by), lw, sure in segs:
        run = 0
        mx, my = (ax + bx) / 2, (ay + by) / 2 - math.hypot(bx - ax, by - ay) * .18
        line = [((1 - t) ** 2 * ax + 2 * t * (1 - t) * mx + t * t * bx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * my + t * t * by) for t in (i / 200 for i in range(201))]
        for a, b in zip(line, line[1:]):
            if sure:
                g.line([a, b], fill=GOLD, width=round(lw * K))
            else:
                step = math.hypot(b[0] - a[0], b[1] - a[1])
                gap = lw * 2.6 * K
                if int((run + step) / gap) > int(run / gap):
                    dot(*b, lw * .62, COPPER)
                run += step
    for p in P2[1:]:
        dot(*p, 6, GOLD)
    for p in star:
        (ax, ay), (bx, by) = P2[0], at(*p)
        mx, my = (ax + bx) / 2, (ay + by) / 2 - math.hypot(bx - ax, by - ay) * .18
        g.line([((1 - t) ** 2 * ax + 2 * t * (1 - t) * mx + t * t * bx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * my + t * t * by) for t in (i / 60 for i in range(61))],
               fill=(95, 211, 184, 90), width=2 * K)
        dot(bx, by, 5, TEAL)
    if P2:
        dot(*P2[0], 24, (228, 187, 98, 60)); dot(*P2[0], 10, GOLD)
    for p in T2:
        dot(*p, 15 if many else 24, (95, 211, 184, 60)); dot(*p, 7 if many else 10, TEAL)
    # النص
    nf, nz, NL = name_lines(d['n'])
    rows = [('b', ('من بطون الأنصار' if d.get('kind') else 'من أسر الأنصار') + (f' · {d["tb"]}' if d['tb'] else ''), TEAL, 30, 'thm-sans-700')]
    rows += [('n', x, INK, nz, None) for x in NL]
    if d['c']:
        rows.append(('c', 'الجدّ المذكور: ' + d['c'], SOFT, 32, 'thm-sans-400'))
    lh = {'b': 58, 'n': nz * 1.32, 'c': 0}
    CL, cf = [], None
    if d['c']:
        cf, cz, CL = fit_text('الجدّ المذكور: ' + d['c'], 'thm-sans-400', (32, 29, 26), TEXTW, 2)
        lh['c'] = 26 + 46 * len(CL)
    tot = sum(lh[r[0]] for r in rows) + 34 + 56
    y = (H - 70 - tot) / 2 + 8
    for kind, tx, col, z, fn in rows:
        if kind == 'b':
            f, _, L = fit_text(tx, fn, (30, 27, 24), TEXTW, 1)
            g.text((RIGHT * K, (y + 22) * K), L[0], font=f, fill=col, anchor='rm', **AR)
        elif kind == 'n':
            g.text((RIGHT * K, (y + lh['n'] / 2) * K), tx, font=nf, fill=col, anchor='rm', **AR)
        else:
            for i, x in enumerate(CL):
                g.text((RIGHT * K, (y + 26 + 23 + i * 46) * K), x, font=cf, fill=col, anchor='rm', **AR)
        y += lh[kind]
    y += 34
    ef, col = font('thm-sans-700', 27), EVC[d['ev'][0]]
    w = width(d['ev'][1], ef) + 66
    g.rounded_rectangle([(RIGHT - w) * K, y * K, RIGHT * K, (y + 54) * K], 27 * K, fill=(255, 255, 255, 20), outline=(255, 255, 255, 70), width=K)
    dot((RIGHT - 24) * K, (y + 27) * K, 6, col)
    g.text(((RIGHT - 42) * K, (y + 27) * K), d['ev'][1], font=ef, fill=col, anchor='rm', **AR)
    g.text((RIGHT * K, (H - 48) * K), 'أطلس الأنصار', font=font('thm-display-700', 34), fill=GOLD, anchor='rm', **AR)
    out = os.path.join(ROOT, f'assets/og/{key}.jpg')
    im.resize((W, H), Image.LANCZOS).save(out, quality=84, optimize=True, progressive=True)
    return key


def main():
    if not features.check('raqm') or not features.check('fribidi'):
        sys.exit('مكتبة وصل الحروف العربية غير متاحة (raqm/fribidi)، ولن تُرسم صور بحروف مقطّعة')
    only = set(sys.argv[1:])
    D = P.load()
    by_id = {f['id']: f for f in D['fams']}
    mp = next(p for p in D['places'] if p['p'] == 'المدينة المنورة' and p.get('x') is not None)
    med = (mp['x'], mp['y'])
    land = [[tuple(map(float, xy.split())) for xy in re.split('[L]', r.strip('Z ')) if xy.strip()] for r in D['land'].split('M') if r.strip()]
    os.makedirs(os.path.join(ROOT, 'assets/og'), exist_ok=True)
    mf = os.path.join(ROOT, 'tools/og.json')
    old = json.load(open(mf, encoding='utf8')) if os.path.exists(mf) else {}
    new, jobs = {}, []
    for f in D['fams']:
        key = P.key_of(f['id'])
        d = info(f, D, by_id, med)
        h = hashlib.sha256((VER + json.dumps(d, ensure_ascii=False, sort_keys=True)).encode()).hexdigest()[:12]
        new[key] = h
        if (only and key in only) or (not only and (old.get(key) != h or not os.path.exists(os.path.join(ROOT, f'assets/og/{key}.jpg')))):
            jobs.append((key, d, land))
    for b, v in P.BELLY.items():
        key = 'batn-' + v['slug']
        d = info_belly(b, D, med)
        h = hashlib.sha256((VER + json.dumps(d, ensure_ascii=False, sort_keys=True)).encode()).hexdigest()[:12]
        new[key] = h
        if (only and key in only) or (not only and (old.get(key) != h or not os.path.exists(os.path.join(ROOT, f'assets/og/{key}.jpg')))):
            jobs.append((key, d, land))
    with ProcessPoolExecutor() as ex:
        n = len(list(ex.map(draw, jobs, chunksize=4)))
    if not only:
        for x in os.listdir(os.path.join(ROOT, 'assets/og')):
            if x.endswith('.jpg') and x[:-4] not in new:
                os.remove(os.path.join(ROOT, 'assets/og', x))
        with open(mf, 'w', encoding='utf8') as fh:
            json.dump(new, fh, ensure_ascii=False, indent=0, sort_keys=True)
            fh.write('\n')
    print(f'صور المعاينة: رُسم {n} من {len(new)}')


if __name__ == '__main__':
    main()
