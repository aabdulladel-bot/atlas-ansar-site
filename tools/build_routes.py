#!/usr/bin/env python3
"""طريق كل أسرة من المدينة إلى مواضعها اليوم، ومعه ما عُرف تاريخه وما لم يُعرف.

يحسب الحقل rt لكل أسرة في بيانات tools/atlas.json، وتقرؤه الخرائط كلها: البطاقة والخريطة الكبيرة و«ارسم رحلة أسرة»
وصفحة الأسرة وصورة الرابط. فلا تُحسب القاعدة في أكثر من موضع.

  rt.w   المواضع بترتيبها، وأولها المدينة: [الاسم، التاريخ، س، ص، هل تاريخ الانتقال إليه مدوّن]
  rt.a   مواضع اليوم، تتفرع من آخر الطريق: الحقول نفسها
  rt.nt  التنويه تحت الخريطة، ولا يُكتب حين يكون كل الطريق مؤرخًا
  rt.up  الأسرة الأم التي نُقل عنها طريق الأجداد
  rt.ch  فصل القصة الذي يقع فيه أول انتقال مؤرخ
  rt.lb  الأسماء على خريطة البطاقة: [رقم الموضع في w ثم a، س، ص، هل يُكتب تاريخه]

ويحسب tl لمن لم يُذكر لها موضع اليوم ولها فروع: مواضع فروعها، [المواضع، البيان].

القاعدة: تاريخ وجود الأسرة في بلد ليس تاريخ خروجها من المدينة. فالانتقال من المدينة لا يُعدّ مؤرخًا
إلا إن نصّ المصدر على أنهم خرجوا منها، وما عداه يظهر منقّطًا.

يُشغَّل بعد كل تعديل على البيانات، قبل بقية الأدوات:  python3 tools/build_routes.py
"""
import re

import atlas_data
import build_pages as P

MED = 'المدينة المنورة'

# مواضع يذكرها الطريق وليست في مواضع الأسر. الإسقاط: س = 170 + 8.5×الطول، ص = 480 − 10×العرض
GEO = {
    'غرناطة': (-3.60, 37.18), 'فاس': (-5.00, 34.03),
    'القاهرة': (31.25, 30.06), 'الصعيد': (31.7, 26.6), 'دنقلا': (30.48, 19.17),
    'نابند (بر فارس)': (52.58, 27.38), 'برديس': (31.96, 26.27),
}

# طرق نصّ عليها المصدر بترتيب لا تكفي قائمة المواضع لبيانه: (الموضع، التاريخ، هل الانتقال إليه مؤرخ)
WAY = {
    # «تاريخ قبائل الأنصار» ص329–330 عن «إرشاد الساري» (1955م): درس بمصر، ونزل أبوه دنقلا. والصعيد من رواية الأسرة
    'al_isa': [('القاهرة', 'ق10هـ', 1), ('الصعيد', 'ق10هـ', 1), ('دنقلا', 'ق10هـ', 1), ('كترانج', 'ق10هـ', 1)],
    # «الأوفى المختار» ص120 و125–129
    'inafa': [('غرناطة', '', 0), ('فاس', 'ق5هـ', 1), ('عين صالح', 'ق8هـ', 1), ('تمبكتو', 'نهاية ق10هـ', 1)],
    # «تاريخ قبائل الأنصار» سطر 2985–2988 و3113
    'ubaid_root': [('القصب', 'ق11هـ', 1), ('جلاجل', 'ق11–12هـ', 1)],
    'ubaid': [('القصب', 'ق11هـ', 1), ('الزبير', 'ق11–12هـ', 1), ('جلاجل', '', 0)],
    # سطر 5000 و5033–5034: خرجوا إلى اليمن مع سعيد بن سعد بن عبادة
    'khulli': [('مأرب', 'ق1هـ', 1), ('بيت أبي الخل (وادي رمع، تهامة)', 'ق7–8هـ', 1)],
    'khulli_mecca': [('مأرب', 'ق1هـ', 1), ('تعز (الجوة)', 'ق7هـ', 1), ('مكة المكرمة', 'ق7هـ', 1)],
    # ص106 من المطبوع: نزح جدهم إلى ينبع البحر سنة 1305هـ، وكانت لهم بساتين في ينبع النخل
    'khatib_yanbu': [('ينبع البحر', '1305هـ', 1)],
    # يتمم طريق آل حميد. «الضوء اللامع» ج4 ص304–305: ولد بحضرموت نحو 794هـ، وانقطع بمكة من سنة 852هـ حتى مات سنة 869هـ
    'mutawakkil': [('تريم (حضرموت)', 'ق8–9هـ', 1), ('مكة المكرمة', '852هـ', 1)],
    # سطر 6893–6896: من مصر بالإسكندرية ثم فلسطين
    'amin_salt': [('الإسكندرية', 'ق8هـ', 0), ('فلسطين', 'قبل ق14هـ', 1)],
    # سطر 8523: المدني أصلًا، البرديسي بلدًا
    'qadi_jirja': [('برديس', 'ق10هـ', 1)],
    # سطر 7942–7944: خرج القاضي إسكندر من جرجا إلى البدرشين
    'anani': [('جرجا', '', 0)],
}
# مصدر الطريق حين يكون غير «تاريخ قبائل الأنصار» المذكور في سجلات الأسرة
SRC = {
    'al_isa': 'الطريق من «إرشاد الساري» (1955م) ورواية الأسرة. ولعيسى في دنقلا ذرية باقية.',
    'inafa': 'والطريق من غرناطة إلى تمبكتو كما في «الأوفى المختار» (ص120 و126).',
    'mutawakkil': 'وإقامة جدهم عبد الكبير بمكة سنة 852هـ من «الضوء اللامع» للسخاوي (ج4 ص304–305).',
}
# فروع أسماؤها داخلة في الأسرة الأم، فطريق أجدادها طريقها: كل فروع هذه الأسر
INHERIT = {'ubaid_root', 'ubaid', 'khulli', 'khulli_mecca', 'qudairat', 'khatib_yanbu', 'namaza', 'humaydi',
           'mutawakkil', 'harun', 'rafi', 'suhayl', 'qadi_jirja', 'banu_muhammad_hassan',
           'bashibish', 'abdulqadir_b', 'ibrahim_b', 'najajira_qena'}
# لا ترث، لأن طريقها معلوم بنفسه
OWN = {'bashamat', 'ubaid', 'khulli_mecca'}
# محطات في المصدر أنها أملاك متزامنة لا طريق متتابع: تتفرع كما تتفرع مواضع اليوم
ASIDE = {('muhmal', p) for p in ('جدة', 'حداء', 'مكة المكرمة', 'وادي فاطمة')} | {('qadi_jirja', 'إسطنبول'), ('khatib_yanbu', 'ينبع النخل')}
# قرية دف زيني: تاريخها في السجل مبني على تاريخ الجد القديم، فلا يُكتب
NODATE = {('mutawakkil', 'دف زيني (وادي فاطمة)')}


def bare(p):
    """الاسم المختصر على الخريطة."""
    n = re.split(r'\s*[(·،؛:/]', p)[0].strip() or p
    return {'مكة المكرمة': 'مكة', 'المدينة المنورة': 'المدينة'}.get(n, n)


def when(era):
    """تاريخ مدوّن، أو فارغ إن كان الوجود معاصرًا فقط."""
    e = re.sub(r'\s*–\s*معاصر$', '', era or '').strip()
    return '' if e in ('معاصر', 'غير مؤرخ', '') else e


def label(p):
    """الاسم على الخريطة: أول الأسماء إن جُمعت في سجل واحد."""
    n = bare(p)
    return n.split(' و')[0] if len(n) > 18 else n


def same(a, b, d=1):
    return ((a[2] - b[2]) ** 2 + (a[3] - b[3]) ** 2) ** .5 <= d


class Routes:
    def __init__(self, D):
        self.D, self.by = D, {f['id']: f for f in D['fams']}
        self.med = next((p['x'], p['y']) for p in D['places'] if p['p'] == MED and p.get('x') is not None)
        self.era = {}
        for p in D['pts'] + D['urec']:
            if p.get('fid'):
                self.era.setdefault((p['fid'], p['p']), p.get('era'))
        self.memo = {}

    def at(self, name):
        if name in GEO:
            lon, lat = GEO[name]
            return round(170 + 8.5 * lon, 1), round(480 - 10 * lat, 1)
        return P.origin_pt({'o': {'p': name}}, self.D)

    def way(self, fid):
        """(المواضع بعد المدينة، الأسرة الأم إن نُقل الطريق عنها)."""
        if fid in self.memo:
            return self.memo[fid]
        f = self.by[fid]
        out, up = [], None

        def add(name, date, ok, xy=None):
            xy = xy or self.at(name)
            if not xy:
                return
            q = [name, date, xy[0], xy[1], int(bool(ok))]
            if out and same(out[-1], q):
                if not out[-1][1] and date:
                    out[-1][1] = date
                return
            if not out and same([0, 0, *self.med], q):
                return
            out.append(q)

        par = f.get('par')
        if par in INHERIT and fid not in OWN and par in self.by:
            pw, pu = self.way(par)
            # الأم التي نُقل طريقها كله عن أمّها: يُنسب الطريق إلى صاحبته الأولى
            out, up = [list(q) for q in pw], pu if pu and pw == self.way(pu)[0] else par
        if fid == 'mutawakkil':
            out[-1][1] = ''   # «حتى ق11هـ» تاريخ من بقي في الريدة، لا تاريخ من خرج منها
        if fid == 'bashamat':
            out, up = [list(q) for q in self.way('khulli_mecca')[0]], 'khulli_mecca'
        if fid in WAY:
            for w in WAY[fid]:
                add(*w)
        else:
            o = (f.get('o') or {}).get('p')
            st = [s for s in f['s'] if s['k'] != 'معاصر' and (fid, s['p']) not in ASIDE]
            # خروجهم من المدينة منصوص إن كانت هي أصلهم في المصدر
            left = bool(o and o.startswith('المدينة'))
            if o and not left and not any(s['p'] == o for s in st) and not any(bare(q[0]) == bare(o) for q in out):
                add(o, '', 0)
            for s in st:
                if s['p'].startswith('المدينة'):
                    left = True
                    continue
                d = when(self.era.get((fid, s['p'])))
                add(s['p'], d, d and (left or out), (s['x'], s['y']) if s.get('x') is not None else None)
        self.memo[fid] = (out, up)
        return out, up

    def left_med(self, f):
        """تاريخ الخروج من المدينة كما في السجل، إن ذُكر."""
        d = next((when(self.era.get((f['id'], s['p']))) for s in f['s'] if s['k'] != 'معاصر' and s['p'].startswith('المدينة')), '')
        if not d and self.way(f['id'])[1]:
            return self.left_med(self.by[self.way(f['id'])[1]])
        return d

    def build(self, f):
        w, up = self.way(f['id'])
        start = [MED, self.left_med(f), self.med[0], self.med[1], 1]
        w = [start] + [list(q) for q in w]
        o = (f.get('o') or {}).get('p') or ''
        named = len(w) > 1 or o.startswith('المدينة')
        a = []
        for s in f['s']:
            if s.get('x') is None or (s['k'] != 'معاصر' and (f['id'], s['p']) not in ASIDE):
                continue
            d = '' if (f['id'], s['p']) in NODATE else when(self.era.get((f['id'], s['p'])))
            q = [s['p'], d, s['x'], s['y'], int(bool(d and named))]
            if s['k'] == 'معاصر' and any(x[0] == s['p'] for x in w[1:-1]):
                continue   # محطة في الطريق بقيت فيها ذرية: مرسومة في موضعها، فلا خط يعود إليها
            if s['k'] != 'معاصر':
                q.append(1)   # محطة تاريخية، لا موضع اليوم
            if not any(same(x, q) for x in a):
                a.append(q)
        if not a and len(w) == 1:
            return None
        rt = {'w': w}
        if a:
            rt['a'] = a
        if up:
            rt['up'] = up
        nt = self.note(f, w, a, up)
        if nt:
            rt['nt'] = nt
        ch = chapter(w, a)
        if ch:
            rt['ch'] = ch
        rt['lb'] = labels(w, a)
        return rt

    def note(self, f, w, a, up):
        """تنويه واحد قصير: ما لم يُعرف تاريخه، ثم أقدم تاريخ مدوّن، ثم ما يلزم بيانه."""
        T, o = [], (f.get('o') or {}).get('p') or ''
        far = [q for q in a if not same(q, w[-1])]
        un = [q for q in far if not q[4]]
        # المواضع التي لم يُعرف تاريخ الانتقال إليها، بترتيبها
        miss = [to(q[0]) for q in w[1:] if not q[4]]
        if un:
            miss.append(to(un[0][0]) if len(un) == 1 and len(un[0][0]) < 25 else 'مواضعها اليوم' if len(un) == len(far) else 'بقية مواضعها اليوم')
        if miss:
            tail = ' ثم إلى '.join(miss)
            if len(w) > 1 and not w[1][4] or len(w) == 1 and not o.startswith('المدينة'):
                T.append(f'المدينة منطلق الأنصار، ولم نقف على تاريخ الانتقال منها إلى {tail}.')
            elif len(w) == 1:
                T.append(f'أصلها من المدينة، ولم نقف على تاريخ الانتقال منها إلى {tail}.')
            else:
                T.append('لم نقف على تاريخ الانتقال إلى ' + ' وإلى '.join(miss) + '.')
        if len(w) > 1 and not w[1][4] and w[1][1]:
            T.append(f'وتاريخ وجودها المدوّن في {to(w[1][0])}: {short(w[1][1])}.')
        elif len(w) == 1 and any(q[1] for q in un):
            T.append('والتاريخ المكتوب على الخريطة تاريخ وجودها في الموضع.')
        if o and not up and not o.startswith('المدينة') and not self.at(o) and not any(bare(q[0]) in o for q in w[1:]):
            T.append(f'وأصلها المذكور «{o.replace(" / ", " أو ")}» لم يُرسم موضعه بعد.')
        if up:
            T.append(f'وطريق الأجداد منقول من أسرتها الأم: {re.sub(r" *[(].*", "", self.by[up]["n"])}.')
        if f['id'] in SRC:
            T.append(SRC[f['id']])
        s = ' '.join(T)
        return s[1:] if s.startswith(('وطريق', 'وأصلها', 'والتاريخ')) else s


def short(d):
    return re.sub(r'\s*\(.*?\)', '', d)


def to(p):
    """اسم الموضع بعد «إلى» و«في»."""
    n = bare(p)
    n = {'هو': 'هُو'}.get(n, n)
    return 'أبي ' + n[4:] if n.startswith('أبو ') else n


def chapter(w, a):
    """فصل القصة الذي يقع فيه أول انتقال مؤرخ: 3 الخروج من المدينة، 5 رحلة الانتشار، 6 اليوم."""
    for q in w[1:] + a:
        if not q[4]:
            continue
        m = re.search(r'ق(\d+)', q[1])
        y = re.search(r'(\d{3,4})(هـ|م)', q[1])
        c = int(m.group(1)) if m else (14 if y.group(2) == 'م' else int(y.group(1)) // 100 + 1) if y else 0
        if c:
            return 3 if c == 1 else 5 if c <= 13 else 6
    return None


def labels(w, a):
    """أسماء المحطات وتواريخها على خريطة البطاقة: لا يعلو اسم اسمًا ولا نقطة، وما لا مكان له يُترك."""
    pts = [(q[2], q[3]) for q in w + a]
    vb = P.fit(pts, 26, 110, P.RT_AR)
    k = vb[2] / 360
    used = [(x - 5 * k, y - 5 * k, x + 5 * k, y + 5 * k) for x, y in pts]
    # الخريطة تُعرض بارتفاع أكبر من عرضها أحيانًا، والحد هنا إطارها
    x0, y0, x1, y1 = vb[0] + 5 * k, vb[1] + 4 * k, vb[0] + vb[2] - 5 * k, vb[1] + vb[3] - 4 * k
    out, seen = [], []
    n = len(w)
    # الأولوية: المدينة، ثم المحطات من آخرها، ثم مواضع اليوم المؤرخة، ثم بقيتها إن كانت قليلة
    order = [0, *range(n - 1, 0, -1), *(n + i for i, q in enumerate(a) if q[1]), *(n + i for i, q in enumerate(a) if not q[1] and len(a) <= 3)]
    for i in order:
        q = (w + a)[i]
        name = label(q[0])
        if any(same(q, s, 2.5) and (s[5] == name or not q[1]) for s in seen):
            continue
        for date in ([q[1], ''] if q[1] else ['']):
            tw = (len(name) * 6.7 + (len(short(date)) * 5.9 + 6 if date else 0) + 4) * k
            hit = None
            for dx, dy, an in ((0, -10, 'middle'), (0, 20, 'middle'), (9, 4.2, 'left'), (-9, 4.2, 'right'),
                               (7, -8, 'left'), (-7, -8, 'right'), (7, 18, 'left'), (-7, 18, 'right')):
                X, Y = q[2] + dx * k, q[3] + dy * k
                l = X - tw / 2 if an == 'middle' else X if an == 'left' else X - tw
                b = (l, Y - 11.5 * k, l + tw, Y + 3.5 * k)
                if b[0] < x0 or b[2] > x1 or b[1] < y0 or b[3] > y1:
                    continue
                if any(b[0] < u[2] and b[2] > u[0] and b[1] < u[3] and b[3] > u[1] for u in used):
                    continue
                hit = (round(l + tw / 2, 1), round(Y, 1), b)
                break
            if hit:
                used.append(hit[2])
                out.append([i, hit[0], hit[1], int(bool(date))])
                seen.append(q[:5] + [name])
                break
    return out


def more(n):
    return {1: 'موضع آخر', 2: 'موضعان آخران'}.get(n) or (f'{n} مواضع أخرى' if n <= 10 else f'{n} موضعًا آخر')


def branch_places(f, fams):
    """مواضع الفروع اليوم، لأسرة جامعة لم يُذكر لها موضع بنفسها."""
    if P.now_places(f):
        return None
    out, todo, seen = [], [f['id']], set()
    while todo:
        i = todo.pop(0)
        if i in seen:
            continue
        seen.add(i)
        for k in fams:
            if k.get('par') == i:
                out += [bare(p) for p in P.now_places(k)]
                todo.append(k['id'])
    L = P.uniq(out)
    if not L:
        return None
    return ['، '.join(L) if len(L) <= 3 else '، '.join(L[:2]) + '، و' + more(len(L) - 2), 'مواضع فروعها اليوم']


def main():
    raw = P.load()
    R, n = Routes(P.load()), 0
    for f in raw['fams']:
        rt = R.build(R.by[f['id']])
        if f.get('rt') != rt:
            n += 1
            f.pop('rt', None)
            if rt:
                f['rt'] = rt
        tl = branch_places(f, raw['fams'])
        if tl and f.get('tl') != tl:
            n += 1
            f['tl'] = tl
    if n:
        atlas_data.save(raw)
    L = [f['rt'] for f in raw['fams'] if f.get('rt')]
    g = [all(q[4] for q in r['w'][1:] + r.get('a', [])) for r in L]
    print(f'الطرق: {len(L)} أسرة، تغيّر منها {n} · كلها مؤرخ {sum(g)}')


if __name__ == '__main__':
    main()
