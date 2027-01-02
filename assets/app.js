(function atlas() {
  /* البيانات في ملف مستقل قبل هذا الملف. إن تعثّر وصولها أُعيد طلبها (انظر index.html)، ويبدأ الأطلس حين تصل */
  if (!window.ATLAS_DATA) { addEventListener('atlas:data', atlas, { once: true }); return; }
/* قناع الأرض: يُرسم الشكل مرة واحدة، ثم يُختبر كل نقطة بقراءة ألفا، بدل اختبار المسار لكل نقطة */
function landMask(path, m, wPx, hPx) {
  const c = document.createElement('canvas'); c.width = wPx; c.height = hPx;
  const o = c.getContext('2d', { willReadFrequently: true });
  o.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
  o.fill(path);
  return { w: wPx, h: hPx, a: o.getImageData(0, 0, wPx, hPx).data };
}
function landHas(mask, x, y, dpr) {
  const px = Math.round(x * dpr), py = Math.round(y * dpr);
  if (px < 0 || py < 0 || px >= mask.w || py >= mask.h) return false;
  return mask.a[(py * mask.w + px) * 4 + 3] > 127;
}
  const D = window.ATLAS_DATA; // من tools/atlas.json، والأرقام فيها بشكل واحد (tools/atlas_data.py)
  /* بيانات مؤجَّلة (tools/split_data.py): نصوص الأحاديث وحدود الدول في ملف يُحمَّل بعد أن يجهز الأطلس؛
     وحتى يصل يظهر مكان النص سطر انتظار، وتُرسم الخريطة بلا حدود ثم تُضاف */
  const TX = { ok: !D.later, fail: false };
  const htext = h => h.text != null ? h.text : TX.fail ? 'تعذّر تحميل نص الحديث، أعد تحميل الصفحة.' : 'يُحمَّل نص الحديث…';
  const txNote = () => TX.ok ? '' : TX.fail ? ' · تعذّر تحميل النصوص' : ' · النصوص تُحمَّل، وتكتمل النتائج بعد لحظة';
  const HASH0 = location.hash;
  { const gf = document.getElementById('gf'); if (gf) gf.media = 'all'; }
  /* أسماء المراحل بكلام بسيط، في الأزرار والمفتاح والبطاقات */
  { const PL = { L1: 'الأصل في اليمن', L2: 'منازلهم في يثرب', L3: 'زمن النبي ﷺ', L5: 'الخروج إلى البلدان', L4: 'محطات الأسر', L6: 'اليوم' }; D.layers.forEach(l => { if (PL[l.key]) l.short = PL[l.key]; }); }
  /* طبقة «الخروج إلى البلدان» كانت بلا مواضع، وسجلاتها موزّعة بين «محطات الأسر» و«الأصل في اليمن».
     من خرج من الأنصار بعد الإسلام إلى بلد غير المدينة وما حولها يُعرض في طبقته */
  { const OUT = new Set(['U0015', 'U0017', 'U0019', 'U0021', 'U0023', 'U0025', 'U0028']);
    D.pts.forEach(p => {
      if (OUT.has(p.id)) { p.l = 'L5'; p.c = null; }
      else if (p.l === 'L4' && p.k === 'tree' && /^هجرات/.test(p.b || '') && p.id !== 'U0095' && !/المدينة|قباء|مكة|لم (تُ|يُ)سم/.test(p.pp || '')) p.l = 'L5';
    }); }
  const $ = s => document.querySelector(s);
  /* فاصلة الآلاف بلا محرك اللغات: أول نداء له يكلّف الجوال الضعيف عُشر ثانية */
  const NUM = n => Number.isInteger(+n) ? String(+n).replace(/\B(?=(\d{3})+$)/g, ',') : Number(n).toLocaleString('en-US');
  /* ما ليس على الشاشة عند الفتح يُبنى بعدها على دفعات قصيرة بترتيبه، فلا تتجمّد الصفحة.
     وأول لمسة أو انتقال يُكمل ما بقي فورًا، والرابط المباشر يبني كل شيء من البداية */
  const LZ = [];
  const lzOne = () => { try { LZ.shift()(); } catch (e) { setTimeout(() => { throw e; }); } }; // خطأ في دفعة لا يوقف ما بعدها
  const lzAll = () => { while (LZ.length) lzOne(); };
  const lzStep = () => { const t0 = performance.now(); while (LZ.length && performance.now() - t0 < 8) lzOne(); if (LZ.length) setTimeout(lzStep, 0); };
  const lz = (...fns) => { if (HASH0.length > 1) fns.forEach(f => f()); else LZ.push(...fns); };
  ['pointerdown', 'keydown', 'click', 'input', 'submit', 'focusin'].forEach(k => document.addEventListener(k, lzAll, true));
  addEventListener('hashchange', lzAll, true);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* العدد مع معدوده كما تنطقه العربية: موضع واحد، موضعان، 3 مواضع، 11 موضعًا. وgen للمثنى المجرور */
  const CNTW = {
    'أسرة': ['أسرة واحدة', 'أسرتان', 'أسرتين', 'أسر', 'أسرة'], 'موضع': ['موضع واحد', 'موضعان', 'موضعين', 'مواضع', 'موضعًا'], 'حديث': ['حديث واحد', 'حديثان', 'حديثين', 'أحاديث', 'حديثًا'],
    'كتاب': ['كتاب واحد', 'كتابان', 'كتابين', 'كتب', 'كتابًا'], 'نقطة': ['نقطة واحدة', 'نقطتان', 'نقطتين', 'نقاط', 'نقطة'], 'نص': ['نص واحد', 'نصّان', 'نصّين', 'نصوص', 'نصًّا'],
    'سجل': ['سجل واحد', 'سجلّان', 'سجلّين', 'سجلات', 'سجلًّا'], 'شخص': ['شخص واحد', 'شخصان', 'شخصين', 'أشخاص', 'شخصًا'], 'بطن': ['بطن واحد', 'بطنان', 'بطنين', 'بطون', 'بطنًا'], 'فرع': ['فرع واحد', 'فرعان', 'فرعين', 'فروع', 'فرعًا']
  };
  const CNT = (n, w, gen) => { const F = CNTW[w], m = n % 100; return n === 0 ? 'لا ' + F[3] : n === 1 ? F[0] : n === 2 ? F[gen ? 2 : 1] : `${NUM(n)} ${m >= 3 && m <= 10 ? F[3] : m >= 11 ? F[4] : w}`; };
  const PPL = n => (n === 1 ? 'واحد' : n === 2 ? 'اثنان' : NUM(n)) + ' من الصحابة والأعلام';
  /* لمن بحث عن أسرته ولم يجدها: رسالة جاهزة إلى بريد الأطلس */
  const ADD_TO = 'info@alansar-atlas.com';
  const addFamHTML = q => {
    const n = String(q || '').trim().slice(0, 60);
    const m = ['السلام عليكم،', `أرغب في إضافة أسرة${n ? ` «${n}»` : ''} إلى أطلس الأنصار.`, 'اسم الأسرة كاملًا: ', 'القبيلة والبطن: ', 'الجدّ من الأنصار: ', 'موطنها اليوم: ', 'دليل النسب (وثيقة أو كتاب أو رواية): '].join('\r\n');
    return `<div class="addf"><b>أسرتك من الأنصار وليست هنا؟</b><a href="mailto:${ADD_TO}?subject=${encodeURIComponent('إضافة أسرة' + (n ? ' ' + n : '') + ' إلى الأطلس')}&amp;body=${encodeURIComponent(m)}">أضف أسرتك</a><small>تُفتح رسالة جاهزة تكملها بما لديك. وإن لم يُفتح البريد فراسلنا على <bdi dir="ltr">${ADD_TO}</bdi>. نراجع كل ما يصل قبل إضافته.</small></div>`;
  };
  const byId = Object.fromEntries(D.fams.map(f => [f.id, f]));
  const key = (p, c) => p + '|' + c;
  const placeBy = Object.fromEntries(D.places.map(p => [key(p.p, p.c), p]));
  const tribeKey = t => !t ? 'other' : (t.indexOf('الأوس') === 0 && t.indexOf('الخزرج') < 0 ? 'aws' : (t.indexOf('الخزرج') >= 0 && t.indexOf('الأوس') < 0 ? 'khazraj' : 'other'));
  const uniq = a => { const s = new Set(); return a.filter(x => { const k = x.b + x.c; if (s.has(k)) return false; s.add(k); return true; }); };

  const S = D.stats;
  $('#stats').innerHTML = [[S.fams, 'أسرة'], [S.places, 'مدينة وموضعًا'], [S.countries, 'دولة'], [S.studies, 'كتابًا ودراسة']].map(([n, l]) => `<span><b>${n}</b>${l}</span>`).join('');

  { const br = document.querySelector('.bar .brand');
    if (br) br.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); VW.go('story'); scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); }); }
  const st = { country: null, place: null, list: [], idx: 0, focus: false };
  /* الأسرة المختارة: لا تُعدّ أسرة مختارة إلا إذا اختارها الزائر بنفسه، فلا تُعرض أسرة بعينها افتراضيًا */
  const curFam = () => (st.focus && !mapQuiet()) ? st.list[st.idx] : null;

  /* الأبواب الثلاثة: القصة، والأسر، وللباحثين. يظهر باب واحد، وفي باب الباحثين غرفة واحدة.
     كل انتقال داخل الأطلس يمرّ على VW.show ليفتح باب الهدف قبل التمرير إليه */
  const VW = {
    set(vw, room, quiet) {
      lzAll();
      const b = document.body, r = room || '';
      if (b.dataset.vw === vw && b.dataset.room === r) return;
      b.dataset.vw = vw; b.dataset.room = r;
      if (!quiet && r) { try { history.pushState({ vw, room: r }, '', location.href); } catch (e) { /* بيئة مقيّدة */ } }
      dispatchEvent(new Event('resize')); dispatchEvent(new CustomEvent('atlas:view'));
    },
    show(el) { const s = el && el.closest('.wrap > [data-vw]'); if (s) VW.set(s.dataset.vw, s.dataset.room); return el; },
    top() {
      const s = [...document.querySelectorAll('.wrap > [data-vw]')].find(x => x.offsetHeight); if (!s) return;
      const n = $('.secnav'), off = $('.bar').offsetHeight + (n ? n.offsetHeight : 0) + 14;
      // offsetTop لا يتأثر بحركة ظهور القسم
      let y = 0; for (let e = s; e; e = e.offsetParent) y += e.offsetTop;
      scrollTo({ top: Math.max(0, y - off), behavior: 'auto' });
    },
    go(vw, room) { VW.set(vw, room); VW.top(); }
  };
  addEventListener('popstate', () => { const st = history.state, b = document.body; if (st && st.vw) { VW.set(st.vw, st.room, true); VW.top(); } else if (b.dataset.room) { VW.set(b.dataset.vw, '', true); VW.top(); } });

  /* countries and the ranked city strip */
  const cc = {}; D.places.forEach(p => cc[p.c] = (cc[p.c] || 0) + 1);
  /* الدول بالتسلسل التاريخي لوجود السجلات فيها، وتبدأ بالسعودية. ما لا تاريخ له يأتي بعد ذلك بحسب عدد سجلاته */
  const CR8 = {}, pcMap8 = Object.fromEntries(D.places.map(pl => [pl.p, pl.c]));
  const eraRank8 = e => { if (!e) return null; const m = e.match(/ق(\d+)/); if (/^قبل/.test(e)) return m ? +m[1] - 0.5 : 0; if (m) return +m[1]; return /معاصر/.test(e) ? 99 : null; };
  D.pts.forEach(p => { if (p.l !== 'L6' && p.l !== 'L4') return; const c = pcMap8[p.pp], r = eraRank8(p.era); if (c && r != null) CR8[c] = Math.min(CR8[c] ?? 999, r); });
  const countries = Object.keys(cc).sort((a, b) => {
    const ka = a === 'السعودية' ? -1 : (CR8[a] ?? 200), kb = b === 'السعودية' ? -1 : (CR8[b] ?? 200);
    return ka - kb || cc[b] - cc[a];
  });
  /* الأسر بالتسلسل التاريخي: الأقدم حضورًا في السجل أولًا، ثم بالاسم. ما لا تاريخ له يأتي في آخر القائمة */
  const FE8 = {};
  D.pts.forEach(p => { if ((p.l === 'L6' || p.l === 'L4') && p.fid) { const r = eraRank8(p.era); if (r != null) FE8[p.fid] = Math.min(FE8[p.fid] ?? 999, r); } });
  function famSort8(list) {
    return [...list].sort((a, b) => (FE8[a.id] ?? 999) - (FE8[b.id] ?? 999) || String(a.n).localeCompare(String(b.n), 'ar'));
  }
  function drawCountries() {
    $('#countries').innerHTML = countries.map(c => `<button class="tab" type="button" data-c="${esc(c)}" aria-pressed="${c === st.country}">${esc(c)}<small>${cc[c]}</small></button>`).join('');
  }
  const CS8 = { open: new Set(), last: null };
  function drawStrip() {
    const some = CS8.all ? countries : countries.filter((c, i) => i < 5 || CS8.open.has(c));
    $('#strip').innerHTML = some.map(c => {
      const list = D.places.filter(p => p.c === c);
      const on = CS8.open.has(c);
      return `<div class="cg${on ? ' on' : ''}"><button type="button" class="gg-h" data-cg="${esc(c)}" aria-expanded="${on}"><span class="gg-t"><b>${esc(c)}</b> <small>${CNT(list.length, 'موضع')}</small></span><span class="gg-a">${on ? 'إخفاء' : 'عرض'}</span></button>${on ? `<div class="cg-b">${list.map(p => `<button class="city" type="button" data-k="${esc(key(p.p, p.c))}" data-tr="${p.tr}" aria-pressed="${key(p.p, p.c) === st.place}">
      <span class="rank">${esc(p.ta)}</span><span class="cn">${esc(p.p)}</span><span class="cf"><b>${p.f.length}</b>${p.f.length === 1 ? 'أسرة' : 'أسر'}${p.cur ? ' · حاضرة اليوم' : ''}</span></button>`).join('')}</div>` : ''}</div>`;
    }).join('') + `<button type="button" class="strip-all" data-all>${CS8.all ? 'أول خمس دول فقط' : `كل الدول (${countries.length})`}</button>`;
  }
  function selectCountry(c) {
    st.country = c; drawCountries();
    const first = D.places.find(p => p.c === c); if (first) selectPlace(key(first.p, first.c)); else drawStrip();
  }
  $('#countries').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) selectCountry(b.dataset.c); });
  $('#strip').addEventListener('click', e => {
    if (e.target.closest('[data-all]')) { CS8.all = !CS8.all; drawStrip(); return; }
    const cg = e.target.closest('[data-cg]');
    if (cg) { const c = cg.dataset.cg; if (CS8.open.has(c)) { CS8.open.delete(c); drawStrip(); } else selectCountry(c); return; }
    const b = e.target.closest('[data-k]'); if (b) { const pl = placeBy[b.dataset.k]; if (pl) CS8.open.add(pl.c); selectPlace(b.dataset.k); }
  });
  /* توزيع الأسماء على اللوحات: الأهم أولًا، وكل اسم في أول موضع لا يمسّ اسمًا قبله، وإلا طُوي وبقي في التلميح */
  function placeLabels8(ctx, items, W, H) {
    const put = [];
    items.forEach(it => {
      const w = ctx.measureText(it.t).width + 8; it.at = null;
      for (const [x, y] of it.opts) {
        const x0 = Math.max(2, Math.min(W - w - 2, x - w / 2)), y0 = y - 13;
        if (y0 < 2 || y0 + 18 > H - 2) continue;
        if (put.some(q => x0 < q[0] + q[2] && q[0] < x0 + w && y0 < q[1] + 18 && q[1] < y0 + 18)) continue;
        put.push([x0, y0, w]); it.at = [x0 + w / 2, y]; break;
      }
    });
  }
  const onFonts8 = f => { if (document.fonts && document.fonts.ready) document.fonts.ready.then(f); };
  /* الدول والمدن: كل دولة كوكبة من مدنها، تُضيء بترتيب السجل التاريخي، ونجمة كل مدينة بقدر أسرها */
  function countryLitInit() {
    const cv = $('#csCv'); if (!cv || !cv.getContext || typeof Path2D === 'undefined') return;
    const host = cv.parentElement, tip = $('#csTip'), ctx = cv.getContext('2d');
    const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const PL = D.places.filter(q => q.x != null && q.y != null && q.x < 700);
    const LAND = new Path2D(D.land);
    const xs = PL.map(q => q.x), ys = PL.map(q => q.y);
    const BX0 = Math.min(...xs) - 24, BY0 = Math.min(...ys) - 24;
    const BW = Math.max(...xs) + 24 - BX0, BH = Math.max(...ys) + 24 - BY0;
    const groups = countries.map((c, i) => ({ c, i, list: PL.filter(q => q.c === c), tot: D.places.filter(q => q.c === c).length })).filter(g => g.list.length)
      .map(g => ({ ...g, n: g.list.reduce((s, q) => s + (q.f ? q.f.length : 0), 0), at: 0.6 + g.i * 0.2 }));
    const T0 = performance.now();
    let W = 1, H = 1, dpr = 1, S = 1, OX = 0, OY = 0, dots = [], END = 8, hot = null, vis = true, raf = 0;
    const toC = q => [OX + (q.x - BX0) * S, OY + (q.y - BY0) * S];
    const tNow = now => (now - T0) / 1000;
    const ease = u => 1 - Math.pow(1 - u, 3);
    const wide = () => W >= 720;
    const CS_FONT = '600 13px ThmDisplay, Reem Kufi, Amiri, sans-serif';
    onFonts8(() => labels());

    function layout() {
      const r = host.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      S = Math.min((W * 0.94) / BW, (H * 0.8) / BH);
      OX = (W - BW * S) / 2; OY = (H - BH * S) / 2;
      const mask = landMask(LAND, [S, 0, 0, S, OX - BX0 * S, OY - BY0 * S], Math.ceil(W), Math.ceil(H));
      dots = [];
      const g = wide() ? 4 : 3;
      for (let y = 0; y < H; y += g) for (let x = 0; x < W; x += g) {
        const jx = x + (Math.random() - 0.5) * 1.2, jy = y + (Math.random() - 0.5) * 1.2;
        if (landHas(mask, jx, jy, 1)) dots.push({ x: jx, y: jy, a: 0.3 + Math.random() * 0.7 });
      }
      groups.forEach(gr => {
        gr.pts = gr.list.map(q => ({ q, xy: toC(q), r: 1.8 + Math.sqrt(q.f ? q.f.length : 1) * 1.5 }));
        // شجرة أقصر الوصلات بين مدن الدولة الواحدة
        gr.edges = [];
        const inside = [gr.pts[0]], rest = gr.pts.slice(1);
        while (rest.length) {
          let bi = -1, bd = Infinity, bj = -1;
          rest.forEach((c, j) => inside.forEach(a => { const d = Math.hypot(a.xy[0] - c.xy[0], a.xy[1] - c.xy[1]); if (d < bd) { bd = d; bi = j; bj = a; } }));
          const [c] = rest.splice(bi, 1); gr.edges.push([bj.xy, c.xy]); inside.push(c);
        }
        gr.cx = gr.pts.reduce((s, p) => s + p.xy[0], 0) / gr.pts.length;
        gr.cy = gr.pts.reduce((s, p) => s + p.xy[1], 0) / gr.pts.length;
      });
      END = Math.max(8, ...groups.map(g => g.at + 1.6));
      labels();
    }
    function labels() {
      ctx.font = CS_FONT;
      groups.forEach(g => { g.lab = null; });
      const L = groups.filter(g => wide() || g.n >= 20).sort((a, b) => b.n - a.n).map(g => {
        const s = ctx.measureText(g.c).width / 2 + 16, xs = g.pts.map(p => p.xy[0]), ys = g.pts.map(p => p.xy[1]);
        const r = Math.max(...xs), l = Math.min(...xs), top = Math.min(...ys), bot = Math.max(...ys);
        return { g, t: g.c, opts: [[g.cx, g.cy - 16], [g.cx, top - 14], [g.cx, bot + 24], [r + s, g.cy + 4], [l - s, g.cy + 4], [r + s, top], [l - s, top], [r + s, bot + 10], [l - s, bot + 10]] };
      });
      placeLabels8(ctx, L, W, H);
      L.forEach(it => { it.g.lab = it.at; });
    }

    function draw(now) {
      const t = RM ? END : tNow(now);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#9fd8c6';
      const dawn = Math.min(1, t / 1.6);
      for (const d of dots) { ctx.globalAlpha = (0.1 + 0.12 * d.a) * dawn; ctx.fillRect(d.x, d.y, 1.5, 1.5); }
      ctx.font = CS_FONT;
      for (const gr of groups) {
        const l = Math.max(0, Math.min(1, (t - gr.at) / 0.9));
        if (l <= 0) continue;
        const isHot = hot === gr.c;
        // حلقة الإشعال
        const u = (t - gr.at) / 1.4;
        if (u > 0 && u < 1) { ctx.globalAlpha = (1 - u) * 0.5; ctx.strokeStyle = '#5fd3b8'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(gr.cx, gr.cy, 6 + 56 * ease(u), 0, 6.2832); ctx.stroke(); }
        ctx.strokeStyle = '#5fd3b8'; ctx.lineWidth = isHot ? 1.8 : 1; ctx.globalAlpha = (isHot ? 0.9 : 0.32) * l;
        ctx.beginPath(); for (const [a, b] of gr.edges) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } ctx.stroke();
        for (const p of gr.pts) {
          const gg = ctx.createRadialGradient(p.xy[0], p.xy[1], 0, p.xy[0], p.xy[1], p.r * 3.4);
          gg.addColorStop(0, 'rgba(228,187,98,.55)'); gg.addColorStop(1, 'rgba(228,187,98,0)');
          ctx.globalAlpha = l; ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.xy[0], p.xy[1], p.r * 3.4, 0, 6.2832); ctx.fill();
          ctx.fillStyle = '#fff1cf'; ctx.beginPath(); ctx.arc(p.xy[0], p.xy[1], p.r, 0, 6.2832); ctx.fill();
        }
      }
      // الأسماء بعد كل النجوم، فلا يغطيها ضوء دولة مجاورة
      for (const gr of groups) {
        const l = Math.max(0, Math.min(1, (t - gr.at) / 0.9)), at = gr.lab;
        if (l <= 0 || !at) continue;
        ctx.globalAlpha = l; ctx.textAlign = 'center';
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(6,16,13,.82)'; ctx.lineJoin = 'round';
        ctx.strokeText(gr.c, at[0], at[1]); ctx.strokeText(gr.c, at[0], at[1]); ctx.fillStyle = '#eef6f2'; ctx.fillText(gr.c, at[0], at[1]);
      }
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      raf = 0;
      // لا رسم خلف نافذة الخريطة المفتوحة: تبقى قدرة الجهاز لحركة الخريطة
      if (!vis || !document.getElementById('sheet').hidden) return;
      draw(now);
      if (!RM && tNow(now) < END + 0.5) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && vis && !RM) raf = requestAnimationFrame(frame); }
    addEventListener('atlas:mapclose', kick);
    function redraw() { draw(performance.now()); }
    function refresh() { layout(); draw(performance.now()); kick(); }

    host.addEventListener('pointermove', e => {
      const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = 18;
      for (const gr of groups) {
        for (const p of gr.pts) {
          const d = Math.hypot(p.xy[0] - x, p.xy[1] - y);
          if (d < bd) { bd = d; best = gr; }
        }
      }
      const prev = hot;
      hot = best ? best.c : null;
      if (!best) { tip.hidden = true; host.style.cursor = ''; }
      else {
        host.style.cursor = 'pointer';
        tip.hidden = false;
        tip.textContent = best.c + ' · ' + CNT(best.tot, 'موضع') + ' · ' + CNT(best.n, 'أسرة') + (best.tot > best.list.length ? ' · ' + (best.tot - best.list.length) + ' بلا موقع على الخريطة' : '');
        tip.style.left = best.cx + 'px'; tip.style.top = (best.cy - 26) + 'px';
      }
      if (prev !== hot) redraw();
    });
    host.addEventListener('pointerleave', () => { tip.hidden = true; if (hot) { hot = null; redraw(); } });
    host.addEventListener('click', () => {
      if (!hot) return;
      selectCountry(hot);
      VW.show($('#strip')).scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) kick(); }).observe(host);
    if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(host);
    else window.addEventListener('resize', refresh);
    refresh();

    /* طبقة القبائل والبطون: مسارات من الأصل المنصوص إلى المواضع المنصوصة، بلون القبيلة، وتُصفّى بالبطن */
    const GL = { mode: 'countries', tribe: 'all', belly: '' };
    const bezT = (p0, p1) => { const dx = p1[0] - p0[0], dy = p1[1] - p0[1], d = Math.hypot(dx, dy); const mx = (p0[0] + p1[0]) / 2 - dy * 0.22, my = (p0[1] + p1[1]) / 2 + dx * 0.22 - d * 0.12; return u => { const v = 1 - u; return [v * v * p0[0] + 2 * v * u * mx + u * u * p1[0], v * v * p0[1] + 2 * v * u * my + u * u * p1[1]]; }; };
    const TLC = { kh: '#5fd3b8', aw: '#e4bb62', unk: '#9db2a9' };
    const TLN = { kh: 'الخزرج', aw: 'الأوس', unk: 'بلا قبيلة مذكورة' };
    const tlCv = document.createElement('canvas');
    tlCv.className = 'cs-cv tl-cv'; tlCv.setAttribute('aria-hidden', 'true'); tlCv.hidden = true;
    host.appendChild(tlCv);
    const tlCtx = tlCv.getContext('2d');
    const glBar = document.createElement('div');
    glBar.className = 'geo-layers'; glBar.setAttribute('role', 'group'); glBar.setAttribute('aria-label', 'طبقة الجغرافيا');
    glBar.innerHTML = '<div class="gl-modes">'
      + '<button type="button" data-gl="countries" aria-pressed="true">الدول والمدن</button>'
      + '<button type="button" data-gl="tribes" aria-pressed="false">القبائل والبطون</button></div>'
      + '<div class="gl-sub" hidden>'
      + '<label>القبيلة <select id="glTribe"><option value="all">الأوس والخزرج</option><option value="الخزرج">الخزرج</option><option value="الأوس">الأوس</option></select></label>'
      + '<label>البطن <select id="glBelly"></select></label>'
      + '<button type="button" id="glText" disabled>نصوص البطن</button>'
      + '<button type="button" id="glTree">إلى الشجرة</button>'
      + '<p class="gl-note">المسار يُرسم بين أصل منصوص وموضع منصوص. وما لا مسار له يظهر موضعًا فقط.</p></div>';
    host.parentElement.insertBefore(glBar, host);
    const glSub = glBar.querySelector('.gl-sub');
    const fillBelly = () => {
      const sel = $('#glBelly');
      const list = D.bellies.bellies.filter(b => GL.tribe === 'all' ? (b.tribe === 'الخزرج' || b.tribe === 'الأوس') : b.tribe === GL.tribe);
      sel.innerHTML = '<option value="">كل البطون</option>' + list.map(b => `<option value="${esc(b.name)}">${esc(b.name)} (${b.people})</option>`).join('');
      sel.value = list.some(b => b.name === GL.belly) ? GL.belly : '';
      GL.belly = sel.value;
      $('#glText').disabled = !GL.belly;
    };
    const famScope = () => D.fams.filter(f => (GL.tribe === 'all' ? (f.t === 'الخزرج' || f.t === 'الأوس') : f.t === GL.tribe) && (!GL.belly || f.b === GL.belly));
    let TL = { stats: [], paths: [], origin: null };
    function buildTribes() {
      const stats = new Map(), paths = new Map();
      famScope().forEach(f => {
        const tr = f.t === 'الخزرج' ? 'kh' : f.t === 'الأوس' ? 'aw' : 'unk';
        const op = f.o && PL.find(q => q.p === f.o.p);
        (f.s || []).filter(x => x.k === 'معاصر').forEach(x => {
          const q = PL.find(y => y.p === x.b && y.c === x.c);
          if (!q) return;
          const k = q.p + '|' + q.c;
          const st = stats.get(k) || { q, n: { kh: 0, aw: 0, unk: 0 } };
          st.n[tr]++; stats.set(k, st);
          if (op && op !== q) {
            const pk = op.p + '>' + q.p + '|' + tr;
            const pe = paths.get(pk) || { a: op, b: q, tr, count: 0 };
            pe.count++; paths.set(pk, pe);
          }
        });
      });
      TL = { stats: [...stats.values()], paths: [...paths.values()], origin: PL.find(q => q.p === 'المدينة المنورة') || null };
    }
    function drawTribes() {
      if (GL.mode !== 'tribes') return;
      const r = host.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height);
      tlCv.width = Math.round(w * dpr); tlCv.height = Math.round(h * dpr);
      tlCv.style.width = w + 'px'; tlCv.style.height = h + 'px';
      tlCtx.setTransform(dpr, 0, 0, dpr, 0, 0); tlCtx.clearRect(0, 0, w, h);
      buildTribes();
      TL.paths.forEach(pe => {
        const pa = toC(pe.a), pb = toC(pe.b), f = bezT(pa, pb);
        tlCtx.beginPath();
        for (let i = 0; i <= 40; i++) { const [x, y] = f(i / 40); if (i === 0) tlCtx.moveTo(x, y); else tlCtx.lineTo(x, y); }
        tlCtx.globalAlpha = 0.55; tlCtx.strokeStyle = TLC[pe.tr]; tlCtx.lineWidth = Math.min(4, 0.9 + 0.5 * pe.count);
        tlCtx.stroke();
        tlCtx.globalAlpha = 0.9; tlCtx.fillStyle = TLC[pe.tr]; tlCtx.beginPath(); tlCtx.arc(pb[0], pb[1], 2.2, 0, 6.2832); tlCtx.fill();
      });
      if (TL.origin) {
        const [ox, oy] = toC(TL.origin);
        tlCtx.globalAlpha = 1; tlCtx.fillStyle = '#fff6df'; tlCtx.beginPath(); tlCtx.arc(ox, oy, 4, 0, 6.2832); tlCtx.fill();
      }
      TL.stats.forEach(st => {
        const [x, y] = toC(st.q), total = st.n.kh + st.n.aw + st.n.unk;
        const col = st.n.kh && st.n.aw ? '#d9d2a6' : st.n.kh ? TLC.kh : st.n.aw ? TLC.aw : TLC.unk;
        tlCtx.globalAlpha = 1; tlCtx.fillStyle = col;
        tlCtx.beginPath(); tlCtx.arc(x, y, 2.6 + Math.sqrt(total) * 1.3, 0, 6.2832); tlCtx.fill();
        st.x = x; st.y = y;
      });
      tlCtx.globalAlpha = 1;
    }
    function setMode(mode) {
      GL.mode = mode;
      glBar.querySelectorAll('[data-gl]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.gl === mode)));
      host.classList.toggle('tribes', mode === 'tribes');
      tlCv.hidden = mode !== 'tribes';
      glSub.hidden = mode !== 'tribes';
      tip.hidden = true;
      if (mode === 'tribes') { fillBelly(); drawTribes(); }
    }
    glBar.addEventListener('click', e => { const b = e.target.closest('[data-gl]'); if (b) setMode(b.dataset.gl); });
    $('#glTribe').addEventListener('change', e => { GL.tribe = e.target.value; GL.belly = ''; fillBelly(); drawTribes(); });
    $('#glBelly').addEventListener('change', e => { GL.belly = e.target.value; $('#glText').disabled = !GL.belly; drawTribes(); });
    $('#glText').addEventListener('click', () => { if (!GL.belly) return; openEntry('texts'); $('#wbel').value = GL.belly; bellyShow(); });
    $('#glTree').addEventListener('click', () => { const t = $('#h-tree'); if (t) VW.show(t).closest('section').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    host.addEventListener('pointermove', e => {
      if (GL.mode !== 'tribes') return;
      const rr = host.getBoundingClientRect(), x = e.clientX - rr.left, y = e.clientY - rr.top;
      let best = null, bd = 14;
      TL.stats.forEach(st => { if (st.x == null) return; const d = Math.hypot(st.x - x, st.y - y); if (d < bd) { bd = d; best = st; } });
      if (!best) { tip.hidden = true; return; }
      const n = best.n;
      tip.hidden = false;
      tip.textContent = best.q.p + ' · ' + (n.kh + n.aw + n.unk) + ' أسرة' + (n.kh ? ' · الخزرج ' + n.kh : '') + (n.aw ? ' · الأوس ' + n.aw : '') + (n.unk ? ' · غير مذكورة ' + n.unk : '');
      tip.style.left = best.x + 'px'; tip.style.top = (best.y - 14) + 'px';
    });
    new ResizeObserver(() => { if (GL.mode === 'tribes') drawTribes(); }).observe(host);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => document.body.classList.toggle('geo-in', es[0].isIntersecting), { rootMargin: '-25% 0px -25% 0px' }).observe(host);
  }
  lz(countryLitInit);
  function selectPlace(k, famId) {
    const p = placeBy[k]; if (!p) return;
    LS.picked = true;
    if (st.country !== p.c) { st.country = p.c; drawCountries(); }
    if (CS8.ready) CS8.open.add(p.c);
    st.place = k; drawStrip();
    const el = $('#strip').querySelector(`[data-k="${CSS.escape(k)}"]`);
    if (el) el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    setList(p.f.map(id => byId[id]), `<b>${esc(p.p)}</b>${p.c && p.c !== p.p ? ' · ' + esc(p.c) : ''}${p.ta ? ' · ' + esc(p.ta) : ''}`, famId);
  }

  /* family deck */
  const pattern = '<svg viewBox="0 0 340 66" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width="1.2">' +
    Array.from({ length: 9 }, (_, i) => `<path d="M${-20 + i * 44} 66 L${22 + i * 44} 0 L${64 + i * 44} 66"/>`).join('') + '</g></svg>';
  function actsHTML(fid) {
    const A = (D.acts || {})[fid] || [], M = (D.moves || {})[fid] || [], T = (D.mtypes || {})[fid] || [];
    if (!A.length && !M.length && !T.length) return '';
    return (A.length ? `<div class="pd-sec"><h4>الأعمال والمناصب (${A.length})</h4>${A.map(a => `<div class="actrow"><b>${esc(a.c)}</b> ${esc(a.t)} <small>${a.p ? esc(a.p) + ' · ' : ''}«تاريخ قبائل الأنصار»، ص ${esc(a.l)}</small></div>`).join('')}</div>` : '')
      + ((M.length || T.length) ? `<div class="pd-sec"><h4>الحركة من المدينة</h4>${M.map(m => `<div class="actrow">من ${esc(m.f)} إلى ${esc(m.t)} <small>${esc(m.d)} · ${esc(m.c)} · ${m.l ? `«تاريخ قبائل الأنصار»، ص ${esc(m.l)}` : 'رواية الأسرة'}</small></div>`).join('')}${T.map(x => `<div class="actrow"><b>حكم المحرّر وفق المعيار 21: ${esc(x.n)}</b> <small>${esc(x.m)} · ${esc(x.d)} · ${esc(x.e)}</small></div>`).join('')}</div>` : '');
  }
  function setList(list, label, famId) {
    LS.picked = true;
    st.list = famSort8(list.filter(Boolean));
    st.idx = Math.max(0, famId ? st.list.findIndex(f => f.id === famId) : 0);
    st.focus = !!famId;
    $('#crumb').innerHTML = `${label} · ${CNT(st.list.length, 'أسرة')}`;
    layout();
    pickedSync8();
  }
  /* الفقاعة المتحركة: الخيار المختار يُبرز بفقاعة تنزلق تحت الكلمة */
  function bubbleSync() {
    const L = [...document.querySelectorAll('.mseg')].map(g => {
      let bub = g.querySelector(':scope > .bub');
      if (!bub) { bub = document.createElement('i'); bub.className = 'bub'; bub.setAttribute('aria-hidden', 'true'); g.prepend(bub); }
      return [bub, g.querySelector(':scope > button.on')];
    }).map(([bub, on]) => [bub, on && on.offsetWidth ? [on.offsetWidth, on.offsetHeight, on.offsetLeft, on.offsetTop] : null]);
    L.forEach(([bub, z]) => {
      if (!z) { bub.style.opacity = '0'; return; }
      bub.style.opacity = '1';
      bub.style.width = z[0] + 'px'; bub.style.height = z[1] + 'px';
      bub.style.transform = `translate(${z[2]}px, ${z[3]}px)`;
    });
  }
  document.addEventListener('click', () => requestAnimationFrame(bubbleSync), true);
  addEventListener('resize', bubbleSync);
  /* أسر الموضع المختار: قائمة تحت الخريطة، والأسرة المضغوطة يُرسم مسارها وتُفتح بطاقتها */
  let FL8 = '';
  function famList8() {
    const box = $('#famlist'), sig = st.list.map(f => f.id).join() + '|' + (st.focus ? st.idx : '');
    if (sig === FL8) return;
    const same = FL8.split('|')[0] === sig.split('|')[0]; FL8 = sig;
    box.innerHTML = st.list.length ? st.list.map((f, i) => {
      const on = st.focus && i === st.idx, now = nowPlaces(f), line = [f.t, f.b].filter(Boolean).join(' › ');
      return `<div class="mf${on ? ' on' : ''}" data-t="${tribeKey(f.t)}"><button type="button" class="mf-b" data-i="${i}" aria-pressed="${on}"><b>${esc(f.n)}</b><small>${line ? esc(line) + ' · ' : ''}${esc(EVF(f).l)}</small></button>`
        + (on ? `<div class="mf-x"><p>${f.o && f.o.p.indexOf('المدينة') !== 0 ? `منطلق الأنصار المدينة، وأصلها المذكور: ${esc(f.o.p)}` : 'منطلقها المدينة'}${now.length ? ` · وهي اليوم في: ${esc(placesTxt(now))}` : ''}</p><button type="button" class="mf-go" data-mf="${esc(f.id)}">افتح بطاقة الأسرة</button></div>` : '') + '</div>';
    }).join('') : '<p class="muted">لا توجد أسر هنا</p>';
    if (!same) $('#mlower').scrollTop = 0;
    const el = box.querySelector('.mf.on'); if (el) el.scrollIntoView({ block: 'nearest' });
  }
  /* بعد أي اختيار: تظهر البطاقات وتتحدث الخريطة المفتوحة فورًا */
  function pickedSync8() {
    const d = document.querySelector('.fam-dock'); if (d) d.hidden = mapQuiet();
    if (!$('#sheet').hidden) drawMaps();
  }
  function layout() { markHot8(); drawMaps(); saveHash(); }
  $('#famlist').addEventListener('click', e => {
    const g = e.target.closest('[data-mf]'); if (g) { closeMap(); fshOpen(g.dataset.mf); return; }
    const b = e.target.closest('.mf-b'); if (!b) return;
    const i = +b.dataset.i; hideTip8(); st.focus = !(st.focus && st.idx === i); st.idx = i; layout();
    const n = $('#famlist').querySelector(`[data-i="${i}"]`); if (n) n.focus({ preventScroll: true });
  });

  function swipe(el, cb) {
    let x0 = null;
    el.addEventListener('pointerdown', e => { if (e.target.closest('button.nav')) return; x0 = e.clientX; });
    el.addEventListener('pointerup', e => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 40) cb(d); });
    el.addEventListener('pointercancel', () => x0 = null);
  }
  /* maps: a docked mini-map and a full sheet; both follow the active family */
  /* طريق الأسرة محسوب في بياناتها (rt، يكتبه tools/build_routes.py): من المدينة إلى محطاتها، ثم مواضعها اليوم تتفرع من آخره.
     كل موضع: [الاسم، التاريخ، س، ص، هل تاريخ الانتقال إليه مدوّن، هل هو محطة قديمة لا موضع اليوم] */
  const rtW = f => (f && f.rt && f.rt.w) || [], rtA = f => (f && f.rt && f.rt.a) || [];
  const rtXY = q => [q[2], q[3]], rtFar = (a, b) => Math.hypot(a[2] - b[2], a[3] - b[3]) > 1;
  /* خطوط الطريق بترتيب رسمها: [من، إلى، هل هو مؤرخ، هل يصل إلى موضع اليوم] */
  function rtLegs(f) {
    const w = rtW(f), from = w[w.length - 1];
    return [...rtA(f).filter(q => rtFar(from, q)).map(q => [rtXY(from), rtXY(q), q[4], 1]), ...w.slice(1).map((q, i) => [rtXY(w[i]), rtXY(q), q[4], 0])];
  }
  const rtName = q => { const n = q[0].split(/\s*[(·،؛:/]/)[0].trim() || q[0], m = { 'المدينة المنورة': 'المدينة', 'مكة المكرمة': 'مكة' }[n] || n; return m.length > 18 ? m.split(' و')[0] : m; };
  const rtDate = q => q[1].replace(/\s*\(.*?\)/g, '');
  const routePts = f => [...rtW(f), ...rtA(f)].map(rtXY);
  /* خطوط الأسرة ونقاطها على الخريطة الكبيرة: المتصل انتقال مؤرخ، والمنقّط انتقال لم يُدوَّن تاريخه */
  function routeMarks(f, k) {
    const w = rtW(f), a = rtA(f), sw = `stroke-width:${1.5 * k}px`;
    let out = rtLegs(f).map(([p, q, ok, arm]) => `<path class="rt${ok ? '' : ' un'}" d="${curve([p, q])}" style="stroke-width:${(arm ? 1.8 : 2.6) * k}px${ok ? '' : `;stroke-dasharray:${.1 * k} ${5 * k}`}"/>`).join('');
    w.forEach((q, i) => { out += `<circle class="rtdot" cx="${q[2]}" cy="${q[3]}" r="${(i ? 3.6 : 4.6) * k}" style="${sw}"/>`; });
    a.forEach(q => { out += `<circle class="${q[5] ? 'rtdot' : 'rtnow'}" cx="${q[2]}" cy="${q[3]}" r="${(a.length > 1 ? 4.4 : 5.5) * k}" style="${sw}"/>`; });
    if (routePts(f).length > 1) out += `<text class="plab" x="${w[0][2]}" y="${w[0][3] - 9 * k}" text-anchor="middle" font-size="${11 * k}" style="stroke-width:${3 * k}px;fill:var(--gold)">المنطلق</text>`;
    return out;
  }
  function fit(pts, pad, minW, ratio) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    pts.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    if (!isFinite(x0)) { x0 = 0; y0 = 0; x1 = 1232; y1 = 600; }
    let w = Math.max(x1 - x0, minW), h = Math.max(y1 - y0, minW / ratio);
    if (w / h < ratio) w = h * ratio; else h = w / ratio;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return [cx - w / 2 - pad, cy - h / 2 - pad, w + pad * 2, h + pad * 2];
  }
  function curve(pts) {
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], mx = (ax + bx) / 2, my = (ay + by) / 2 - Math.hypot(bx - ax, by - ay) * .18;
      d += ` Q${mx.toFixed(1)} ${my.toFixed(1)} ${bx} ${by}`;
    }
    return d;
  }
  /* اليابسة والحدود تُرسم مرة واحدة بخط ثابت السماكة، ويُعاد رسم الطبقة العليا وحدها */
  function mapLayer(svg, html) {
    let ov = svg.querySelector(':scope > g.mov');
    if (!ov || !svg.querySelector(':scope > g.mbase')) {
      svg.innerHTML = `<g class="mbase"><path class="land" d="${D.land}" vector-effect="non-scaling-stroke" style="stroke-width:.8px"/><path class="border" d="${D.border || ''}" vector-effect="non-scaling-stroke" style="stroke-width:.6px"/></g><g class="mov"></g>`;
      ov = svg.querySelector(':scope > g.mov');
    }
    ov.innerHTML = html;
  }
  function paint(svg, big) {
    const f = curFam();
    /* قبل أن يختار الزائر موضعًا تظهر المدن كلها، ولا يُرسم مسار أي أسرة */
    const quiet = mapQuiet(), wide = LS.all || quiet;
    const pts = routePts(f);
    const here = (wide ? D.places : D.places.filter(p => p.c === st.country)).filter(p => p.x != null);
    /* القياس بالتخطيط لا بالمربع المرسوم، لأن نافذة الخريطة تتحرك بتحويل أثناء فتحها */
    const box = svg.getBoundingClientRect(), bw = svg.clientWidth || box.width || (svg.parentElement && svg.parentElement.clientWidth) || 300, bh = svg.clientHeight || box.height || 160;
    const focus = (pts.length && !LS.all) ? pts : (wide ? here.filter(p => p.x < 700 && p.f.length) : here).map(p => [p.x, p.y]);
    let vb = big ? fitTop8(focus, bw, bh) : fit(focus, 18, 90, bw / bh);
    if (big && MV.on && LS.mode !== 'layers') { const hh = MV.w * bh / bw; vb = [MV.cx - MV.w / 2, MV.cy - hh / 2, MV.w, hh]; }
    if (big) MV.lastVB = vb;
    svg.setAttribute('viewBox', vb.map(v => v.toFixed(1)).join(' '));
    const k = vb[2] / bw;
    let html = '';
    const rOf = p => (wide && big ? 2.6 + Math.sqrt(p.f.length) * 1.1 : big ? 3.4 + Math.sqrt(p.f.length) * 1.6 : 3) * k;
    html += here.map(p => `<circle class="pin${!quiet && key(p.p, p.c) === st.place ? ' here' : ''}${big ? ' hit' : ''}" data-k="${esc(key(p.p, p.c))}" cx="${p.x}" cy="${p.y}" r="${rOf(p)}"><title>${esc(p.p)} · ${CNT(p.f.length, 'أسرة')}</title></circle>`).join('');
    if (f && !quiet) html += routeMarks(f, k);
    if (big) {
      const vis = here.filter(p => p.x > vb[0] && p.x < vb[0] + vb[2] && p.y > vb[1] && p.y < vb[1] + vb[3]), placed = [], seen = new Set();
      const solid = vis.map(p => { const r = rOf(p) * .8; return [p.x - r, p.y - r, p.x + r, p.y + r]; });
      /* ومواضع الأسرة المختارة لا يغطيها اسم */
      if (!quiet) pts.forEach(([x, y]) => solid.push([x - 5 * k, y - 5 * k, x + 5 * k, y + 5 * k]));
      const names = vis.map(p => ({ x: p.x, y: p.y, r: rOf(p), t: p.p.split(/\s*[(·،؛:]/)[0].trim() || p.p, n: p.f.length }));
      /* محطات الطريق التي ليست من مدن الأطلس اليوم */
      if (!quiet) rtW(f).slice(1).forEach(q => { if (!vis.some(p => Math.hypot(p.x - q[2], p.y - q[3]) < 1)) names.push({ x: q[2], y: q[3], r: 3.6 * k, t: rtName(q), n: 1 }); });
      const nm = clusterNames8(names, k, placed, seen, solid, vb, wide ? (vis.length > 90 ? 14 : 30) : 24);
      html += geoLabels6(k, placed, solid, seen, vb, quiet ? [] : pts) + nm;
    }
    mapLayer(svg, html);
  }
  function drawMaps() {
    if (typeof drawTopCities8 === 'function') drawTopCities8();
    /* حجم اللوحة أولًا، ثم تُقاس الخريطة وتُرسم */
    { const pn = $('#sheet .panel'), lone = LS.mode !== 'layers' && mapQuiet(), sv = $('#bigSvg'), was = pn.classList.contains('lone'), h0 = sv.clientHeight;
      pn.classList.toggle('lone', lone);
      const h1 = sv.clientHeight, w = sv.clientWidth;
      /* عند ظهور قائمة الأسر تقصر الخريطة من أسفلها وحده، فتبقى النقاط في مكانها تحت الإصبع */
      if (was && !lone && LS.mode !== 'layers' && MV.on && w && h0 && h1 !== h0) {
        const k = MV.w / w; MV.cy += (h1 - h0) / 2 * k;
        const q = placeBy[st.place], low = q && q.y != null ? (q.y - (MV.cy + h1 / 2 * k)) / k + 34 : 0;
        if (low > 0) MV.cy += low * k;
      } }
    if (LS.mode === 'layers' && !$('#sheet').hidden) updateChipCounts();
    const f = curFam();
    if (!$('#sheet').hidden && LS.mode === 'layers') { paintLayers(); const pre = $('#lpre [aria-pressed="true"]'); $('#sheetTitle').textContent = pre && pre.dataset.pre !== 'all' ? pre.textContent : 'عبر الزمن: من الأصل إلى اليوم'; }
    if (!$('#mini').hidden) paint($('#miniSvg'), false);
    $('#miniCap').textContent = f ? f.n : 'خريطة الأطلس';
    const dock = document.querySelector('.fam-dock'); if (dock) dock.hidden = mapQuiet();
    if (!$('#sheet').hidden && LS.mode !== 'layers' && !mapQuiet()) famList8();
    { $('#mapleg').innerHTML = f ? '<span><i style="background:var(--accent)"></i>موطن الأسرة اليوم</span>' + (rtW(f).length ? '<span><i style="background:var(--gold)"></i>المدينة ومحطاتها</span>' : '') + (rtLegs(f).some(l => l[2]) ? '<span><i class="ln"></i>انتقال مدوّن تاريخه</span>' : '') + (rtLegs(f).some(l => !l[2]) ? '<span><i class="ln un"></i>انتقال لم يُدوَّن تاريخه</span>' : '') : '<span><i style="background:var(--accent)"></i>مدينة أو قرية فيها أسر، وكلما كبرت النقطة زادت الأسر</span>'; }
    if (!$('#sheet').hidden && LS.mode !== 'layers') { paint($('#bigSvg'), true); $('#sheetTitle').textContent = LS.all ? 'كل الأطلس: نقاط وجود الأسر' : mapQuiet() ? 'المدينة المختارة: اضغط أي مدينة لعرض أسرها' : f ? (rtLegs(f).length ? `${f.n}: من المدينة إلى اليوم` : `${f.n}: موطنها اليوم`) : `${(placeBy[st.place] || {}).p || 'هذا الموضع'}: ${CNT(st.list.length, 'أسرة')} · اضغط أسرة لترى مسارها`; }
  }
  /* عرض يدوي للمدن والكل: سحب للتحريك، وعجلة للتكبير، ونقرتان مزدوجتان للعودة */
  const MV = { on: false, cx: 0, cy: 0, w: 0, lastVB: null, drag: null };
  let lastFocus = null;
  /* الخريطة تفتح على «كل الأطلس» (نقاط وجود الأسر كلها)، إلا إذا طُلب وضع آخر، مثل أسرة محددة من البحث أو الشجرة */
  function openMap(m) {
    lastFocus = document.activeElement;
    const wasHidden = $('#sheet').hidden;
    $('#sheet').hidden = false; $('#mini').hidden = true;
    if (wasHidden) winPlay('#sheet');
    setMapMode(typeof m === 'string' ? m : 'city'); $('#closeMap').focus();
    requestAnimationFrame(() => { drawMaps(); bubbleSync(); });
  }
  function closeMap() { hideTip8(); $('#sheet').hidden = true; $('#mini').hidden = false; drawMaps(); dispatchEvent(new Event('atlas:mapclose')); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  $('#openMap').addEventListener('click', () => openMap('all'));
  $('#mini').addEventListener('click', () => openMap('all'));
  $('#closeMap').addEventListener('click', closeMap);
  $('#scrim').addEventListener('click', closeMap);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeMap(); });
  /* مواضع متراكبة: النقرة الأولى تختار الأعلى، والتالية تنتقل إلى ما تحته */
  let TAP8 = null;
  $('#bigSvg').addEventListener('pointerdown', e => { TAP8 = { x: e.clientX, y: e.clientY }; }, true);
  $('#bigSvg').addEventListener('click', e => {
    const c0 = e.target.closest('[data-k]');
    // نقرة بلا إحداثيات (لوحة المفاتيح أو حدث مُرسل): تكفي المدينة التي تحت المؤشر
    if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) { if (c0) selectPlace(c0.getAttribute('data-k')); return; }
    // المتصفح يزيح ضغطة اللمس إلى أقرب عنصر يراه، فيُعتمد موضع الإصبع نفسه
    const T = TAP8 && Math.hypot(TAP8.x - e.clientX, TAP8.y - e.clientY) < 30 ? TAP8 : { x: e.clientX, y: e.clientY }, X = T.x, Y = T.y; TAP8 = null;
    const hits = document.elementsFromPoint(X, Y).filter(el => el.hasAttribute && el.hasAttribute('data-k') && el.closest('#bigSvg'));
    // كل المواضع داخل دائرة اللمس، لا التي تحت المؤشر وحده: المتقاربة تُعدّ معًا
    const near = [...document.querySelectorAll('#bigSvg [data-k]')].filter(el => { const r = el.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - X, r.top + r.height / 2 - Y) <= 18; });
    if (!hits.length && !near.length) { if (c0) selectPlace(c0.getAttribute('data-k')); return; }
    const keys = [...new Set((near.length ? near : hits).map(h => h.getAttribute('data-k')))];
    // الأقرب إلى الإصبع أولًا، لا الأعلى رسمًا
    const far = el => { const r = el.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - X, r.top + r.height / 2 - Y); };
    let k = (near.length ? near : hits).map(el => [far(el), el]).sort((a, b) => a[0] - b[0])[0][1].getAttribute('data-k');
    // الترتيب ثابت بالاسم لا بترتيب الرسم، فلا تتبدّل النقرات بعد كل اختيار
    if (keys.length > 1 && LS.picked && keys.includes(st.place)) { const sorted = [...keys].sort((a, b) => a.localeCompare(b, 'ar')); k = sorted[(sorted.indexOf(st.place) + 1) % sorted.length]; }
    if (MV.lastVB && !MV.on) { const vb = MV.lastVB; MV.cx = vb[0] + vb[2] / 2; MV.cy = vb[1] + vb[3] / 2; MV.w = vb[2]; MV.on = true; }
    selectPlace(k);
    pinTip8(k, keys, X, Y);
  });

  /* search */
  const norm = s => String(s || '').replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x660).replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const groups = D.groups.filter(g => g.t !== 'غير مذكور');
  $('#q').addEventListener('input', () => {
    const q = norm($('#q').value.trim()), box = $('#results');
    if (q.length < 2) { box.hidden = true; return; }
    const fr = D.fams.filter(f => norm(f.n).includes(q)).slice(0, 6).map(f => ({ t: 'f', id: f.id, label: f.n, sub: 'أسرة' }));
    const pr = D.places.filter(p => norm(p.p).includes(q)).slice(0, 5).map(p => ({ t: 'p', id: key(p.p, p.c), label: p.p, sub: p.c }));
    const gr = groups.map((g, i) => ({ g, i })).filter(({ g }) => norm(g.b || g.t).includes(q)).map(({ g, i }) => ({ t: 'g', id: i, label: g.b || g.t, sub: 'بطن' }));
    const er = Object.entries(D.people || {}).filter(([id, p]) => norm(p.name).includes(q)).slice(0, 5).map(([id, p]) => ({ t: 'e', id, label: p.name, sub: 'شخص' }));
    const rr = ALLR.filter(r => norm(r.n).includes(q)).slice(0, 5).map(r => ({ t: 'r', id: r.id, label: r.n, sub: 'سجل' }));
    const all = [...fr, ...er, ...rr, ...pr, ...gr];
    box.innerHTML = all.length ? all.map(r => `<button type="button" data-t="${r.t}" data-id="${esc(r.id)}"><span>${esc(r.label)}</span><small>${esc(r.sub)}</small></button>`).join('') : '<div class="muted" style="padding:8px 10px">لا نتائج. جرّب جزءًا من الاسم.</div>' + addFamHTML($('#q').value);
    box.hidden = false;
  });
  $('#results').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; $('#results').hidden = true; $('#q').value = '';
    if (b.dataset.t === 'p') selectPlace(b.dataset.id);
    if (b.dataset.t === 'e') { openPerson(b.dataset.id); }
    if (b.dataset.t === 'r') { showRecById(b.dataset.id); }
    if (b.dataset.t === 'g') { showGroup(+b.dataset.id); }
    if (b.dataset.t === 'f') {
      const f = byId[b.dataset.id], s = f.s.find(x => x.k === 'معاصر') || f.s[0];
      if (s && placeBy[key(s.b, s.c)]) selectPlace(key(s.b, s.c), f.id); else setList([f], 'نتيجة البحث');
    }
    openMap();
  });
  document.addEventListener('click', e => { if (!e.target.closest('.search')) $('#results').hidden = true; });

  /* clans arc */
  function basisBar(g) {
    const fs = D.fams.filter(f => gkey(f) === gkey({ t: g.t, b: g.b }));
    const c = {}; fs.forEach(f => { c[f.bs] = (c[f.bs] || 0) + 1; });
    return Object.entries(c).map(([k, v]) => `<i style="width:${(v / (fs.length || 1) * 100).toFixed(1)}%;background:${BCOL[k] || '#a8977a'}" title="${esc(k)}: ${v}"></i>`).join('');
  }
  function showGroup(i) {
    const g = groups[i]; st.place = null; drawStrip();
    setList(D.fams.filter(f => (f.t || 'غير مذكور') === g.t && (f.b || '') === g.b), `من <b>${esc(g.b || g.t)}</b>`);
    setGF(gkey({ t: g.t, b: g.b }));
  }


  /* library ring */
  let books = D.studies; let ri = 0; let libQuery = ''; let libCat = '';
  const catLabel = c => (c || 'أخرى').split(':')[0].trim();
  /* التصنيفات القليلة (أقل من ثلاثة كتب) تجتمع تحت «أخرى» حتى لا تزدحم الأزرار */
  const CAT_N = new Map();
  D.studies.forEach(b => { const k = catLabel(b.cat); CAT_N.set(k, (CAT_N.get(k) || 0) + 1); });
  const catKey = b => { const k = catLabel(b.cat); return CAT_N.get(k) >= 3 ? k : 'أخرى'; };
  function applyLib() {
    books = D.studies.filter(b => (!libCat || catKey(b) === libCat) && (!libQuery || norm(b.title + ' ' + (b.author || '')).includes(libQuery)));
    ri = 0; drawRing();
    document.querySelectorAll('#libCats [data-lc]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.lc === libCat)));
  }
  function drawLibCats() {
    const counts = new Map();
    D.studies.forEach(b => { const k = catKey(b); counts.set(k, (counts.get(k) || 0) + 1); });
    const first = new Map(); D.studies.forEach((b, i) => { const k = catKey(b); if (!first.has(k)) first.set(k, i); });
    const keys = [...counts.keys()].sort((a, c) => (a === 'أخرى') - (c === 'أخرى') || first.get(a) - first.get(c));
    $('#libCats').innerHTML = [`<button type="button" class="chipb" data-lc="" aria-pressed="${!libCat}">الكل · ${D.studies.length}</button>`]
      .concat(keys.map(k => `<button type="button" class="chipb" data-lc="${esc(k)}" aria-pressed="${libCat === k}">${esc(k)} · ${counts.get(k)}</button>`)).join('');
  }
  $('#libCats').addEventListener('click', e => { const b = e.target.closest('[data-lc]'); if (!b) return; libCat = b.dataset.lc; applyLib(); });
  drawLibCats();
  /* الحلقة تعرض نافذة من 13 بطاقة حول الكتاب الحالي، لا كل الكتب: كل بطاقة ثلاثية الأبعاد طبقة مستقلة في ذاكرة الرسوم،
     ومع مئات الكتب كان سفاري على الجوال يُغلق الصفحة لنفاد الذاكرة */
  const RING_SLOTS = 13, RING_STEP = 360 / RING_SLOTS, RING_R = Math.round(100 / Math.tan(Math.PI / RING_SLOTS)) + 24;
  const ringBase = `translateZ(${-RING_R}px)`;
  let ringBusy = false;
  const bookCard = b => `<div class="bk"><span class="spine"></span><span class="bc">${esc(b.cat)}</span><span class="bt">${esc(b.title)}</span><span class="ba">${esc(b.author || 'المؤلف غير مثبت')}${b.year ? ' · ' + esc(b.year) : ''}</span></div>`;
  function drawRing() { layoutRing(); }
  function layoutRing() {
    const ring = $('#ring');
    if (!books.length) { ring.innerHTML = ''; $('#bookNote').textContent = 'لا كتب تطابق البحث'; return; }
    const n = books.length, back = Math.min(6, Math.floor((n - 1) / 2)), fwd = Math.min(6, n - 1 - back);
    const ks = []; for (let k = -back; k <= fwd; k++) ks.push(k);
    ring.innerHTML = ks.map(k => bookCard(books[(ri + k + n) % n])).join('');
    [...ring.children].forEach((el, j) => { el.style.transform = `rotateY(${ks[j] * RING_STEP}deg) translateZ(${RING_R}px)`; el.classList.toggle('on', ks[j] === 0); });
    ring.style.transform = ringBase;
    const b = books[ri]; $('#bookNote').textContent = [b.src, b.note].filter(Boolean).join(' · ');
  }
  const rgo = d => {
    if (!books.length || ringBusy) return;
    const ring = $('#ring');
    const settle = () => {
      ri = (ri + d + books.length) % books.length;
      ring.style.transition = 'none';
      layoutRing();
      void ring.offsetWidth;
      ring.style.transition = '';
      ringBusy = false;
    };
    if (reduce || books.length < 2) { settle(); return; }
    ringBusy = true;
    ring.style.transition = 'transform .45s cubic-bezier(.2,.8,.2,1)';
    ring.style.transform = `${ringBase} rotateY(${-d * RING_STEP}deg)`;
    setTimeout(settle, 470);
  };
  $('#rprev').addEventListener('click', () => rgo(-1));
  $('#rnext').addEventListener('click', () => rgo(1));
  swipe($('#ringbox'), d => rgo(d > 0 ? -1 : 1));


  /* الطبقات والزمن: كل نقاط الأطلس على الخريطة، مع الطبقة والعصر والزمن */
  const $$ = s => [...document.querySelectorAll(s)];
  const LS = { mode: 'city', lay: new Set(D.layers.map(l => l.key)), era: 'all', year: 15, undated: true, src: 'all', picked: false };
  const ERAS = [['all', 'كل العصور'], ['e0', 'قبل الإسلام'], ['e1', 'ق1–5هـ'], ['e2', 'ق6–10هـ'], ['e3', 'ق11–13هـ'], ['e4', 'ق14هـ والمعاصر']];
  const eraOf = p => { if (p.l === 'L6') return 'e4'; const c = p.c; if (c == null) return null; return c === 0 ? 'e0' : c <= 5 ? 'e1' : c <= 10 ? 'e2' : c <= 13 ? 'e3' : 'e4'; };
  /* قبل اختيار موضع أو أسرة: خريطة النقاط وحدها، بلا بطاقات أسر ولا مسارات (في الكل والطبقات والزمن) */
  function mapQuiet() { return !LS.picked; }
  const eraOk = p => LS.era === 'all' || eraOf(p) === LS.era;
  LS.yfrom = 0;
  const cLabel = v => v >= 15 ? 'الآن' : v === 0 ? 'قبل الإسلام' : 'ق' + v + 'هـ';
  const yearOk = p => p.c == null ? (LS.undated || LS.year >= 15) : (LS.year >= 15 || p.c <= LS.year) && p.c >= LS.yfrom;
  const GF = { g: null };
  let GFIDS = new Set();
  const ptOkNoLay = p => eraOk(p) && yearOk(p)
    && (LS.src !== 'fam' || p.k === 'fam')
    && (!GF.g || (p.fid && GFIDS.has(p.fid)))
    && inSpread(p)
    && !LS8.br.has(p.l + '|' + p.b);
  const ptOk = p => LS.lay.has(p.l) && ptOkNoLay(p);
  /* عدّاد كل طبقة يتبع المرشّحات الحالية (العصر والزمن والنوع)، بلا تغيير الطبقات المختارة */
  function updateChipCounts() {
    $$('#layerchips .lchip').forEach(b => { const sm = b.querySelector('small'); if (sm) sm.textContent = D.pts.filter(p => p.l === b.dataset.l && ptOkNoLay(p)).length; });
  }
  const LCOL = Object.fromEntries(D.layers.map(l => [l.key, l.color]));
  const LNAME = Object.fromEntries(D.layers.map(l => [l.key, l.short]));
  function drawLayerChips() {
    $('#layerchips').innerHTML = D.layers.map(l => `<button class="lchip" type="button" data-l="${esc(l.key)}" aria-pressed="${LS.lay.has(l.key)}"><i style="background:${esc(l.color)}"></i>${esc(l.short)} <small>${D.pts.filter(p => p.l === l.key).length}</small></button>`).join('');
    document.querySelectorAll('#lpre [data-pre]').forEach(b => { const L = b.dataset.lay.split(' '); b.setAttribute('aria-pressed', String(L.length === LS.lay.size && L.every(k => LS.lay.has(k)) && b.dataset.route === LS3.route && LS.year >= 15 && LS.yfrom === 0 && LS.era === 'all')); });
  }
  function drawEraChips() {
    $('#erachips').innerHTML = ERAS.map(([k, l]) => `<button class="chipb" type="button" data-era="${k}" aria-pressed="${LS.era === k}">${esc(l)}</button>`).join('');
  }
  const nz = v => (v == null || v === 'None' || v === '') ? '' : String(v);
  function setMapMode(m) {
    MV.on = false;
    tlStop();
    LS.all = m === 'all';
    LS.mode = m === 'layers' ? 'layers' : 'city';
    $$('#mapmode button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    $('#lctl').hidden = m !== 'layers';
    document.querySelector('#sheet .panel').dataset.mode = m;
    document.querySelector('.sheet .legend').hidden = m === 'layers';
    drawMaps();
  }
  $('#mapmode').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) setMapMode(b.dataset.m); });
  $('#layerchips').addEventListener('click', e => {
    const b = e.target.closest('[data-l]'); if (!b) return;
    const k = b.dataset.l; LS.lay.has(k) ? LS.lay.delete(k) : LS.lay.add(k);
    drawLayerChips(); drawMaps();
  });
  $('#erachips').addEventListener('click', e => { const b = e.target.closest('[data-era]'); if (!b) return; LS.era = b.dataset.era; drawEraChips(); drawMaps(); });
  $('#srcmode').addEventListener('click', e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    LS.src = b.dataset.s; $$('#srcmode button').forEach(x => x.classList.toggle('on', x === b)); drawMaps();
  });
  $('#year').addEventListener('input', e => { tlStop(); LS.year = +e.target.value; if (LS.yfrom > LS.year) { LS.yfrom = LS.year; $('#yfrom').value = LS.yfrom; } drawMaps(); });
  $('#yfrom').addEventListener('input', e => { tlStop(); LS.yfrom = +e.target.value; if (LS.yfrom > LS.year) { LS.year = LS.yfrom; $('#year').value = LS.year; } drawMaps(); });
  function tlStop() {
    if (LS.tl) clearInterval(LS.tl);
    LS.tl = null;
    const b = $('#yplay');
    if (b) { b.textContent = '▶ تشغيل الزمن'; b.setAttribute('aria-pressed', 'false'); }
  }
  /* تشغيل الزمن من أقدم القرون حتى «كل العصور»، ثم يتوقف */
  $('#yplay').addEventListener('click', () => {
    if (LS.tl) { tlStop(); return; }
    if (LS.year >= 15) LS.year = LS.yfrom;
    $('#yplay').textContent = '■ إيقاف';
    $('#yplay').setAttribute('aria-pressed', 'true');
    const step = () => { LS.year = Math.min(15, LS.year + 1); $('#year').value = LS.year; drawMaps(); if (LS.year >= 15) tlStop(); };
    step();
    if (LS.year < 15) LS.tl = setInterval(step, 900);
  });
  $('#lall').addEventListener('click', () => { LS.lay = new Set(D.layers.map(l => l.key)); drawLayerChips(); drawMaps(); });
  $('#lnone').addEventListener('click', () => { LS.lay = new Set(); drawLayerChips(); drawMaps(); });
  $('#lreset').addEventListener('click', () => {
    tlStop();
    LS.lay = new Set(D.layers.map(l => l.key)); LS.era = 'all'; LS.year = 15; LS.yfrom = 0; LS.undated = true; LS.src = 'all';
    $('#year').value = 15; $('#yfrom').value = 0; $('#undated').checked = true;
    $$('#srcmode button').forEach(x => x.classList.toggle('on', x.dataset.s === 'all'));
    drawLayerChips(); drawEraChips(); drawMaps();
  });
  $('#undated').addEventListener('change', e => { LS.undated = e.target.checked; drawMaps(); });
  $('#bigSvg').addEventListener('click', e => {
    const c = e.target.closest('[data-pi]'); if (!c) return;
    showPoint(+c.dataset.pi);
  });

  /* شجرة الأنساب: الجذور مجمّعة بالطبقة والبطن، وتحت كل جذر فروعه بالترتيب نفسه في الأطلس */
  const BCOL = { 'وثيقة ومصدر مدوّن': '#17605c', 'مصادر قديمة متعددة': '#1f6f4a', 'مصدر مدوّن': '#3f9b62', 'وثيقة أسرية مؤرخة': '#2b8a99', 'جد مسمّى في رواية الأسرة': '#c08a2e', 'فرع من أسرة مقبولة': '#ddb36a', 'نسبة أنصارية عامة': '#a8977a', 'رواية منقولة': '#8a6fb0', 'رواية متوارثة عن تدوين قديم': '#5e7a8a' };
  /* تعريف كل درجة إثبات بجملة واحدة، ويظهر التعريف في بطاقة الأسر */
  const DEG_DEF8 = {
    'وثيقة ومصدر مدوّن': 'لنسب الأسرة وثيقة قديمة، ويشهد له مصدر مدوّن مستقل عنها.',
    'مصادر قديمة متعددة': 'الانتساب مذكور في أكثر من مصدر قديم.',
    'مصدر مدوّن': 'الانتساب مذكور في مصدر مدوّن، دون جد مسمّى في رواية الأسرة.',
    'وثيقة أسرية مؤرخة': 'لنسب الأسرة وثيقة مؤرخة، تحفظها الأسرة أو ذكرها كتاب.',
    'جد مسمّى في رواية الأسرة': 'رواية الأسرة تسمّي جدًا أنصاريًا، ولا يرد فيها نفي صريح.',
    'فرع من أسرة مقبولة': 'فرع متصل بأسرة في الأطلس، ودليله دليل أسرته الأم.',
    'رواية متوارثة عن تدوين قديم': 'رواية متوارثة، ويعود تدوينها إلى زمن قديم.',
    'رواية منقولة': 'ينقلها كتاب عن كتاب، ولا يرد فيها جد مسمّى.',
    'نسبة أنصارية عامة': 'تُنسب إلى الأنصار دون جد أو مصدر قديم يبيّنها، فتبقى مجردة.',
  };
  const degColor8 = f => (f && BCOL[f.bs]) || '#a8977a';
  const degLegend8 = () => `<div class="deg-legend"><h4>درجات الإثبات</h4><p class="muted">النقطة في زاوية البطاقة تبيّن درجة إثبات الأسرة. ولا نقطة للأسرة التي لم تُعرف درجتها.</p>`
    + Object.keys(BCOL).map(k => `<div class="dl-row"><i style="--dc:${esc(BCOL[k])}"></i><div><b>${esc(BSN(k))}</b> <small>${esc(DEG_DEF8[k] || '')}</small></div></div>`).join('') + '</div>';
  const kidsOf = {};
  D.fams.forEach(f => { if (f.par) (kidsOf[f.par] = kidsOf[f.par] || []).push(f.id); });
  const gkey = f => `${f.t || 'غير مذكور'} · ${f.b || 'بلا بطن مسمّى'}`;
  const TR = { q: '', bs: '', open: new Set(), mode: 'belly' };
  const famMatch = f => (!TR.bs || f.bs === TR.bs) && (!TR.q || norm(f.n).includes(TR.q));
  const subtreeOk = f => famMatch(f) || (kidsOf[f.id] || []).some(id => subtreeOk(byId[id]));
  let SPIDER6 = null;
  let HOTF = new Set();
  function treeNode(f, depth) {
    if (!subtreeOk(f)) return '';
    const kids = kidsOf[f.id] || [];
    const open = !!TR.q || TR.open.has(f.id);
    const inner = open ? kids.map(id => treeNode(byId[id], depth + 1)).join('') : '';
    const bulk = kids.length ? `<button class="tg" type="button" data-tg="${esc(f.id)}" aria-expanded="${open}" aria-label="${open ? 'طيّ' : 'توسيع'}">${open ? '−' : '+'}</button>` : '<span class="tg0"></span>';
    return `<div class="tn" style="--d:${depth}"><div class="tr${HOTF.has(f.id) ? ' hot' : ''}">${bulk}<span class="tdot" style="background:${esc(BCOL[f.bs] || '#a8977a')}"></span><span class="tnm">${esc(f.n)}</span>${f.sub ? `<small class="tsub">› ${esc(f.sub)}</small>` : ''}<small class="tmeta">${esc(f.bs)}${f.o ? ' · الأصل: ' + esc(f.o.p) : ''}</small><button class="tc" type="button" data-fid="${esc(f.id)}">بطاقة</button></div>${inner ? `<div class="tk">${inner}</div>` : ''}</div>`;
  }
  const TRIBE_RANK8 = ['الخزرج', 'الأوس'];
  const tribeOfF = f => f.t || 'غير مذكور';
  function drawTree() {
    const roots = D.fams.filter(f => !f.par);
    const rootOpen = !!TR.q || !!GF.g || TR.open.has('root');
    const allCount = roots.reduce((n, f) => n + 1 + countDesc(f.id), 0);
    let html = `<div class="tgp tg-root"><button class="tg tgl" type="button" data-tg="root" aria-expanded="${rootOpen}">${rootOpen ? 'إخفاء' : 'عرض'}</button><b>الأنصار</b> <span>${CNT(roots.length, 'أسرة')} رئيسة · ${CNT(allCount, 'أسرة')} في المجموع</span></div>`;
    let shown = 0;
    if (rootOpen) {
      const rk = t => { const i = TRIBE_RANK8.indexOf(t); return i < 0 ? 9 : i; };
      const tribes = [...new Set(roots.map(tribeOfF))].sort((x, y) => rk(x) - rk(y));
      tribes.forEach(t => {
        if (GF.g && GF.g.split(' · ')[0] !== t) return;
        const tf = roots.filter(f => tribeOfF(f) === t);
        const tOpen = !!TR.q || !!GF.g || TR.open.has('t:' + t);
        html += `<div class="tgp tg-tribe"><button class="tg tgl" type="button" data-tg="t:${esc(t)}" aria-expanded="${tOpen}">${tOpen ? 'إخفاء' : 'عرض'}</button><b>${esc(t)}</b> <span>${CNT(tf.length, 'أسرة')} رئيسة</span></div>`;
        if (!tOpen) return;
        const groups = {};
        tf.forEach(f => { const k = TR.mode === 'root' ? rootKey(f) : gkey(f); (groups[k] = groups[k] || []).push(f); });
        Object.keys(groups).sort((x, y) => groups[y].length - groups[x].length).forEach(k => {
          if (GF.g && k !== GF.g) return;
          const list = groups[k].filter(subtreeOk);
          if (!list.length) return;
          const open = !!TR.q || TR.open.has('g:' + k);
          const count = list.reduce((n, f) => n + 1 + countDesc(f.id), 0);
          shown += count;
          html += `<div class="tgp tg-group"><button class="tg tgl" type="button" data-tg="g:${esc(k)}" aria-expanded="${open}">${open ? 'إخفاء النتائج' : 'عرض النتائج'}</button>${TR.mode === 'root' ? (PID_BY_NAME[k] ? '⚑ ' : '') + '<small>الجد الصحابي</small> ' : ''}${esc(k)} <span>${CNT(list.length, 'أسرة')} رئيسة · ${CNT(count, 'أسرة')} في المجموع</span></div>`;
          if (open) html += list.map(f => treeNode(f, 0)).join('');
        });
      });
    }
    $('#tree').innerHTML = html;
    $('#treeNote').textContent = `${rootOpen ? shown : allCount} أسرة تظهر من أصل ${D.fams.length}${TR.mode === 'root' ? ` · ${D.fams.filter(f => f.c).length} أسرة لها جد صحابي مسمّى` : ''} · الألوان تدل على ثبوت النسب كما في البطاقات`;
  }
  function countDesc(id) { return (kidsOf[id] || []).reduce((n, c) => n + 1 + countDesc(c), 0); }
  $('#treeBasis').innerHTML = '<option value="">كل أنواع الدليل</option>' + [...new Set(D.fams.map(f => f.bs).filter(Boolean))].sort().map(b => `<option value="${esc(b)}">${esc(BSN(b))}</option>`).join('');
  $('#treeBasis').addEventListener('change', e => { TR.bs = e.target.value; drawTree(); });
  $('#treeQ').addEventListener('input', e => { TR.q = norm(e.target.value.trim()); drawTree(); });
  $('#treeOpen').addEventListener('click', () => { TR.open.add('root'); D.fams.forEach(f => TR.open.add('t:' + tribeOfF(f))); D.fams.forEach(f => { if (kidsOf[f.id]) TR.open.add(f.id); }); D.fams.forEach(f => TR.open.add('g:' + gkey(f))); drawTree(); });
  $('#treeClose').addEventListener('click', () => { TR.open.clear(); drawTree(); });
  $('#tree').addEventListener('click', e => {
    const tg = e.target.closest('[data-tg]');
    if (tg) { const k = tg.dataset.tg; TR.open.has(k) ? TR.open.delete(k) : TR.open.add(k); drawTree(); return; }
    const tc = e.target.closest('[data-fid]');
    if (tc) {
      const f = byId[tc.dataset.fid], s = f.s.find(x => x.k === 'معاصر') || f.s[0];
      if (s && placeBy[key(s.b, s.c)]) selectPlace(key(s.b, s.c), f.id); else setList([f], 'من الشجرة');
      openMap();
    }
  });

  function setGF(key) {
    GF.g = key;
    GFIDS = new Set(key ? D.fams.filter(f => gkey(f) === key).map(f => f.id) : []);
    if (key) TR.open.add('g:' + key);
    drawTree(); drawMaps(); saveHash();
  }
  function clearGF() { setGF(null); }
  /* الموسوعة: الصحابة والأعلام، والبطون، والأسر، والمصادر، وبطاقة الشخص */
  const CATL = { badr: 'بدري', badr_disputed: 'اختُلف في شهوده بدرًا', companion: 'صحابي', notable: 'عَلَم', group: 'تكتل ذرية' };
  const CATC = { badr: '#b07d1a', badr_disputed: '#d6a94e', companion: '#2f6b4f', notable: '#3f5f8a', group: '#7a4f8f' };
  const CATS = [['all', 'الكل'], ['badr', '★ البدريون'], ['badr_disputed', '☆ اختُلف في شهودهم'], ['companion', 'صحابة'], ['notable', 'أعلام'], ['group', 'تكتلات الذرية']];
  /* لون الصحابي: لون قبيلته، ثم درجة منه تميّز شهوده: العقبة الأولى، ثم الثانية، ثم بدر */
  const SRCQ8 = {};
  D.pts.forEach(q => { if (q.id && q.srcs && q.srcs.length) (SRCQ8[q.id] = SRCQ8[q.id] || []).push(...q.srcs); });
  const TINT8 = {
    kh: { base: '#3f9c86', a1: '#2e9e87', a2: '#6fe0c4', b: '#d2fbef' },
    aw: { base: '#9c7a33', a1: '#b8862c', a2: '#f0cf7a', b: '#fff1c9' },
    unk: { base: '#8fa39b', a1: '#8fa39b', a2: '#8fa39b', b: '#c9d6d0' },
    ally: { base: '#55655f', a1: '#55655f', a2: '#55655f', b: '#77867f' },
  };
  /* شهود العقبة الثانية: من ذكرهم ابن هشام بأسمائهم في «أسماء من شهد العقبة» (ص454–466)، والموجود منهم في الأطلس */
  const AQ2_8 = new Set(["U0232", "U0200", "U0233", "U0324", "U0198", "U0223", "U0152", "U0903", "U0902", "U0153", "U0901", "U0292", "U0239", "U0253", "U0184", "U0181", "U0183", "U0270", "U0069", "U0322", "U0171", "U0168", "U0220", "U0173", "U0172", "U0138", "U0313", "U0333", "U0332", "U0140", "U0314", "U0265", "U0334", "U0139", "U0339", "U0315", "U0341", "U0273", "U0143", "U0267", "U0134", "c:جابر بن عبد الله بن عمرو بن حرام", "U0136", "U0133", "U0330", "U0342", "U0164", "U0117", "U0905", "U0255", "U0186", "U0271"]);
  /* شهود العقبة الأولى (الاثنا عشر، بيعة النساء) كما في الطبقات الكبرى لابن سعد؛ الموجود منهم في الموسوعة */
  const AQ1_8 = new Set(['U0135', 'U0164', 'U0173', 'U0200', 'U0220', 'U0315', 'U0117', 'U0901', 'U0902', 'U0903', 'U0223', 'U0905']);
  const TRN8 = { kh: 'الخزرج', aw: 'الأوس', unk: 'قبيلته لم تُذكر', ally: 'حليف' };
  const EVL8 = { b: 'شهد بدرًا', a2: 'شهد العقبة الثانية', a1: 'شهد العقبة الأولى', gen: 'شهد العقبة (دون تعيين)', none: '' };
  function pInfo8(id) {
    const p = D.people[id]; if (!p) return null;
    const allyB = (/حليف|حلفاء/.test(p.bc || '') && !/وحلفاؤهم/.test(p.bc || '')) || (!p.tribe && /^حليف/.test(p.tribe_src || ''));
    const tr = allyB ? 'ally' : p.tribe === 'الخزرج' ? 'kh' : p.tribe === 'الأوس' ? 'aw' : 'unk';
    // الاقتباس يُثبت ما يقوله؛ حقل «نفي» يعود إلى دعوى أخرى (كالبدر) فلا يُسقط شهادة العقبة
    const all = (SRCQ8[id] || []).map(x => x.q || '').join(' ');
    const isB = p.cat === 'badr' || p.cat === 'badr_disputed';
    const a2 = AQ2_8.has(id);
    const a1 = AQ1_8.has(id);
    const ev = isB ? 'b' : a2 ? 'a2' : a1 ? 'a1' : /العقب/.test(all) ? 'gen' : 'none';
    const key = ev === 'a1' || ev === 'a2' || ev === 'b' ? ev : 'base';
    const badrPart = p.cat === 'badr_disputed' ? 'اختُلف في شهوده بدرًا' : EVL8[ev];
    const extra = isB && a2 ? EVL8.a2 : isB && a1 ? EVL8.a1 : '';
    const label = [tr === 'unk' && /^مولى/.test(p.tribe_src || '') ? 'مولى' : TRN8[tr], extra ? badrPart + ' · ' + extra : badrPart].filter(x => x && x.trim() && x.trim()[0] !== '(').join(' · ');
    const coreKey = isB && a2 ? 'a2' : isB && a1 ? 'a1' : key;
    return { id, p, tr, ev, disp: p.cat === 'badr_disputed', ally: tr === 'ally', col: TINT8[tr][key], core: TINT8[tr][coreKey], label };
  }
  const ENC = { sec: 'people', cat: 'all', tribe: 'all', q: '' };
  const PEO = D.people || {};
  const pname = id => (PEO[id] && PEO[id].name) || (D.pnames[id] && D.pnames[id][0]) || id;
  const pBtn = id => `<button type="button" data-pp="${esc(id)}">${esc(pname(id).split(' (')[0])}</button>`;
  const famIdsOf = p => [...new Set((p.fam || []).filter(x => String(x).startsWith('st:')).map(x => x.split(':')[1]))].filter(id => byId[id]);
  /* من لم يشهد بدرًا وشهدها أبوه أو أخوه: يُنسب إلى البدري من بيته، ومعه المصدر */
  const bkOf = p => (p && p.bk && p.bk.t) || '';
  const bkHTML = p => !p.bk ? '' : `<div class="bk8"><b>★ ${esc(p.bk.t)}</b>${p.bk.p.length === 1 && PEO[p.bk.p[0]] ? `<button type="button" data-pp="${esc(p.bk.p[0])}">افتح ترجمته</button>` : p.bk.p.filter(i => PEO[i]).map(pBtn).join('')}${p.bk.s ? `<small>${esc(p.bk.s)}</small>` : ''}</div>`;
  /* سطر قصير عن الجدّ المذكور للأسرة */
  const ancHon = f => { const c = f.c && THR_C[f.c], p = c && PEO[c[0]]; return !p ? '' : p.hn || bkOf(p) || (p.cat === 'badr' ? 'من أهل بدر' : ''); };
  function openPerson(pid) {
    const p = PEO[pid]; if (!p) return;
    LAST8.type = 'per'; LAST8.id = pid;
    const ups = []; let f = p.father; const seen = new Set([pid]);
    while (f && PEO[f] && !seen.has(f)) { ups.unshift(f); seen.add(f); f = PEO[f].father; }
    const kids = (p.kids || []).filter(k => PEO[k]);
    const grand = kids.flatMap(k => (PEO[k].kids || []).filter(g => PEO[g]));
    const desc = p.desc || [], fams = famIdsOf(p), recs = p.recs || [];
    const L = Object.fromEntries(D.layers.map(l => [l.key, l.short]));
    beginLayer(p.name);
    const stLine = (p.stn ? `<p class="pbio">${esc(p.stn)}</p>` : '') + ((p.sq || []).length ? `<details class="ev"><summary>نص الشاهد</summary>${p.sq.map(x => `<blockquote>«${esc(x[1])}» <small>${esc(x[0])}</small></blockquote>`).join('')}</details>` : '') + (p.cat_src ? ` <small>${esc(p.cat_src)}</small>` : '') + (AQ2_8.has(pid) ? ' <small>العقبة الثانية: تسمية ابن هشام، ص454–466</small>' : '');
    const PI8 = pInfo8(pid) || { col: 'var(--line)', label: '' };
    $('#pdBody').innerHTML = `
      <div class="pt-line" style="background:${PI8.col}"></div>
      <div class="pd-sec"><span class="chipb" style="border-color:${CATC[p.cat] || 'var(--line)'}">${esc(/^badr/.test(p.cat) ? 'صحابي' : CATL[p.cat] || '')}</span> <span class="chipb" style="border-color:${PI8.col}">${esc(PI8.label)}</span></div> ${bkHTML(p)}${stLine}
      <div class="pd-sec"><h4>النسب</h4>
        <div>القبيلة: ${p.tribe ? esc(p.tribe) : /^(حليف|مولى)/.test(p.tribe_src || '') ? esc(p.tribe_src) : '<small>لم يُذكر في المصادر بعد</small>'}${p.tribe_src && (p.tribe || !/^(حليف|مولى)/.test(p.tribe_src)) ? ` <small>— ${esc(p.tribe_src)}</small>` : ''}</div>
        <div>البطن: ${p.belly ? esc(p.belly) : '<small>لم يُذكر في المصادر بعد</small>'}${p.belly_src ? ` <small>— ${esc(p.belly_src)}</small>` : ''}</div>
        ${p.src ? `<div><small>${esc(p.src)}</small></div>` : ''}${p.desc_gap ? `<div><small>من ذرية ${esc(PEO[p.father] ? PEO[p.father].name.split(' (')[0] : '')} (لا ابنه مباشرة)</small></div>` : ''}</div>
      <div class="pd-sec"><h4>آباؤه</h4>${ups.length ? `<div class="li">${ups.map(pBtn).join('<span class="muted">←</span>')}</div>` : '<small>لم يُذكر أبوه في الأطلس</small>'}</div>
      <div class="pd-sec"><h4>أبناؤه${kids.length ? ` (${kids.length})` : ''}</h4>${kids.length ? `<div class="li">${kids.map(pBtn).join('')}</div>` : '<small>لم يُذكر له أبناء في الأطلس</small>'}</div>
      <div class="pd-sec"><h4>أحفاده</h4>${grand.length ? `<div class="li">${grand.map(pBtn).join('')}</div>` : '<small>لم يُذكر له أحفاد في الأطلس</small>'}</div>
      ${desc.length ? `<div class="pd-sec"><h4>ذريته في المصادر (${desc.length})</h4><div class="li">${desc.map(u => `<span>${esc(pname(u))}</span>`).join('')}</div></div>` : ''}
      ${fams.length ? `<div class="pd-sec"><h4>الأسر المنتسبة إليه اليوم</h4><div class="li">${fams.map(id => `<button type="button" data-fam="${esc(id)}">${esc(byId[id].n)}</button>`).join('')}</div></div>` : ''}
      ${recs.length ? `<div class="pd-sec"><h4>سجلاته في المكتبة</h4><div class="li">${recs.map(u => { const r = ALLREC[u]; return `<button type="button" data-rid="${esc(u)}">${esc((r && r.n) || u)}${r && r.l ? ` <small>· ${esc(LNAME[r.l] || '')}</small>` : ''}</button>`; }).join('')}</div></div>` : ''}`;
    PD_CUR = pid;
    const spreadN = new Set([...(p.desc || []), ...(p.fam || [])]).size;
    $('#pdBody').insertAdjacentHTML('beforeend', `<div class="pd-sec"><div class="li"><button type="button" data-tp="${pid}">في شجرة الأنساب</button>${spreadN ? `<button type="button" id="pdSpread">إظهار انتشار ذريته على الخريطة (${spreadN})</button>` : ''}</div></div><div class="pd-sec"><h4>شجرة ذريته</h4><div class="ptree">${treeSVG(pid)}</div></div>`);
    showLayer();
  }
  function closePerson() { closeDialog(); }
  /* بطاقة الأسرة: تُفتح كورقة فوق ما قبلها، وتحمل نسبها ومواضعها وفروعها والأعلام المنسوبين إليها */
  function openFamLayer(fid) {
    const f = byId[fid]; if (!f) return;
    LAST8.type = 'fam'; LAST8.id = fid;
    const people = Object.entries(PEO).filter(([, p]) => famIdsOf(p).includes(fid)).map(([id]) => id);
    const kids = D.fams.filter(x => x.par === fid);
    const parent = f.par ? byId[f.par] : null;
    const sec = (h, body) => body ? `<div class="pd-sec"><h4>${h}</h4>${body}</div>` : '';
    const chips = `<div class="pd-sec">${f.t ? `<span class="chipb" style="border-color:${TRIBE_C8(f.t)}">${esc(f.t)}</span> ` : ''}${f.b ? `<span class="chipb">${esc(f.b)}${f.sub ? ' › ' + esc(f.sub) : ''}</span> ` : '<span class="chipb nob">البطن لم يُذكر</span> '}${f.c ? `<span class="chipb">الجدّ المذكور: ${esc(ancTxt(f))}</span>${ancHon(f) ? ` <span class="chipb">★ ${esc(ancHon(f))}</span>` : ''}` : ''}</div>`;
    const basis = `<p>${esc(bsTxt(f) || 'لم يُذكر دليل النسب')}</p>${f.gs ? `<small>${esc(f.gs)}</small>` : ''}${f.nt ? `<p><small>${esc(f.nt)}</small></p>` : ''}${f.ln ? `<p><small>المصدر: كتاب «تاريخ قبائل الأنصار في سائر البلدان والأقطار»، ص ${esc(String(f.ln))}.</small></p>` : ''}${f.bn ? `<p><small>${esc(f.bn)}</small></p>` : ''}${f.via ? `<p><small>تُنقل عبر: ${esc(f.via)}</small></p>` : ''}${f.subs && f.subs.length ? `<p><small>من بيوتها: ${esc(f.subs.join('، '))}</small></p>` : ''}`;
    const places = (f.s || []).map(x => `<li>${esc(x.p || '')}${x.c ? '، ' + esc(x.c) : ''}${x.k ? ` <small>· ${esc(x.k)}</small>` : ''}</li>`).join('');
    beginLayer(f.n);
    $('#pdBody').innerHTML = chips + (f.df ? `<div class="pd-sec"><p>${esc(f.df)}</p></div>` : '') +
      sec('النسب', basis) +
      sec('الفرع من', parent ? `<div class="li"><button type="button" data-fam="${esc(parent.id)}">${esc(parent.n)}</button></div>` : '') +
      sec('فروعها', kids.length ? `<div class="li">${kids.map(k => `<button type="button" data-fam="${esc(k.id)}">${esc(k.n)}</button>`).join('')}</div>` : '') +
      sec('مواضعها', places ? `<ul class="famplaces">${places}</ul>` : '') +
      actsHTML(f.id) +
      sec(`الأعلام المنسوبون إليها (${people.length})`, people.length ? `<div class="li">${people.map(pBtn).join('')}</div>` : '<small>لم يُذكر لها أعلام في الأطلس</small>') +
      `<div class="pd-sec"><div class="li"><button type="button" class="pri" data-fmap="${esc(fid)}">أرِها على الخريطة والقائمة</button></div></div>`;
    showLayer();
  }
  function openFam(fid) {
    const f = byId[fid]; if (!f) return;
    const s = f.s.find(x => x.k === 'معاصر') || f.s[0];
    if (s && placeBy[key(s.b, s.c)]) selectPlace(key(s.b, s.c), f.id); else setList([f], 'من الموسوعة');
    openMap();
  }
  /* تقسيم الموسوعة: 40 عنصرًا في كل مرة، وزر لعرض الباقي. يعاد الضبط عند تغيّر القسم أو التصفية أو البحث */
  const ENC_PAGE = 40, ENC_N = { n: ENC_PAGE, key: '' };
  const ENC_G = { open: new Set() };
  const ENC_ORDER = ['badr', 'badr_disputed', 'companion', 'notable', 'group'];
  function encGroups(L, rowH) {
    const groups = new Map();
    L.forEach(x => { const c = x[1].cat || 'other'; if (!groups.has(c)) groups.set(c, []); groups.get(c).push(x); });
    const keys = [...groups.keys()].sort((a, b) => (ENC_ORDER.indexOf(a) < 0 ? 99 : ENC_ORDER.indexOf(a)) - (ENC_ORDER.indexOf(b) < 0 ? 99 : ENC_ORDER.indexOf(b)));
    if (ENC.q) keys.forEach(c => ENC_G.open.add(c));
    return keys.map(c => {
      const on = ENC_G.open.has(c), g = groups.get(c);
      return `<div class="eg${on ? ' on' : ''}"><button type="button" class="gg-h" data-eg="${esc(c)}" aria-expanded="${on}"><span class="gg-t"><b>${esc(CATL[c] || c)}</b> <small>${CNT(g.length, 'شخص')}</small></span><span class="gg-a">${on ? 'إخفاء' : 'عرض'}</span></button>${on ? `<div class="gg-b">${g.map(rowH).join('')}</div>` : ''}</div>`;
    }).join('');
  }
  function encPage() {
    const body = $('#encbody');
    const key = [ENC.sec, ENC.cat, ENC.tribe, ENC.q].join('|');
    if (key !== ENC_N.key) { ENC_N.n = ENC_PAGE; ENC_N.key = key; }
    const kids = [...body.children].filter(e => e.matches('button.ec, .actg'));
    kids.forEach((e, i) => { e.hidden = i >= ENC_N.n; });
    let row = $('#encMoreRow');
    if (!row) {
      row = document.createElement('div');
      row.id = 'encMoreRow';
      row.className = 'more-row';
      row.innerHTML = '<button type="button" id="encMore"></button>';
      body.after(row);
      $('#encMore').addEventListener('click', () => { ENC_N.n += ENC_PAGE; encPage(); });
    }
    const rest = kids.length - ENC_N.n;
    row.hidden = rest <= 0;
    $('#encMore').textContent = `عرض ${Math.min(ENC_PAGE, rest)} أخرى (${rest} متبقٍ)`;
  }
  function renderEnc() {
    const q = norm(ENC.q);
    $$('#encsec button').forEach(b => b.classList.toggle('on', b.dataset.s === ENC.sec));
    const people = ENC.sec === 'people';
    $('#enccat').hidden = !people;
    $('#enccat').innerHTML = CATS.map(([k, l]) => `<button class="chipb" type="button" data-cat="${k}" aria-pressed="${ENC.cat === k}">${l}</button>`).join('');
    const tribes = [...new Set(Object.values(PEO).map(p => p.tribe).filter(Boolean))].sort();
    $('#encTribe').innerHTML = `<option value="all">كل القبائل</option>${tribes.map(t => `<option value="${esc(t)}"${ENC.tribe === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}<option value="?"${ENC.tribe === '?' ? ' selected' : ''}>قبيلة غير مذكورة</option>`;
    let html = '', n = 0;
    if (people) {
      const L = Object.entries(PEO).filter(([id, p]) => (ENC.cat === 'all' || p.cat === ENC.cat)
        && (ENC.tribe === 'all' || (ENC.tribe === '?' ? !p.tribe : p.tribe === ENC.tribe))
        && (!q || norm(p.name).includes(q) || norm(p.belly || '').includes(q)))
        .sort((a, b) => (b[1].kids.length + b[1].desc.length + famIdsOf(b[1]).length) - (a[1].kids.length + a[1].desc.length + famIdsOf(a[1]).length) || a[1].name.localeCompare(b[1].name, 'ar'));
      n = L.length;
      const pH = ([id, p]) => {
        const c = [p.kids.length ? `أبناء ${p.kids.length}` : '', p.desc.length ? `ذرية ${p.desc.length}` : '', famIdsOf(p).length ? `أسر ${famIdsOf(p).length}` : ''].filter(Boolean).join(' · ') || 'لم تُذكر ذريته';
        return `<button class="ec" type="button" data-pp="${esc(id)}" style="--c:${(pInfo8(id) || {}).col || 'var(--line)'}"><span class="et">${esc(p.name.split(' (')[0])}</span><span class="em">${esc(CATL[p.cat] || '')} · ${esc(p.tribe || 'قبيلة غير مذكورة')}</span>${bkOf(p) ? `<span class="em bk">★ ${esc(bkOf(p))}</span>` : ''}<span class="en">${esc(c)}</span></button>`;
      };
      html = ENC.cat === 'all' ? encGroups(L, pH) : L.map(pH).join('');
    } else if (ENC.sec === 'records') {
      const R = ALLR.filter(r => !q || norm(r.n).includes(q)).sort((a, b) => a.n.localeCompare(b.n, 'ar'));
      n = R.length;
      html = R.map(r => `<button class="ec" type="button" data-rid="${esc(r.id)}"><span class="et">${esc(r.n)}</span><span class="em">${esc(LNAME[r.l] || '')} · ${r.pl ? 'موضع على الخريطة' : 'بلا موضع على الخريطة'}</span><span class="en">${esc(r.b || '')}</span></button>`).join('');
    } else if (ENC.sec === 'bellies') {
      const G = D.groups.filter(g => (ENC.tribe === 'all' || (ENC.tribe === '?' ? g.t === 'غير مذكور' : g.t === ENC.tribe))
        && (!q || norm(g.b || g.t).includes(q)));
      n = G.length;
      html = G.map(g => { const bs = bellyPeople4(g.t, g.b); const badr = bs.filter(([, x]) => x.cat === 'badr').length; return `<button class="ec" type="button" data-gk="${esc(gkey({ t: g.t, b: g.b }))}"><span class="et">${esc(g.b || 'بلا بطن مسمّى')}</span><span class="em">${esc(g.t)}</span><span class="en">${[bs.length ? `${PPL(bs.length)}` : '', badr ? `${badr} من أهل بدر` : '', `${CNT(g.n, 'أسرة')}`].filter(Boolean).join(' · ')}</span></button>`; }).join('');
    } else if (ENC.sec === 'families') {
      const Fs = famSort8(D.fams.filter(f => (ENC.tribe === 'all' || (ENC.tribe === '?' ? !f.t : f.t === ENC.tribe)) && (!q || norm(f.n).includes(q))));
      n = Fs.length;
      html = degLegend8() + Fs.map(f => `<button class="ec" type="button" data-fid="${esc(f.id)}"><i class="deg" style="--dc:${esc(degColor8(f))}" title="${esc(bsTxt(f) || 'لم يُذكر دليل النسب')}"></i><span class="et">${esc(f.n)}</span><span class="em">${f.pa ? 'فرع من ' + esc(f.pa) : esc(f.t || 'قبيلة غير مذكورة')}</span><span class="en">${esc([famKidsLine4(f), f.c ? 'الجد: ' + f.c.split(' ').slice(0, 4).join(' ') : ''].filter(Boolean).join(' · '))}</span></button>`).join('');
    } else if (ENC.sec === 'acts') {
      const rows = Object.entries(D.acts || {}).flatMap(([fid, L]) => L.map(a => Object.assign({ fid, fn: (byId[fid] || {}).n || fid }, a)))
        .filter(a => !q || norm(a.t).includes(q) || norm(a.fn).includes(q));
      n = rows.length;
      const cats = [...new Set(rows.map(a => a.c))];
      html = cats.map(c => {
        const L = rows.filter(a => a.c === c);
        return `<div class="actg"><h4>${esc(c)} <small>${L.length}</small></h4>` + L.map(a => `<button class="ec" type="button" data-fid="${esc(a.fid)}"><span class="et">${esc(a.t)}</span><span class="em">${esc(a.fn)}</span><span class="en">${a.p ? esc(a.p) + ' · ' : ''}«تاريخ قبائل الأنصار»، ص ${esc(a.l)}</span></button>`).join('') + '</div>';
      }).join('');
    } else {
      const S = D.sources.filter(s => !q || norm(s[0]).includes(q));
      n = S.length;
      html = S.map(s => `<button class="ec" type="button" data-src="${esc(s[0])}"><span class="et">${esc(s[0])}</span><span class="en">شاهد في ${CNT(s[1], 'سجل', true)}</span></button>`).join('');
    }
    $('#enccount').textContent = `${n} ${people ? 'شخصًا' : ENC.sec === 'bellies' ? 'بطنًا' : ENC.sec === 'families' ? 'أسرة' : ENC.sec === 'records' ? 'سجلًّا' : ENC.sec === 'acts' ? 'نشاطًا' : 'كتابًا'}`;
    $('#encbody').innerHTML = html || '<p class="muted">لا نتائج</p>';
    encPage();
    saveHash();
  }
  /* الموسوعة: سماء الصحابة، كل عنقود بطن، ولون كل نجمة لونُ قبيلتها ودرجتُه من شهودها، والحلفاء في عنقود باهت */
  function skyInit() {
    const cv = $('#skyCv'); if (!cv || !cv.getContext || !D.people) return;
    const host = cv.parentElement, tip = $('#skyTip'), ctx = cv.getContext('2d'), tg = $('#skyAlly');
    const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const PEO = Object.entries(D.people);
    const gm = {};
    PEO.forEach(([id, p]) => { const I = pInfo8(id); const k = I.ally ? 'الحلفاء' : (p.bc || 'بلا بطن'); (gm[k] = gm[k] || []).push(id); });
    const GR = Object.entries(gm).sort((x, y) => (x[0] === 'الحلفاء') - (y[0] === 'الحلفاء') || (x[0] === 'بلا بطن') - (y[0] === 'بلا بطن') || y[1].length - x[1].length);
    const T0 = performance.now();
    const tNow = now => (now - T0) / 1000;
    const gAt = gi => 0.3 + gi * 0.09;
    const clamp = u => Math.max(0, Math.min(1, u));
    let W = 1, H = 1, dpr = 1, stars = [], byId = {}, links = [], groups = [], bg = [], hovered = null, vis = true, raf = 0, showAlly = true;
    for (let i = 0; i < 180; i++) bg.push({ x: Math.random(), y: Math.random(), a: 0.15 + Math.random() * 0.35, s: 0.6 + Math.random() * 1.4, p: Math.random() * 6.28 });
    if (tg) tg.addEventListener('click', () => { showAlly = !showAlly; tg.setAttribute('aria-pressed', String(showAlly)); tg.textContent = showAlly ? 'إخفاء الحلفاء' : 'إظهار الحلفاء'; hovered = null; tip.hidden = true; kick(); });
    const vis2 = s => showAlly || !s.ally;

    function layout() {
      const r = host.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const sc = Math.min(W, H) / 520, rx = W * 0.4, ry = H * 0.4;
      stars = []; byId = {}; groups = [];
      GR.forEach(([name, ids], gi) => {
        const th = gi * 2.39996 + 0.7, rr = Math.sqrt((gi + 0.5) / GR.length);
        const rc = (ids.length > 1 ? 9 + 6 * Math.sqrt(ids.length) : 0) * sc;
        const cx = Math.min(W - rc - 16, Math.max(rc + 16, W / 2 + rx * rr * Math.cos(th)));
        const cy = Math.min(H - rc - 30, Math.max(rc + 30, H / 2 + ry * rr * Math.sin(th)));
        groups.push({ name, gi, cx, cy, rc, n: ids.length, ally: name === 'الحلفاء' });
        ids.forEach((id, i) => {
          const q = ids.length === 1 ? 0 : Math.sqrt((i + 0.5) / ids.length), a = i * 2.39996;
          const I = pInfo8(id);
          const st = { id, name: I.p.name, label: I.label, belly: name, g: gi, ally: I.ally, x: cx + rc * q * Math.cos(a), y: cy + rc * q * Math.sin(a), ev: I.ev, disp: I.disp, col: I.col, core: I.core, ph: (i * 1.37 + gi) % 6.28 };
          stars.push(st); byId[id] = st;
        });
      });
      links = [];
      PEO.forEach(([id, p]) => { if (p.father && byId[p.father] && byId[id]) links.push([byId[p.father], byId[id]]); });
      labels();
    }
    const SK_FONT = '600 12.5px ThmDisplay, Reem Kufi, Amiri, sans-serif';
    function labels() {
      ctx.font = SK_FONT;
      const L = groups.filter(g => g.ally || g.n >= 12).sort((a, b) => a.ally - b.ally || b.n - a.n).map(g => {
        const s = ctx.measureText(g.name).width / 2 + g.rc + 8;
        return { g, t: g.name, opts: [[g.cx, g.cy - g.rc - 12], [g.cx, g.cy + g.rc + 20], [g.cx + s, g.cy + 4], [g.cx - s, g.cy + 4], [g.cx, g.cy - g.rc - 30], [g.cx, g.cy + g.rc + 38]] };
      });
      placeLabels8(ctx, L, W, H);
      L.forEach(it => { it.g.lab = it.at; });
    }
    onFonts8(() => labels());

    function draw(now) {
      const t = RM ? 8 : tNow(now);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const dawn = clamp(t / 1.4);
      ctx.fillStyle = '#eef6f2';
      for (const b of bg) { ctx.globalAlpha = b.a * (0.5 + 0.5 * Math.sin(t * b.s + b.p)) * dawn; ctx.fillRect(b.x * W, b.y * H, 1.3, 1.3); }
      ctx.lineWidth = 1;
      for (const [a, b] of links) {
        if (!vis2(a) || !vis2(b)) continue;
        const l = Math.min(clamp((t - gAt(a.g)) / 0.8), clamp((t - gAt(b.g)) / 0.8));
        if (l <= 0) continue;
        ctx.globalAlpha = 0.45 * l; ctx.strokeStyle = a.col;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        const u = (t * 0.35 + a.ph) % 1;
        ctx.globalAlpha = l; ctx.fillStyle = '#fff6df';
        ctx.beginPath(); ctx.arc(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, 1.6, 0, 6.2832); ctx.fill();
      }
      for (const s of stars) {
        if (!vis2(s)) continue;
        const l = clamp((t - gAt(s.g)) / 0.6);
        if (l <= 0) continue;
        const tw = 0.78 + 0.22 * Math.sin(t * 1.6 + s.ph);
        const hot = hovered === s.id;
        if (s.ally) {
          ctx.globalAlpha = l * tw * 0.5; ctx.fillStyle = s.col;
          ctx.beginPath(); ctx.arc(s.x, s.y, 1.8, 0, 6.2832); ctx.fill();
        } else if (s.ev === 'b' && s.disp) {
          ctx.globalAlpha = l * tw; ctx.strokeStyle = s.col; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.arc(s.x, s.y, 3.6, 0, 6.2832); ctx.stroke();
        } else if (s.ev === 'b') {
          const hg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 12);
          hg.addColorStop(0, s.col + '88'); hg.addColorStop(1, s.col + '00');
          ctx.globalAlpha = l * tw; ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(s.x, s.y, 12, 0, 6.2832); ctx.fill();
          ctx.fillStyle = s.core; ctx.beginPath(); ctx.arc(s.x, s.y, 2.9, 0, 6.2832); ctx.fill();
        } else {
          const soloA = s.ev === 'a1' || s.ev === 'a2';
          ctx.globalAlpha = l * tw * (soloA ? 1 : 0.7); ctx.fillStyle = s.col;
          ctx.beginPath(); ctx.arc(s.x, s.y, soloA ? 2.5 : 2, 0, 6.2832); ctx.fill();
        }
        if (hot) { ctx.globalAlpha = 1; ctx.strokeStyle = '#fff6df'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(s.x, s.y, 8, 0, 6.2832); ctx.stroke(); }
      }
      ctx.font = SK_FONT; ctx.textAlign = 'center';
      for (const g of groups) {
        if (!g.lab || (g.ally && !showAlly)) continue;
        const l = clamp((t - gAt(g.gi) - 0.4) / 0.6);
        if (l <= 0) continue;
        ctx.globalAlpha = l; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(6,16,13,.82)'; ctx.lineJoin = 'round';
        ctx.strokeText(g.name, g.lab[0], g.lab[1]); ctx.strokeText(g.name, g.lab[0], g.lab[1]); ctx.fillStyle = '#eef6f2'; ctx.fillText(g.name, g.lab[0], g.lab[1]);
      }
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      raf = 0;
      // لا رسم خلف نافذة الخريطة المفتوحة: تبقى قدرة الجهاز لحركة الخريطة
      if (!vis || !document.getElementById('sheet').hidden) return;
      draw(now);
      if (!RM) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && vis && !RM) raf = requestAnimationFrame(frame); else if (RM) draw(performance.now()); }
    addEventListener('atlas:mapclose', kick);
    function refresh() { layout(); draw(performance.now()); kick(); }

    host.addEventListener('pointermove', e => {
      const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = 10;
      for (const s of stars) { if (!vis2(s)) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
      hovered = best ? best.id : null;
      if (!best) { tip.hidden = true; host.style.cursor = ''; }
      else {
        host.style.cursor = 'pointer'; tip.hidden = false;
        tip.textContent = best.name + ' · ' + (best.label || best.belly);
        tip.style.left = best.x + 'px'; tip.style.top = (best.y - 14) + 'px';
      }
      if (!RM) kick();
    });
    host.addEventListener('pointerleave', () => { tip.hidden = true; hovered = null; });
    host.addEventListener('click', () => { if (hovered) openPerson(hovered); });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) kick(); }).observe(host);
    if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(host);
    else window.addEventListener('resize', refresh);
    refresh();
  }
  lz(skyInit);
  $('#encsec').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { ENC.sec = b.dataset.s; renderEnc(); } });
  $('#enccat').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (b) { ENC.cat = b.dataset.cat; renderEnc(); } });
  $('#encTribe').addEventListener('change', e => { ENC.tribe = e.target.value; renderEnc(); });
  $('#encQ').addEventListener('input', e => { ENC.q = e.target.value; renderEnc(); });
  $('#encbody').addEventListener('click', e => {
    const eg = e.target.closest('[data-eg]');
    if (eg) { const c = eg.dataset.eg; ENC_G.open.has(c) ? ENC_G.open.delete(c) : ENC_G.open.add(c); renderEnc(); return; }
    const rid0 = e.target.closest('[data-rid]'); if (rid0) { showRecById(rid0.dataset.rid); return; }
    const pp = e.target.closest('[data-pp]'); if (pp) { openPerson(pp.dataset.pp); return; }
    const fi = e.target.closest('[data-fid]'); if (fi) { openFamLayer(fi.dataset.fid); return; }
    const gk = e.target.closest('[data-gk]');
    if (gk) { setGF(gk.dataset.gk); VW.show($('#tree')).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }
  });
  $('#pdBody').addEventListener('click', e => {
    if (e.target.closest('#pdSpread')) { setSpread(PD_CUR); return; }
    const rd = e.target.closest('[data-rid]'); if (rd) { closePerson(); showRecById(rd.dataset.rid); return; }
    const pp = e.target.closest('[data-pp]'); if (pp) { openPerson(pp.dataset.pp); return; }
    const fm = e.target.closest('[data-fmap]'); if (fm) { closePerson(); openFam(fm.dataset.fmap); return; }
    const fi = e.target.closest('[data-fam]'); if (fi) { openFamLayer(fi.dataset.fam); }
  });
  $('#pdlg').addEventListener('click', e => { if (e.target.closest('[data-close]')) closePerson(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#pdlg').hidden) { if (LAYERS.stack.length) popLayer(); else closeDialog(); } });
  /* المرحلة الثانية: عرض الجذور، وانتشار الذرية على الخريطة، وشجرة الذرية، وحفظ الحالة في الرابط */
  /* الانتشار التفصيلي: ذرية الجد كلها (الأبناء وأبناؤهم)، مع كل أسرهم وفروعها */
  const rootKey = f => f.c || 'بلا جد مسمّى';
  let SPREAD = null, SPREAD_PID = null, PD_CUR = null, saveT = null;
  function spreadSet(pid) {
    const ids = new Set(), fids = new Set(), seen = new Set();
    const addFam = fid => {
      if (fids.has(fid) || !byId[fid]) return;
      fids.add(fid);
      D.fams.filter(c => c.par === fid).forEach(c => addFam(c.id));
    };
    const walk = q => {
      if (!PEO[q] || seen.has(q)) return; seen.add(q);
      const p = PEO[q];
      (p.desc || []).forEach(u => ids.add(u));
      (p.fam || []).forEach(x => ids.add(x));
      famIdsOf(p).forEach(addFam);
      (p.kids || []).forEach(walk);
    };
    walk(pid);
    return { ids, fids, pid };
  }
  const inSpread = p => !SPREAD || SPREAD.ids.has(p.id) || (!!p.fid && SPREAD.fids.has(p.fid));
  function setSpread(pid) {
    if (!PEO[pid]) return;
    SPREAD = spreadSet(pid); SPREAD_PID = pid;
    closePerson();
    openMap(); setMapMode('layers');
    drawSpreadRow(); drawMaps();
  }
  function clearSpread() { SPREAD = null; SPREAD_PID = null; drawSpreadRow(); drawMaps(); }
  function drawSpreadRow() {
    const row = $('#spreadrow');
    if (!SPREAD) { row.innerHTML = ''; row.hidden = true; return; }
    const n = D.pts.filter(inSpread).length;
    row.hidden = false;
    row.innerHTML = `<button class="chipb" type="button" id="spreadx" aria-pressed="true">انتشار ذرية ${esc(PEO[SPREAD_PID].name.split(' (')[0])}: ${CNT(n, 'موضع')} ${CNT(SPREAD.fids.size, 'أسرة')} ✕</button>`;
  }
  $('#spreadrow').addEventListener('click', e => { if (e.target.closest('#spreadx')) clearSpread(); });

  /* شجرة الذرية: الجد الأعلى في السجل، ثم أبناؤه وأحفاده، وتحت كل شخص أسره المنتسبة */
  function treeSVG(pid) {
    let top = pid; const seen = new Set([pid]);
    while (PEO[top] && PEO[top].father && PEO[PEO[top].father] && !seen.has(PEO[top].father)) { top = PEO[top].father; seen.add(top); }
    let count = 0;
    function build(id, depth) {
      const p = PEO[id]; if (!p || count > 140) return null;
      count++;
      const node = { id, kind: 'p', kids: [] };
      if (depth < 5) (p.kids || []).filter(k => PEO[k]).forEach(k => { const c = build(k, depth + 1); if (c) node.kids.push(c); });
      famIdsOf(p).slice(0, 4).forEach(fid => node.kids.push({ id: fid, kind: 'f', kids: [] }));
      return node;
    }
    const root = build(top, 0);
    if (!root) return '';
    const NW = 150, NH = 34, GX = 18, GY = 58;
    let leaf = 0; const pos = [];
    function place(n, d) {
      n.d = d;
      if (!n.kids.length) { n.x = leaf * (NW + GX); leaf++; }
      else { n.kids.forEach(c => place(c, d + 1)); n.x = (n.kids[0].x + n.kids[n.kids.length - 1].x) / 2; }
      pos.push(n);
    }
    place(root, 0);
    const W = Math.max(NW, leaf * (NW + GX)), H = (Math.max(...pos.map(n => n.d)) + 1) * GY + NH;
    let svg = '';
    pos.forEach(n => (n.kids || []).forEach(c => {
      const x1 = n.x + NW / 2, y1 = n.d * GY + NH, x2 = c.x + NW / 2, y2 = c.d * GY;
      svg += `<path class="ed" d="M${x1} ${y1} C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}"/>`;
    }));
    pos.forEach(n => {
      const y = n.d * GY;
      if (n.kind === 'p') {
        const name = PEO[n.id].name.split(' (')[0];
        const cur = n.id === pid ? ' cur' : '';
        svg += `<g data-pp="${esc(n.id)}" style="cursor:pointer"><rect class="nd${cur}" x="${n.x}" y="${y}" width="${NW}" height="${NH}" rx="10"/><text x="${n.x + NW / 2}" y="${y + 21}" text-anchor="middle">${esc(name.length > 20 ? name.slice(0, 19) + '…' : name)}</text></g>`;
      } else {
        const fam = byId[n.id];
        svg += `<g data-fam="${esc(n.id)}" style="cursor:pointer"><rect class="nd fm" x="${n.x}" y="${y}" width="${NW}" height="${NH}" rx="10"/><text x="${n.x + NW / 2}" y="${y + 21}" text-anchor="middle">${esc(fam ? (fam.n.length > 20 ? fam.n.slice(0, 19) + '…' : fam.n) : '')}</text></g>`;
      }
    });
    return `<svg viewBox="-6 -6 ${W + 12} ${H + 12}" width="${Math.min(W + 12, 2000)}" height="${H + 12}" role="img" aria-label="شجرة ذرية ${esc(PEO[pid].name)}">${svg}</svg>`;
  }

  /* عرض الجذور داخل الشجرة: حسب الجد الصحابي بدل البطن */
  $('#treeMode').addEventListener('change', e => {
    TR.mode = e.target.value;
    if (TR.mode === 'root' && GF.g) setGF(null);
    drawTree();
  });

  /* لا تُكتب حالة العرض في الرابط: يبقى الرابط نظيفًا، ويُحفظ فقط رابط الأسرة #fam-... عند فتحه */
  function saveHash() {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      if (/^#fam-/.test(location.hash)) return;
      if (location.hash) { try { history.replaceState(null, '', location.pathname + location.search); } catch (err) { /* بيئة مقيّدة */ } }
    }, 150);
  }
  function applyHash() {
    const h = new URLSearchParams(location.hash.slice(1));
    if (![...h.keys()].length) return false;
    const legacy = ['t', 'g', 'e', 'c', 'p', 'f', 'r'].some(k => h.has(k));
    const nz = h.get('z'), nb = h.get('b'), ns = +h.get('s'), nx = h.get('x'), nq = h.get('q');
    if (nz) {
      const ti = AZ.tribes.findIndex(t => t.name === nz);
      if (ti >= 0) {
        azFocus(ti);
        const bi = nb ? D.bellies.bellies.findIndex(x => x.name === nb) : -1;
        if (bi >= 0) setTimeout(() => azBellyFocus(bi), 900);
        setTimeout(() => cmScrollTo($('#azCanvas')), 60);
      }
    }
    if (ns >= 1 && ns <= STAGES8.length) setTimeout(() => opGo8(ns - 1), 60);
    if (nx && byId[nx]) setTimeout(() => openFamLayer(nx), 350);
    if (nq && PEO[nq]) setTimeout(() => openPerson(nq), 350);
    if (h.get('t') === 'root') { TR.mode = 'root'; $('#treeMode').value = 'root'; }
    if (h.get('g') && TR.mode === 'belly') setGF(h.get('g'));
    if (h.get('e') && ['people', 'bellies', 'families', 'records', 'sources'].includes(h.get('e'))) { ENC.sec = h.get('e'); renderEnc(); }
    if (h.get('g') && TR.mode === 'belly' && !h.get('p') && !h.get('f')) {
      const fs = D.fams.filter(f => gkey(f) === GF.g);
      if (fs.length) setList(fs, `من <b>${esc(GF.g)}</b>`);
    }
    if (h.get('c') && D.places.some(p => p.c === h.get('c'))) selectCountry(h.get('c'));
    if (h.get('p') && placeBy[h.get('p')]) selectPlace(h.get('p'), h.get('f') || undefined);
    else if (h.get('f') && byId[h.get('f')]) openFam(h.get('f'));
    if (h.get('r') && ALLREC[h.get('r')]) showRecById(h.get('r'));
    return legacy;
  }
  /* المرحلة الثالثة: ألوان الخريطة الموحّدة، ومسار الأسرة المختارة مع خط أصلها */
  const LS3 = { col: 'layer', route: 'sel' };
  const PRES = p => /حضور/.test(p.sn || '') ? 'presence' : (/محطة/.test(p.sn || '') ? 'history' : 'other');
  const PCOL3 = { presence: '#0e7c86', history: '#3f5f8a', other: '#9aa5a0' };
  const PLAB3 = { presence: 'هناك اليوم', history: 'كانوا هناك قديمًا', other: 'أخرى' };
  function colOf3(p) {
    if (LS3.col === 'basis') { const f = p.fid && byId[p.fid]; return f ? (BCOLL()[EVOf(f.bs).l] || '#a8977a') : '#c9cdca'; }
    if (LS3.col === 'presence') return PCOL3[PRES(p)];
    return LCOL[p.l] || '#888';
  }
  function BCOLL() { const o = {}; Object.entries(BCOL).forEach(([k, c]) => { const l = EVOf(k).l; if (!o[l]) o[l] = c; }); return o; }
  function drawColorLegend3() {
    const items = LS3.col === 'basis'
      ? [...Object.entries(BCOLL()), ['نقطة بلا أسرة', '#c9cdca']]
      : LS3.col === 'presence'
        ? ['presence', 'history', 'other'].map(k => [PLAB3[k], PCOL3[k]])
        : D.layers.map(l => [l.short, l.color]);
    $('#colorlegend').innerHTML = items.map(([l, c]) => `<span><i style="background:${esc(c)}"></i>${esc(l)}</span>`).join('');
  }
  function routeSVG3(f, k) {
    if (!f || LS3.route !== 'sel') return '';
    return routeMarks(f, k);
  }
  /* الخريطة الموحّدة: تجميع المتقارب، ومسارات كل الأسر أو المختارة */
  const LS5 = { clus: true };
  let CLUSTERS = [];
  function routeAllSVG(k) {
    let out = '';
    const place = Object.fromEntries(D.places.filter(q => q.x != null).map(q => [q.p, q]));
    D.fams.forEach(f => {
      if (!f.o || !place[f.o.p]) return;
      const op = place[f.o.p];
      f.s.filter(q => q.k === 'معاصر' && q.x != null).forEach(q => {
        if (Math.hypot(q.x - op.x, q.y - op.y) < 1) return;
        const mx = (op.x + q.x) / 2, my = (op.y + q.y) / 2 - Math.hypot(q.x - op.x, q.y - op.y) * .15;
        out += `<path class="direct" d="M${op.x} ${op.y} Q${mx} ${my} ${q.x} ${q.y}" style="stroke-width:${1.1 * k}px;opacity:.6;stroke-dasharray:${4 * k} ${3 * k}"/>`;
      });
    });
    return out;
  }
  /* أعمدة الزمن: كم نقطة تظهر حتى كل خطوة، مع إبراز الخطوة الحالية */
  function drawTBars() {
    const el = $('#tbars'); if (!el) return;
    // الأعمدة للمؤرخ وحده، فالارتفاع يبيّن النمو الزمني؛ غير المؤرخ يُذكر في التلميح
    const keep = LS.year, dated = [], undated = [];
    for (let y = 0; y <= 15; y++) {
      LS.year = y;
      const vis = D.pts.filter(p => LS.lay.has(p.l) && ptOkNoLay(p));
      dated.push(vis.filter(p => p.c != null).length); undated.push(vis.filter(p => p.c == null).length);
    }
    LS.year = keep;
    const max = Math.max(1, ...dated), cur = Math.min(keep, 15), few = max < 5 && Math.max(...undated) > max;
    const tk = el.nextElementSibling; if (tk && tk.classList.contains('ticks')) tk.hidden = few;
    el.classList.toggle('few', few);
    if (few) { el.innerHTML = '<p>أكثر هذه السجلات بلا تاريخ محدّد في مصادرها، فلا يُرسم لها خط زمني.</p>'; return; }
    el.innerHTML = dated.map((c, y) => `<button type="button" class="tb${y === cur ? ' on' : ''}" data-y="${y}" style="--h:${Math.max(6, Math.round(c / max * 100))}%" aria-label="حتى ${y === 0 ? 'قبل الإسلام' : 'القرن ' + y + ' هـ'}: ${c} نقطة مؤرخة" title="${c} مؤرخة · ${undated[y]} غير مؤرخة"></button>`).join('');
  }
  $('#tbars').addEventListener('click', e => {
    const b = e.target.closest('[data-y]'); if (!b) return;
    tlStop(); LS.year = +b.dataset.y; $('#year').value = LS.year; drawMaps();
  });
  function lsumUpdate(vis) {
    const fams = new Set(vis.map(([p]) => p.fid).filter(Boolean));
    const places = new Set(vis.map(([p]) => p.pp).filter(Boolean));
    $('#lsum').textContent = vis.length ? `${CNT(vis.length, 'نقطة')} · ${CNT(fams.size, 'أسرة')} · ${CNT(places.size, 'موضع')}` : 'لا نقاط بهذه المرشّحات: وسّع الزمن أو العصر أو الطبقات';
    const atDefault = LS.lay.size === D.layers.length && LS.era === 'all' && LS.year >= 15 && LS.yfrom === 0 && LS.undated && LS.src === 'all';
    $('#lreset').disabled = atDefault;
  }
  /* تجميع بحسب المسافة على الشاشة: الفقاعة في موضعها الحقيقي، وتُضمّ إليها المواضع التي تتداخل معها */
  function clusters8(vis, k) {
    const at = new Map();
    vis.forEach(e => { const p = e[0], q = p.x + '|' + p.y2; if (!at.has(q)) at.set(q, { x: p.x, y: p.y2, list: [] }); at.get(q).list.push(e); });
    const rad = n => n === 1 ? 4.2 : Math.min(19, 6.5 + Math.sqrt(n) * 1.15), out = [];
    [...at.values()].sort((a, b) => b.list.length - a.list.length).forEach(c => {
      c.r = c.r0 = rad(c.list.length); c.at = 1;
      let best = null, bd = Infinity;
      out.forEach(o => { const d = Math.hypot(o.x - c.x, o.y - c.y) / k; if (d < Math.max(o.r0 + c.r0, 11) && d < bd) { best = o; bd = d; } });
      if (best) { best.list = best.list.concat(c.list); best.at++; } else out.push(c);
    });
    out.forEach(c => { c.r = rad(c.list.length); });
    /* ما بقي متداخلًا كثيرًا بعد أن كبرت الفقاعات يُضمّ إلى الأكبر */
    const cs = [];
    out.sort((a, b) => b.list.length - a.list.length).forEach(c => {
      const h = cs.find(o => Math.hypot(o.x - c.x, o.y - c.y) < (o.r + c.r) * .8 * k);
      if (h) { h.list = h.list.concat(c.list); h.at += c.at; } else cs.push(c);
    });
    cs.forEach(c => { c.r = rad(c.list.length); });
    return cs;
  }
  /* من يشتركون في موضع واحد يُفرَّقون حوله على الشاشة وحدها، فلا يبتعدون عنه مهما كثروا */
  function fanOut8(vis, k) {
    const at = new Map();
    vis.forEach(([p]) => { const q = p.x + '|' + p.y2; if (!at.has(q)) at.set(q, []); at.get(q).push(p); });
    at.forEach(l => { const gap = Math.min(8, 90 / Math.sqrt(l.length)); l.forEach((p, j) => { const a = j * 2.399963, r = gap * Math.sqrt(j) * k; p.rx = p.x + r * Math.cos(a); p.ry = p.y2 + r * Math.sin(a); }); });
  }
  /* مواضع أزرار التكبير وسطر المساعدة بإحداثيات الخريطة، حتى لا يُكتب تحتها اسم */
  /* يضبط العرض بهوامش على الشاشة، فلا تلتصق نقطة بحافة الخريطة */
  const LAND_TOP = -135;
  function fitPx(pts, bw, bh) {
    const L = 34, R = 34, T = 34, B = 30, w = Math.max(80, bw - L - R), h = Math.max(80, bh - T - B);
    const v = fit(pts, 0, Math.min(200, 58 * w / h), w / h), k = v[2] / w;
    /* اليابسة المرسومة تنتهي شمالًا عند خط، فلا يُفتح العرض على ما فوقه */
    return [v[0] - L * k, Math.max(LAND_TOP, v[1] - T * k), bw * k, bh * k];
  }
  /* قبل اختيار مدينة تكون الخريطة أطول: تُضبط النقاط في الجزء الذي يبقى ظاهرًا بعد الاختيار، وما تحته امتداد لها */
  function fitTop8(pts, bw, bh) {
    if (!$('#sheet .panel').classList.contains('lone')) return fitPx(pts, bw, bh);
    const h = Math.min(bh, (innerWidth >= 900 ? Math.max(260, Math.min(620, innerHeight * .58)) : Math.max(230, Math.min(560, innerHeight * .48))) - $('#sheet .mbar').offsetHeight), v = fitPx(pts, bw, h);
    return [v[0], v[1], v[2], v[2] * bh / bw];
  }
  const topCol8 = list => { const c = {}; list.forEach(([p]) => { const v = colOf3(p); c[v] = (c[v] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0]; };
  const inkOn8 = h => { const v = parseInt(String(h).slice(1), 16); return ((v >> 16) * .299 + ((v >> 8) & 255) * .587 + (v & 255) * .114) > 125 ? '#14211d' : '#fff'; };
  const hit8 = (b, l) => l.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  function paintLayers() {
    const svg = $('#bigSvg'), vis = D.pts.map((p, i) => [p, i]).filter(([p]) => ptOk(p));
    /* القياس بالتخطيط لا بالمربع المرسوم: النافذة تكون مصغّرة أثناء حركة فتحها */
    const bw = svg.clientWidth || 300, bh = svg.clientHeight || 200;
    const main = vis.filter(([p]) => p.x < 700);
    const focus = (main.length ? main : vis.length ? vis : D.pts.map(p => [p])).map(([p]) => [p.x, p.y2]);
    lsumUpdate(vis);
    drawTBars();
    const f = curFam();
    const extra = f && LS3.route === 'sel' ? routePts(f) : [];
    LS8.baseVB = fitPx(focus.concat(extra), bw, bh);
    const vb = viewOf6(LS8.baseVB);
    LS8.lastVB = vb;
    svg.setAttribute('viewBox', vb.map(v => v.toFixed(1)).join(' '));
    const k = vb[2] / bw;
    let html = '';
    if (LS3.route === 'all') html += routeAllSVG(k);
    CLUSTERS = [];
    const clNames = [], placedL = [], solid = [];
    vis.forEach(([p]) => { p.rx = p.x; p.ry = p.y2; });
    const dot = (p, i) => `<circle class="lpt" data-pi="${i}" cx="${p.rx}" cy="${p.ry}" r="${4.2 * k}" fill="${esc(colOf3(p))}" style="stroke-width:${.8 * k}px"><title>${esc(p.n)}</title></circle>`;
    if (LS5.clus) {
      clusters8(vis, k).forEach(c => {
        const list = c.list, r = c.r * k;
        solid.push([c.x - r, c.y - r, c.x + r, c.y + r]);
        clNames.push({ x: c.x, y: c.y, r, t: clusterName8(list, c.at), n: list.length });
        if (list.length === 1) { html += dot(list[0][0], list[0][1]); return; }
        const ci = CLUSTERS.length; CLUSTERS.push(list.map(([, i]) => i));
        const col = topCol8(list), fs = (c.r < 11 ? 10 : 12) * k;
        html += `<g class="cl" data-cl="${ci}" style="cursor:pointer"><circle cx="${c.x}" cy="${c.y}" r="${r}" fill="${esc(col)}" fill-opacity=".92" stroke="#fff" stroke-width="${1.2 * k}"/><text x="${c.x}" y="${c.y + fs * .36}" text-anchor="middle" font-size="${fs}" style="fill:${inkOn8(col)};font-weight:700;stroke:none">${list.length}</text><title>${CNT(list.length, 'سجل')} في هذا الموضع</title></g>`;
      });
    } else {
      fanOut8(vis, k);
      html += vis.map(([p, i]) => dot(p, i)).join('');
    }
    html += routeSVG3(f, k);
    const seenL = new Set();
    const nameHTML = LS5.clus ? clusterNames8(clNames, k, placedL, seenL, solid, vb) : labels6(vis, k, placedL, seenL, vb);
    html += recOverlay6(k) + geoLabels6(k, placedL, solid, seenL, vb) + nameHTML + spiderSVG8(k);
    mapLayer(svg, html);
    $('#ylab').textContent = (LS.yfrom > 0 ? 'من ' + cLabel(LS.yfrom) + ' ' : '') + (LS.year >= 15 ? (LS.yfrom > 0 ? 'إلى الآن' : 'كل العصور') : 'حتى ' + cLabel(LS.year));
    $('#yfromlab').textContent = cLabel(LS.yfrom);
    drawColorLegend3();
  }
  function showClusterOld(ci) {
    const list = CLUSTERS[ci] || [];
    $('#ptcard').innerHTML = `<div class="pc"><div class="pch"><b>${CNT(list.length, 'نقطة')} في هذا الموضع</b></div><div class="pc-sec"><div class="li">${list.map(i => `<button type="button" data-pi="${i}">${esc(D.pts[i].n)}</button>`).join('')}</div></div></div>`;
    $('#ptcard').scrollTop = 0;
  }
  $('#clmode').addEventListener('click', e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    LS5.clus = b.dataset.k === 'on'; $$('#clmode button').forEach(x => x.classList.toggle('on', x === b)); drawMaps();
  });
  $('#bigSvg').addEventListener('click', e => {
    const c = e.target.closest('[data-cl]'); if (c) { showCluster(+c.dataset.cl); }
  });
  $('#colormode').addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    LS3.col = b.dataset.c; $$('#colormode button').forEach(x => x.classList.toggle('on', x === b)); drawMaps();
  });
  $('#routemode').addEventListener('click', e => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    LS3.route = b.dataset.r; $$('#routemode button').forEach(x => x.classList.toggle('on', x === b)); drawMaps();
  });
  $('#libQ').addEventListener('input', e => { libQuery = norm(e.target.value.trim()); applyLib(); });
  /* الشجرة الكاملة (الرسم): الجذر ← القبيلة ← البطن ← الصحابي ← الذرية والأسر ← الفروع والمحطات */
  const TG = { open: new Set(['T']), thr: false, vb: null, tree: null, seq: 0 };
  const GW4 = { root: 230, tribe: 190, belly: 220, person: 240, desc: 240, family: 240, branch: 270 };
  const GH4 = 40, RH4 = 56, CW4 = 310;
  const GCOL4 = { root: '#5b4636', tribe: '#9c4a2f', belly: '#2f6b4f', desc: '#7a4f8f', family: '#3f5f8a', branch: '#0e7c86' };
  const fitT4 = (t, w, px) => { const m = Math.floor((w - 40) / (px || 7.1)); return t.length > m ? t.slice(0, m - 1) + '…' : t; };
  function buildFullTree() {
    const root = { id: 'T', kind: 'root', label: 'الأنصار: الأوس والخزرج', kids: [], parent: null };
    const mk = (parent, kind, label, extra) => {
      const n = Object.assign({ id: kind + ':' + (++TG.seq), kind, label, kids: [], parent }, extra || {});
      parent.kids.push(n); return n;
    };
    const tribeN = {}, bellyN = {}, PN = {}, FN = {};
    const tribeNode = t => tribeN[t] || (tribeN[t] = mk(root, 'tribe', t === 'غير مذكور' ? 'قبيلة غير مذكورة' : t, { gap: t === 'غير مذكور', key: t === 'غير مذكور' ? 'غير مذكور' : t }));
    const bellyNode = (tn, b) => { const k = tn.id + '|' + (b || ''); return bellyN[k] || (bellyN[k] = mk(tn, 'belly', b || 'بطن غير مذكور', { gap: !b })); };
    const famsOf = pid => famIdsOf(PEO[pid]);
    function person(pid, seen) {
      if (PN[pid]) return PN[pid];
      const p = PEO[pid]; seen = seen || new Set(); seen.add(pid);
      const ally = /حليف|حلفاء/.test((p.belly || '') + ' ' + p.name);
      const parent = p.father && PEO[p.father] && !seen.has(p.father) ? person(p.father, seen)
        : bellyNode(ally ? tribeNode('حلفاء الأنصار') : tribeNode(p.tribe || 'غير مذكور'), p.bc || p.belly);
      return (PN[pid] = mk(parent, 'person', p.name, { pid, cat: p.cat }));
    }
    function fam(parent, fid, ancestors) {
      const f = byId[fid]; if (!f) return null;
      const n = mk(parent, 'family', f.n, { fid });
      (D.fams.filter(c => c.par === fid && !ancestors.has(c.id)).forEach(c => fam(n, c.id, new Set([...ancestors, fid]))));
      f.s.forEach(s => mk(n, 'branch', s.p, { sub: s.k === 'معاصر' ? 'حضور معاصر' : s.k === 'أصل' ? 'أصل' : 'محطة تاريخية', cur: s.k === 'معاصر' }));
      return n;
    }
    Object.keys(PEO).forEach(pid => person(pid));
    Object.entries(PEO).forEach(([pid, p]) => {
      (p.desc || []).forEach(u => { if (D.pnames[u]) mk(PN[pid], 'desc', (D.pnames[u][0] || u), { item: u }); });
      const ids = famsOf(pid);
      ids.forEach(fid => { const f = byId[fid]; if (f && (!f.par || !ids.includes(f.par))) fam(PN[pid], fid, new Set()); });
    });
    const attached = new Set();
    Object.keys(PEO).forEach(pid => famsOf(pid).forEach(f => attached.add(f)));
    D.fams.forEach(f => {
      if (f.par || attached.has(f.id)) return;
      fam(bellyNode(tribeNode(f.t || 'غير مذكور'), f.b || ''), f.id, new Set());
    });
    const cnt = n => {
      n.nFam = n.kind === 'family' ? 1 : 0; n.nPers = n.kind === 'person' && !n.gap ? 1 : 0; n.nBadr = n.kind === 'person' && PEO[n.pid] && PEO[n.pid].cat === 'badr' ? 1 : 0;
      n.kids.forEach(k => { cnt(k); n.nFam += k.nFam; n.nPers += k.nPers; n.nBadr += k.nBadr; });
    };
    cnt(root);
    const ORD = { person: 0, desc: 1, branch: 2, family: 3, belly: 0, tribe: 0 };
    const sortK = n => {
      n.kids.sort((a, b) => (a.gap - b.gap) || (ORD[a.kind] - ORD[b.kind]) || ((b.nFam * 3 + b.nPers) - (a.nFam * 3 + a.nPers)) || String(a.label).localeCompare(b.label, 'ar'));
      n.kids.forEach(sortK);
    };
    sortK(root);
    root.kids.forEach(k => TG.open.add(k.id));
    return root;
  }
  function visKids4(n) { if (!TG.open.has(n.id)) return []; return TG.thr ? n.kids.filter(k => k.nFam > 0 || k.kind === 'branch') : n.kids; }
  function layout4() {
    const vis = []; let row = 0;
    const lay = (n, d) => {
      const kids = visKids4(n);
      if (!kids.length) { n._y = row * RH4; row++; }
      else { kids.forEach(k => lay(k, d + 1)); n._y = (kids[0]._y + kids[kids.length - 1]._y) / 2; }
      n._x = -d * CW4; vis.push(n);
    };
    lay(TG.tree, 0);
    return vis;
  }
  function sub4(n) {
    if (n.kind === 'person') { const p = PEO[n.pid]; return [bkOf(p) || CATL[p.cat] || '', p.kids.length ? `أبناء ${p.kids.length}` : '', p.desc.length ? `ذرية ${p.desc.length}` : '', famIdsOf(p).length ? `أسر ${famIdsOf(p).length}` : ''].filter(Boolean).join(' · '); }
    if (n.kind === 'tribe' || n.kind === 'belly' || n.kind === 'root') return [n.nPers ? `${PPL(n.nPers)}` : '', n.nBadr ? `★${n.nBadr} من أهل بدر` : '', n.nFam ? `${CNT(n.nFam, 'أسرة')}` : ''].filter(Boolean).join(' · ');
    if (n.kind === 'family') { const c = n.kids.filter(k => k.kind === 'family').length; return [c ? `${c} فرع` : '', (byId[n.fid] && byId[n.fid].gs) || ''].filter(Boolean).join(' · '); }
    if (n.kind === 'branch') return n.sub;
    if (n.kind === 'desc') return 'سجل ذرية في المكتبة';
    return '';
  }
  function drawGraph4() {
    if (!TG.tree) TG.tree = buildFullTree();
    const vis = layout4();
    const hotSet = new Set();
    for (let x = TG.sel ? findNode4(TG.tree, TG.sel) : null; x; x = x.parent) hotSet.add(x.id);
    const host = $('#tgsvg'), r = host.getBoundingClientRect();
    if (!TG.vb) TG.vb = { x: -r.width + 60, y: -r.height / 2, w: r.width, h: r.height };
    let links = '', nodes = '';
    vis.forEach(n => {
      const W = GW4[n.kind], x0 = n._x - W, col = GCOL4[n.kind] || '#888', has = n.kids.length > 0, open = TG.open.has(n.id);
      visKids4(n).forEach(k => {
        const a = x0, b = n._y, c = k._x, d = k._y;
        links += `<path class="glink${hotSet.has(k.id) ? ' hot' : ''}" d="M${a} ${b}C${a - 60} ${b} ${c + 60} ${d} ${c} ${d}"/>`;
      });
      const label = (n.gap ? 'فراغ: ' : '') + n.label, sub = sub4(n);
      nodes += `<g class="gnode${n.gap ? ' gap' : ''}${hotSet.has(n.id) ? ' hot' : ''}" data-n="${esc(n.id)}" transform="translate(${x0} ${n._y - GH4 / 2})">` +
        `<title>${esc(label)}${sub ? ' — ' + esc(sub) : ''}</title>` +
        `<rect class="gbox" width="${W}" height="${GH4}" rx="10" style="stroke:${n.gap ? 'var(--muted)' : col}"${n.gap ? ' stroke-dasharray="4 3"' : ''}/>` +
        (n.gap ? '' : `<rect x="${W - 6}" width="6" height="${GH4}" rx="3" fill="${col}"/>`) +
        `<text class="gt" x="${W - 14}" y="${sub ? 16 : 25}">${esc(fitT4(label, has ? W - 16 : W))}</text>` +
        (sub ? `<text class="gs" x="${W - 14}" y="32">${esc(fitT4(sub, has ? W - 10 : W + 14, 4.9))}</text>` : '') +
        (has ? `<g class="gtog" data-tog="${esc(n.id)}"><circle cx="13" cy="${GH4 / 2}" r="9.5" fill="${open ? 'var(--surface)' : col}" stroke="${col}" stroke-width="1.5"/><text x="13" y="${GH4 / 2 + 4}" text-anchor="middle" style="fill:${open ? col : '#fff'}">${open ? '−' : '+'}</text></g>` : '') +
        `</g>`;
    });
    host.innerHTML = `<svg viewBox="${TG.vb.x} ${TG.vb.y} ${TG.vb.w} ${TG.vb.h}" xmlns="http://www.w3.org/2000/svg"><g>${links}</g><g>${nodes}</g></svg>`;
  }
  function gSet4() { const s = $('#tgsvg svg'); if (s) s.setAttribute('viewBox', `${TG.vb.x} ${TG.vb.y} ${TG.vb.w} ${TG.vb.h}`); }
  function gFit4(read) {
    const vis = layout4(); if (!vis.length) return;
    const xs = vis.map(n => n._x - GW4[n.kind]), xe = vis.map(n => n._x);
    const x0 = Math.min(...xs) - 30, x1 = Math.max(...xe) + 30;
    const r = $('#tgsvg').getBoundingClientRect();
    // العرض يشمل الشجرة كلها أفقيًا، والمركز على الجذر والقبائل عموديًا؛ الباقي بالتمرير
    const top1 = vis.filter(n => Math.round(-n._x / CW4) <= 1);
    const cy = top1.reduce((s, n) => s + n._y, 0) / top1.length;
    const w = read ? Math.min(x1 - x0, r.width * 1.3) : x1 - x0, h = w * r.height / Math.max(1, r.width);
    TG.vb = { x: x1 - w, y: cy - h / 2, w, h };
    gSet4();
  }
  function gZoom4(f) {
    const nw = Math.min(9000, Math.max(250, TG.vb.w * f)), k = nw / TG.vb.w;
    const px = TG.vb.x + TG.vb.w / 2, py = TG.vb.y + TG.vb.h / 2;
    TG.vb.x = px - (px - TG.vb.x) * k; TG.vb.y = py - (py - TG.vb.y) * k; TG.vb.w = nw; TG.vb.h *= k; gSet4();
  }
  /* المدارات: الأنصار في المركز، والقبيلتان على المدار الأول، والبطون على الثاني، وأسر البطن المختار تدور على الخارجي */
  const ORB = { sel: null, basis: null };
  function orbitRender8() {
    const svg = $('#torb'); if (!svg) return;
    orbGapRender8();
    const BB = D.bellies.bellies;
    const C = 300, R1 = 92, R2 = 196, R3 = 268;
    const pos = (a, r) => [C + r * Math.cos(a * Math.PI / 180), C + r * Math.sin(a * Math.PI / 180)];
    const tribes = [...new Set(BB.map(b => b.tribe))];
    const base = { 'الخزرج': -90, 'الأوس': 90 };
    let html = `<circle cx="${C}" cy="${C}" r="${R2}" class="orb-ring"/><circle cx="${C}" cy="${C}" r="${R3}" class="orb-ring o3"/>`;
    html += `<g class="orb-root"><circle cx="${C}" cy="${C}" r="46"/><text x="${C}" y="${C + 6}" text-anchor="middle">الأنصار</text></g>`;
    tribes.forEach(t => {
      const [x, y] = pos(base[t] ?? 0, R1);
      html += `<g class="orb-node orb-tribe" data-tribe="${esc(t)}"><circle cx="${x}" cy="${y}" r="34"/><text x="${x}" y="${y + 6}" text-anchor="middle">${esc(t)}</text></g>`;
    });
    const spots = [];
    tribes.forEach(t => {
      const list = BB.filter(b => b.tribe === t).sort((a, b) => b.people - a.people);
      list.forEach((b, i) => {
        const span = 150, a0 = (base[t] ?? 0) - span / 2;
        const a = list.length === 1 ? (base[t] ?? 0) : a0 + i * span / (list.length - 1);
        const [x, y] = pos(a, R2);
        const n = D.fams.filter(f => f.b === b.name).length;
        spots.push({ name: b.name, a, x, y, n, r: Math.min(22, 9 + Math.sqrt(n) * 2.2) });
        const cls = ['orb-node', 'orb-belly', n ? '' : 'empty', ORB.sel === b.name ? 'on' : ''].filter(Boolean).join(' ');
        html += `<g class="${cls}" data-belly="${esc(b.name)}"><circle cx="${x}" cy="${y}" r="${Math.min(22, 9 + Math.sqrt(n) * 2.2).toFixed(1)}"/><title>${esc(b.name)} · ${CNT(n, 'أسرة')}</title></g>`;
      });
    });
    const all = ORB.sel ? D.fams.filter(f => f.b === ORB.sel) : [];
    const fams = all.filter(f => !ORB.basis || f.bs === ORB.basis);
    fams.forEach((f, i) => {
      const [x, y] = pos(-90 + i * 360 / fams.length, R3);
      html += `<g class="orb-fam" data-fam="${esc(f.id)}" style="--d:${Math.min(i, 30) * 18}ms;--bc:${esc(BCOL[f.bs] || '#a8977a')}"><circle cx="${x}" cy="${y}" r="8"/><title>${esc(f.n)} · ${esc(f.bs || 'لم يُذكر الأساس')}</title></g>`;
    });
    /* أسماء البطون التي لها أسر: خارج مدارها أو داخله، حيث لا يقع الاسم على دائرة ولا على اسم آخر */
    { const fs = svg.clientWidth && svg.clientWidth < 480 ? 18 : 15, sq = (x, y, r) => [x - r, y - r, x + r, y + r], placed = [], solid = [sq(C, C, 46), ...tribes.map(t => sq(...pos(base[t] ?? 0, R1), 34)), ...fams.map((f, i) => sq(...pos(-90 + i * 360 / fams.length, R3), 9)), ...spots.map(b => sq(b.x, b.y, b.r))];
      spots.filter(b => b.n || b.name === ORB.sel).sort((a, b) => (b.name === ORB.sel) - (a.name === ORB.sel) || b.n - a.n).forEach(b => {
        const w = b.name.length * fs * .5, ux = Math.cos(b.a * Math.PI / 180), uy = Math.sin(b.a * Math.PI / 180);
        const at = [1, -1].flatMap(d => [6, 14, 22, 32, 44, 58].map(g => { const q = b.r + g; return [b.x + d * ux * (q + w / 2 * Math.abs(ux)), b.y + d * uy * (q + fs * .4) + fs * .35]; })).find(([x, y]) => {
          const h = [x - w / 2 - 3, y - fs * .9, x + w / 2 + 3, y + fs * .35];
          return h[0] > 2 && h[2] < 598 && h[1] > 2 && h[3] < 598 && !hit8(h, placed) && !hit8(h, solid) && (placed.push(h), true);
        });
        if (at) { const lx = at[0], ly = at[1] - fs * .35, L = Math.hypot(lx - b.x, ly - b.y), cut = Math.min(L, Math.abs(ly - b.y) > fs ? L - fs * .7 : L - w / 2 - 3);
          if (cut > b.r + 4) html += `<path class="orb-ln" d="M${(b.x + (lx - b.x) * b.r / L).toFixed(1)} ${(b.y + (ly - b.y) * b.r / L).toFixed(1)}L${(b.x + (lx - b.x) * cut / L).toFixed(1)} ${(b.y + (ly - b.y) * cut / L).toFixed(1)}"/>`; }
        if (at) html += `<text class="orb-nm${b.name === ORB.sel ? ' on' : ''}" x="${at[0].toFixed(1)}" y="${at[1].toFixed(1)}" text-anchor="middle" font-size="${fs}">${esc(b.name)}</text>`;
      }); }
    svg.innerHTML = html;
    const cap = $('#torbCap');
    if (!ORB.sel) { cap.innerHTML = '<small class="muted">اضغط بطنًا لتدور أسره على المدار الخارجي. البطون الباهتة لم تصلنا منها أسر بعد.</small>'; return; }
    const bl = BB.find(b => b.name === ORB.sel) || { tribe: '', people: 0 };
    const counts = {};
    all.forEach(f => { const k = f.bs || 'لم يُذكر الأساس'; counts[k] = (counts[k] || 0) + 1; });
    const bars = Object.keys(counts).sort((x, y) => counts[y] - counts[x]).map(k =>
      `<button type="button" class="ob${ORB.basis === k ? ' on' : ''}" data-ob="${esc(k)}" aria-pressed="${ORB.basis === k}"><i style="background:${esc(BCOL[k] || '#a8977a')}"></i>${esc(k)} <small>${counts[k]}</small></button>`).join('');
    cap.innerHTML = `<b>${esc(ORB.sel)}</b> <small class="muted">${esc(bl.tribe)} · ${CNT(all.length, 'أسرة')}</small>`
      + (all.length ? `<div class="obar"><button type="button" class="ob${ORB.basis ? '' : ' on'}" data-ob="" aria-pressed="${!ORB.basis}">كل الأسس <small>${all.length}</small></button>${bars}</div>` : '')
      + (fams.length ? `<div class="li">${fams.map(f => `<button type="button" data-fam="${esc(f.id)}">${esc(f.n)}${f.sub ? ` <small class="muted">· ${esc(f.sub)}</small>` : ''}</button>`).join('')}</div>` : '<small class="muted">لم تصل إلى الأطلس أسرة من هذا البطن بعد.</small>');
  }
  $('#torb').addEventListener('click', e => {
    const f = e.target.closest('[data-fam]'); if (f) { openFamLayer(f.dataset.fam); return; }
    const b = e.target.closest('[data-belly]'); if (b) { const n = b.dataset.belly; ORB.sel = ORB.sel === n ? null : n; orbitRender8(); }
  });
  $('#torbCap').addEventListener('click', e => {
    const f = e.target.closest('[data-fam]'); if (f) { openFamLayer(f.dataset.fam); return; }
    const o = e.target.closest('[data-ob]'); if (o) { ORB.basis = o.dataset.ob || null; orbitRender8(); }
  });
  /* الفجوات ظاهرة: بطون بلا أسر وأسر بلا بطن، ويمكن عرض الأسر بلا بطن بضغطة */
  function orbGapRender8() {
    const BB = D.bellies.bellies;
    const emptyB = BB.filter(b => !D.fams.some(f => f.b === b.name)).length;
    // مطابق لقائمة المراجعة: بلا بطن، أو بطن لا يطابق أي بطن في القائمة (بيت الأنصاري حمص، حربي بن سليمان)
    const bellyNames = new Set(BB.map(b => b.name));
    const noBelly = D.fams.filter(f => !f.b || !bellyNames.has(f.b));
    $('#orbGap').innerHTML = `<span>${CNT(emptyB, 'بطن')} بلا أسر · ${CNT(noBelly.length, 'أسرة')} بلا بطن</span> <button type="button" data-gap="1">عرض الأسر بلا بطن</button>`;
    return noBelly;
  }
  $('#orbGap').addEventListener('click', e => {
    if (!e.target.closest('[data-gap]')) return;
    const list = orbGapRender8();
    $('#torbCap').innerHTML = `<b>أسر لم يُذكر بطنها</b> <small class="muted">${CNT(list.length, 'أسرة')}</small><div class="li">${list.map(f => `<button type="button" class="nob" data-fam="${esc(f.id)}">${esc(f.n)}</button>`).join('')}</div>`;
  });
  function showTreeMode(m) {
    $$('#treeview button').forEach(b => b.classList.toggle('on', b.dataset.v === m));
    $('#tree').hidden = m !== 'list';
    $('#treeNote').hidden = m !== 'list';
    $('#tgraph').hidden = m !== 'graph';
    $('#bring').hidden = m !== 'ring';
    $('#orbit').hidden = m !== 'orbit';
    if (m === 'orbit') orbitRender8();
    if (m === 'ring') bLayout8();
    if (m === 'graph') { if (!TG.tree) TG.tree = buildFullTree(); drawGraph4(); requestAnimationFrame(() => { if (!TG.fitted) { gFit4(true); TG.fitted = true; } }); }
  }
  $('#treeview').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) showTreeMode(b.dataset.v); });
  $('#tgzin').addEventListener('click', () => gZoom4(0.8));
  $('#tgzout').addEventListener('click', () => gZoom4(1.25));
  $('#tgfit').addEventListener('click', () => gFit4());
  $('#tgthr').addEventListener('click', e => { TG.thr = !TG.thr; e.currentTarget.classList.toggle('on', TG.thr); drawGraph4(); gSet4(); });
  $('#tgsvg').addEventListener('click', e => {
    const tg = e.target.closest('[data-tog]');
    if (tg) { const id = tg.dataset.tog; TG.open.has(id) ? TG.open.delete(id) : TG.open.add(id); drawGraph4(); gSet4(); return; }
    const g = e.target.closest('[data-n]'); if (!g) return;
    const n = findNode4(TG.tree, g.dataset.n); if (!n) return;
    TG.sel = n.id; drawGraph4(); gSet4();
    if (n.kind === 'person') openPerson(n.pid);
    else if (n.kind === 'family') familyProfile(n.fid);
    else if (n.kind === 'branch' && n.parent && n.parent.fid) openFam(n.parent.fid);
    else if (n.kind === 'tribe') groupProfile(n.key);
    else if (n.kind === 'belly') groupProfile(`${n.parent.key} · ${n.gap ? 'بلا بطن مسمّى' : n.label}`);
    else { TG.open.has(n.id) ? TG.open.delete(n.id) : TG.open.add(n.id); drawGraph4(); gSet4(); }
  });
  function findNode4(n, id) { if (n.id === id) return n; for (const k of n.kids) { const f = findNode4(k, id); if (f) return f; } return null; }
  (() => {
    let drag = null;
    const host = $('#tgsvg');
    host.addEventListener('pointerdown', e => { if (e.target.closest('[data-n]')) return; drag = { x: e.clientX, y: e.clientY, vx: TG.vb.x, vy: TG.vb.y }; host.setPointerCapture(e.pointerId); });
    host.addEventListener('pointermove', e => {
      if (!drag) return;
      const r = host.getBoundingClientRect(), s = TG.vb.w / Math.max(1, r.width);
      TG.vb.x = drag.vx - (e.clientX - drag.x) * s; TG.vb.y = drag.vy - (e.clientY - drag.y) * s; gSet4();
    });
    host.addEventListener('pointerup', () => { drag = null; });
    host.addEventListener('wheel', e => { e.preventDefault(); gZoom4(e.deltaY > 0 ? 1.12 : 0.89); }, { passive: false });
  })();
  const IDX = Object.fromEntries(D.pts.map((p, i) => [p.id, i]));
  const TYPE_AR2 = { direct: 'صلة مباشرة', indirect: 'صلة غير مباشرة', 'بطن': 'بطن', 'نسب': 'نسب', 'استيطان': 'استيطان' };
  const PID_BY_NAME = Object.fromEntries(Object.entries(D.people || {}).map(([id, x]) => [x.name, id]));
  /* شواهد السجلات وتفاصيلها في ملف D.recs (tools/split_data.py)، يُطلب بعد جاهزية الصفحة أو عند فتح أول سجل */
  const RC = { ok: !D.recs, busy: false, last: null }, RC_FAIL = 'تعذّر تحميل الشواهد، افتح السجل مرة أخرى.';
  function rcLoad(n) {
    if (RC.ok || (RC.busy && !n)) return;
    RC.busy = true;
    fetch(D.recs, n ? { cache: 'reload' } : {}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(M => {
      ALLR.forEach(r => { if (M[r.id]) Object.assign(r, M[r.id]); });
      RC.ok = true; rcDone();
    }).catch(() => {
      if (n < 7) setTimeout(() => rcLoad(n + 1), Math.min(6000, 500 * 1.7 ** n));
      else { RC.busy = false; rcDone(); }
    });
  }
  function rcDone() {
    const g = $('#ptcard'), w = g.querySelector('[data-rcwait]'); if (!w) return;
    if (RC.ok) g.innerHTML = ptHTML(...RC.last); else w.textContent = RC_FAIL;
  }
  function ptHTML(p, idx) {
    RC.last = [p, idx]; if (!RC.ok) rcLoad(0);
    const wait = RC.ok ? '' : `<p class="muted" data-rcwait role="status">تُحمَّل الشواهد…</p>`;
    const m = p.meta || {};
    const rows = [];
    const add = (k, v) => { v = nz(v); if (v) rows.push(`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`); };
    add('الطبقة', LNAME[p.l]); add('الفرع', p.b);
    if (p.fid && byId[p.fid]) add('الأسرة', byId[p.fid].n);
    add('المكان', p.pp || p.p); add('التاريخ', p.dt);
    if (nz(p.fr) || nz(p.to)) add('من ← إلى', `${nz(p.fr) || '—'} ← ${nz(p.to) || '—'}`);
    add('الدلالة', p.sn); if (m.grade && m.grade !== p.sn) add('الدرجة', m.grade); add('التحقق', m.verification); add('السلسلة', m.chain);
    add('سبب الانتقال', m.motive); add('النطاق', m.scale);
    const jn = v => Array.isArray(v) ? v.join('، ') : v;
    add('تاريخ السجل', m.date_text); add('الأحداث', jn(m.events)); add('الحالة', m.status);
    add('أسماء أخرى', jn(m.aliases)); add('البطن في السجل', m.clan); add('دقة الموقع', p.conf);
    const slots = (p.slots || []).filter(s => nz(s[0]) || nz(s[1]));
    const crumbs = slots.filter(([l, v]) => nz(v)).length ? '<div class="crumbs">' + slots.filter(([l, v]) => nz(v)).map(([l, v]) => `<span class="c"><span class="k">${esc(nz(l))}</span>${esc(nz(v))}</span>`).join('<span class="ar">←</span>') + '</div>' : '';
    const ladder = slots.length ? '<div class="pc-sec"><h4>الجذر القديم وخاناته</h4>' + crumbs + slots.map(([l, v, s, q]) => {
      const pid = nz(v) && PID_BY_NAME[nz(v)];
      const val = !nz(v) ? '<span class="gap">فراغ: لم يُذكر في المصادر بعد</span>'
        : pid ? `<button type="button" data-pp="${esc(pid)}">${esc(nz(v))}</button>` : `<span>${esc(nz(v))}</span>`;
      return `<div class="pslot"><span class="sl">${esc(nz(l))}</span>${val}${nz(s) ? `<span class="ss">${esc(nz(s))}</span>` : ''}${nz(q) ? `<details class="ev"><summary>نص الشاهد</summary><blockquote>${esc(nz(q))}</blockquote></details>` : ''}</div>`;
    }).join('') + '</div>' : '';
    const near = p.fid && byId[p.fid] && byId[p.fid].o ? `<div class="pc-sec"><div><b>القريب:</b> ${esc(byId[p.fid].o.p)}</div></div>` : '';
    const origin = p.fid && byId[p.fid] && byId[p.fid].o
      ? `<div class="pc-sec"><h4>سلسلة الأصل</h4><div>الأصل: <b>${esc(byId[p.fid].o.p)}</b>${byId[p.fid].o.l ? ` <small>«تاريخ قبائل الأنصار»، ص ${esc(String(byId[p.fid].o.l))}</small>` : ''}</div></div>` : '';
    const cpid = p.fid && byId[p.fid] && PID_BY_NAME[byId[p.fid].c];
    let ext = '';
    if (cpid && PEO[cpid]) {
      const ss = spreadSet(cpid), pl = PEO[cpid].name.split(' (')[0];
      const others = [...ss.fids].filter(x => x !== p.fid && byId[x]);
      const ctry = new Set(); others.forEach(x => byId[x].s.forEach(s => s.c && ctry.add(s.c)));
      ext = `<div class="pc-sec"><h4>الامتداد</h4><div>${others.length ? `أسر أخرى من ذرية ${esc(pl)}: ${others.length} في ${ctry.size} ${ctry.size === 1 ? 'بلد' : 'بلدان'}` : `لا أسر أخرى من ذرية ${esc(pl)} في الأطلس`}</div><div class="li"><button type="button" data-spread="${esc(cpid)}">انتشار ذرية ${esc(pl)} على الخريطة</button>${others.slice(0, 12).map(x => `<button type="button" data-fam="${esc(x)}">${esc(byId[x].n)}</button>`).join('')}</div></div>`;
    }
    const lin = (p.lin && p.lin.father ? `<div class="pc-sec"><h4>نسبه عند ابن حزم (ص${esc(p.lin.father.page)})</h4><div>أبوه: <b>${esc(p.lin.father.name)}</b></div>${p.lin.father.q ? `<blockquote>${esc(p.lin.father.q)}</blockquote>` : ''}</div>` : '')
      + (p.lin && p.lin.children ? `<div class="pc-sec"><h4>ولده عند ابن حزم (ص${esc(p.lin.children.page)})</h4><div>${esc((p.lin.children.list || []).join('، '))}</div>${p.lin.children.q ? `<blockquote>${esc(p.lin.children.q)}</blockquote>` : ''}</div>` : '');
    const bl = p.bl && p.bl.full ? `<div class="pc-sec"><h4>بطنه في جمهرة ابن حزم</h4><div>${esc(p.bl.full)}</div>${p.bl.q ? `<blockquote>${esc(p.bl.q)}</blockquote>` : ''}</div>` : '';
    const srcs = (p.srcs || []).length ? `<div class="pc-sec"><h4>المصادر والشواهد <span class="cnt">${p.srcs.length}</span></h4>${p.srcs.map(x => `<div class="psrc"><b>${esc(x.b)}</b>${x.p ? ` · ص${esc(x.p)}` : ''}${x.r ? ` <small>(${esc(x.r)})</small>` : ''}${x.s ? `<small>${esc(x.s)}</small>` : ''}${x.q ? `<blockquote>${esc(x.q)}</blockquote>` : ''}</div>`).join('')}</div>` : '';
    const links = (p.adj || []).length ? `<div class="pc-sec"><h4>روابط مسجلة <span class="cnt">${p.adj.length}</span></h4><div class="li">${p.adj.map(([o, ty, nm]) => {
      const lab = `${esc(nm || '')} <small>${esc(TYPE_AR2[ty] || ty)}</small>`;
      return ALLREC[o] ? `<button type="button" data-rid="${esc(o)}">${lab}</button>` : `<span>${lab}</span>`;
    }).join('')}</div></div>` : '';
    const sibs = recSiblings(p);
    const zoomBtn = p.pl !== 0 && p.x != null ? `<div class="pc-sec"><div class="li"><button type="button" data-zoom="${esc(p.id)}">تكبير عليه</button></div></div>` : '';
    const fbb = p.fid && byId[p.fid];
    const rootBtns = fbb ? `<div class="li">${fbb.b ? `<button type="button" data-gbelly="${esc(gkey({ t: fbb.t, b: fbb.b }))}">كل فروع ${esc(fbb.b)}</button>` : ''}${fbb.c ? `<button type="button" data-gcomp="${esc(fbb.c)}">كل فروع الجد ${esc(fbb.c.split(' ').slice(0, 3).join(' '))}</button>` : ''}</div>` : '';
    const sibHTML = (sibs.length || rootBtns) ? `<div class="pc-sec"><h4>من الجذر نفسه <span class="cnt">${sibs.length}</span></h4>${rootBtns}<div class="li">${sibs.slice(0, 40).map(q => `<button type="button" data-rid="${esc(q.id)}">${esc(q.n)}</button>`).join('')}</div></div>` : '';
    const same = D.pts.map((q, i) => [q, i]).filter(([q, i]) => i !== idx && q.x === p.x && q.y2 === p.y2);
    const samePlace = same.length ? `<div class="pc-sec"><h4>في الموضع نفسه <span class="cnt">${same.length}</span></h4><div class="li">${same.slice(0, 40).map(([q, i]) => `<button type="button" data-pi="${i}">${esc(q.n)}</button>`).join('')}</div></div>` : '';
    const cite = nz(p.cite) || nz(p.src);
    return `<div class="pc"><div class="pch"><span><i style="background:${esc(LCOL[p.l] || '#888')}"></i><b>${esc(p.n)}</b></span><span class="muted">${esc(LNAME[p.l] || '')}</span></div>
      <dl class="pkv">${rows.join('')}</dl>${wait}${ladder}${near}${origin}${ext}${lin}${bl}${srcs}${links}${sibHTML}${samePlace}${zoomBtn}
      ${cite ? `<p class="pcite">المصدر: ${esc(cite)}</p>` : '<p class="pcite">لا شاهد مسجّل لهذه النقطة في الأطلس</p>'}
      ${nz(p.q) ? `<details class="ev"><summary>نص الشاهد</summary><blockquote>${esc(nz(p.q).split(' — ')[0])}</blockquote>${nz(p.q).includes(' — ') ? `<p class="muted">${esc(nz(p.q).split(' — ').slice(1).join(' — '))}</p>` : ''}</details>` : ''}</div>`;
  }
  function showPoint(i) {
    $('#ptcard').innerHTML = ptHTML(D.pts[i], i);
    $('#ptcard').scrollTop = 0;
  }
  $('#ptcard').addEventListener('click', e => {
    const pi = e.target.closest('[data-pi]'); if (pi) { showPoint(+pi.dataset.pi); return; }
    const sp = e.target.closest('[data-spread]'); if (sp) { setSpread(sp.dataset.spread); return; }
    const fm = e.target.closest('[data-fam]'); if (fm) { openFam(fm.dataset.fam); return; }
    const gb = e.target.closest('[data-gbelly]'); if (gb) { closeMap(); setGF(gb.dataset.gbelly); VW.show($('#tree')).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); return; }
    const gc = e.target.closest('[data-gcomp]'); if (gc) { closeMap(); TR.mode = 'root'; $('#treeMode').value = 'root'; if (GF.g) setGF(null); drawTree(); VW.show($('#tree')).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); return; }
    const pp = e.target.closest('[data-pp]'); if (pp) openPerson(pp.dataset.pp);
  });
  /* السجلات كلها: المحددة الموقع وغير المحددة، تُفتح بالبطاقة نفسها من الخريطة والموسوعة والبحث والروابط */
  const ALLR = [...D.pts, ...D.urec];
  const ALLREC = Object.fromEntries(ALLR.map(r => [r.id, r]));
  const PIDX = Object.fromEntries(D.pts.map((p, i) => [p.id, i]));
  let CUR_REC = null;
  function showRecById(id) {
    const r = ALLREC[id]; if (!r) return;
    openMap(); setMapMode('layers');
    CUR_REC = r.pl ? id : null;
    if (r.pl) showPoint(PIDX[id]);
    else { $('#ptcard').innerHTML = ptHTML(r, -1); $('#ptcard').scrollTop = 0; }
    drawMaps();
  }
  $('#ptcard').addEventListener('click', e => {
    const rid = e.target.closest('[data-rid]'); if (rid) { showRecById(rid.dataset.rid); }
  });
  function recSiblings(p) {
    return ALLR.filter(q => q.id !== p.id && ((p.fid && q.fid === p.fid) || (!p.fid && p.famn && q.famn === p.famn)));
  }
  /* إغلاق فجوات الواجهة: الطبقة المنفردة، والمناطق، والتكبير، والروابط والتمييز على الخريطة، والأصل، والملفات، والوضع الليلي */
  const LS6 = { z: 1, fx: null, fy: null, box: null, sp: 'manual' };
  const REG6 = [['الحجاز', [36, 19, 43, 27.5]], ['نجد والخليج', [42, 22, 57, 30]], ['اليمن وعُمان', [42, 12, 60, 25]], ['مصر والسودان', [24, 12, 38, 32]],
    ['العراق والشام', [33, 29, 49, 39]], ['المغرب وغرب أفريقيا', [-18, 7, 20, 35]], ['تركيا', [30, 35, 44, 42]]];
  const pxOf = (lo, la) => [(lo + 20) * 8.5, (48 - la) * 10];
  function resetView6() { LS6.z = 1; LS6.fx = null; LS6.fy = null; LS6.box = null; }
  function viewOf6(vb) {
    if (LS6.box) {
      const [x0, y0, x1, y1] = LS6.box, w = Math.max(40, x1 - x0), h = w * vb[3] / vb[2];
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      return [cx - w / 2 - 12, cy - h / 2 - 12, w + 24, h + 24];
    }
    if (LS6.fx == null && LS6.z === 1) return vb;
    const w = vb[2] / LS6.z, h = vb[3] / LS6.z;
    const cx = LS6.fx != null ? LS6.fx : vb[0] + vb[2] / 2, cy = LS6.fy != null ? LS6.fy : vb[1] + vb[3] / 2;
    return [cx - w / 2, cy - h / 2, w, h];
  }
  function drawRegions6() {
    $('#regions').innerHTML = REG6.map(([l], i) => `<button class="chipb" type="button" data-r="${i}">${esc(l)}</button>`).join('') + '<button class="chipb" type="button" data-r="all">كل النقاط</button>';
  }
  $('#regions').addEventListener('click', e => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    resetView6();
    if (b.dataset.r !== 'all') {
      const [lo0, la0, lo1, la1] = REG6[+b.dataset.r][1];
      const [x0, y1] = pxOf(lo0, la0), [x1, y0] = pxOf(lo1, la1);
      LS6.box = [x0, y0, x1, y1];
    }
    drawMaps();
  });
  $('#lzin').addEventListener('click', () => mapZoom(1.6));
  $('#lzout').addEventListener('click', () => mapZoom(1 / 1.6));
  $('#lzfit').addEventListener('click', () => mapFit());
  /* أزرار التكبير فوق الخريطة، في الأوضاع الثلاثة */
  function mapZoom(f) { const r = $('#bigSvg').getBoundingClientRect(); hideTip8();
    const vb = camVB(), to = vb && f > 1 ? zoomAim8(vb, f) : null;
    if (to) camAnimate(vb.slice(), camClamp(to), 320, true, camFull);
    else camZoomAt(r.left + r.width / 2, r.top + r.height / 2, f, true); }
  /* إن كان وسط الشاشة خاليًا والنقاط في طرفها، يقرّب الزر نحو أكثر النقاط، وإلا يبقى الوسط كما هو */
  function zoomAim8(vb, f) {
    const all = LS.mode === 'layers' ? D.pts.filter(ptOk).map(p => [p.x, p.y2]) : D.places.filter(p => p.x != null).map(p => [p.x, p.y]);
    const see = all.filter(([x, y]) => x > vb[0] && x < vb[0] + vb[2] && y > vb[1] && y < vb[1] + vb[3]); if (!see.length) return null;
    const w = vb[2] / f, h = vb[3] / f, cnt = (cx, cy) => see.reduce((n, [x, y]) => n + (Math.abs(x - cx) < w * .42 && Math.abs(y - cy) < h * .42 ? 1 : 0), 0);
    const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2, here = cnt(cx, cy);
    let best = [cx, cy], bn = here;
    new Set(see.map(q => q.join(','))).forEach(q => { const [x, y] = q.split(',').map(Number), n = cnt(x, y); if (n > bn) { bn = n; best = [x, y]; } });
    if (here >= bn * .5) return null;
    return [best[0] - w / 2, best[1] - h / 2, w, h];
  }
  function mapFit() { camFit(); }
  $('#mzIn').addEventListener('click', () => mapZoom(1.6));
  $('#mzOut').addEventListener('click', () => mapZoom(1 / 1.6));
  $('#mzFit').addEventListener('click', mapFit);
  $('#spreadmode').addEventListener('click', e => {
    const b = e.target.closest('[data-sp]'); if (!b) return;
    LS6.sp = b.dataset.sp; $$('#spreadmode button').forEach(x => x.classList.toggle('on', x === b));
  });
  function autoSpreadFor(rec) {
    if (LS6.sp !== 'auto' || !rec || !rec.fid || !byId[rec.fid]) return;
    const cp = PID_BY_NAME[byId[rec.fid].c];
    if (cp && PEO[cp] && (!SPREAD || SPREAD_PID !== cp)) { SPREAD = spreadSet(cp); SPREAD_PID = cp; drawSpreadRow(); }
  }
  function soloLayer(k) {
    LS.lay = new Set([k]);
    drawLayerChips(); drawMaps();
  }
  $('#layerchips').addEventListener('dblclick', e => {
    const b = e.target.closest('[data-l]'); if (!b) return;
    if (LS.lay.size === 1 && LS.lay.has(b.dataset.l)) LS.lay = new Set(D.layers.map(l => l.key));
    else soloLayer(b.dataset.l);
    drawLayerChips(); drawMaps();
  });
  function originsOf(id) {
    const r = ALLREC[id]; if (!r) return [];
    return (r.adj || []).filter(([, ty]) => ty === 'direct' || ty === 'indirect');
  }
  function recOverlay6(k) {
    const r = CUR_REC && ALLREC[CUR_REC];
    if (!r || !r.pl) return '<g id="links"></g><g id="hl"></g>';
    let links = '';
    (r.adj || []).forEach(([o, ty]) => {
      const q = ALLREC[o]; if (!q || !q.pl) return;
      if (ty === 'direct' || ty === 'indirect') {
        const mx = (r.x + q.x) / 2, my = (r.y2 + q.y2) / 2 - Math.hypot(q.x - r.x, q.y2 - r.y2) * .2;
        links += `<path class="direct" d="M${q.x} ${q.y2} Q${mx} ${my} ${r.x} ${r.y2}" style="stroke-width:${1.6 * k}px;opacity:.7"/>`;
      } else {
        links += `<line x1="${r.x}" y1="${r.y2}" x2="${q.x}" y2="${q.y2}" stroke="var(--accent)" stroke-width="${1.2 * k}" stroke-dasharray="${5 * k} ${4 * k}"/>`;
      }
    });
    const hl = `<circle cx="${r.rx ?? r.x}" cy="${r.ry ?? r.y2}" r="${9 * k}" fill="none" stroke="var(--gold)" stroke-width="${2 * k}"/>`;
    return `<g id="links">${links}</g><g id="hl">${hl}</g>`;
  }
  /* الأسماء: يُرسم الاسم إن لم يتقاطع مع اسم سبق رسمه. الترتيب الأصلي هو الأولوية */
  function labels6(vis, k, placed = [], seen = new Set(), vb = null) {
    if (LS6.z < 2 && !LS6.box) return '<g id="labels"></g>';
    const fs = 12 * k, pad = 3 * k, max = LS6.z >= 5 ? 60 : LS6.z >= 3 ? 35 : 20;
    const out = [];
    for (const [p] of vis) {
      if (out.length >= max) break;
      const raw = nz(p.pp) || (p.l === 'L2' ? 'يثرب' : p.n), text = raw.split(/\s*[(·،؛:]/)[0].trim() || raw;
      if (!text || seen.has(text)) continue;
      const w = text.length * fs * 0.62, x = p.x, y = p.y2 - 9 * k;
      const box = [x - w / 2 - pad, y - fs - pad, x + w / 2 + pad, y + pad];
      if (vb && !(box[0] > vb[0] && box[2] < vb[0] + vb[2] && box[1] > vb[1] && box[3] < vb[1] + vb[3])) continue;
      if (hit8(box, placed)) continue;
      placed.push(box); seen.add(text);
      out.push(`<text class="plab" x="${x}" y="${y}" text-anchor="middle" font-size="${fs}" style="stroke-width:${3 * k}px">${esc(text)}</text>`);
    }
    return '<g id="labels">' + out.join('') + '</g>';
  }
  /* أسماء المواضع: الأكبر أولًا، تحت الفقاعة أو فوقها أو بجانبها، ويُترك الاسم الذي لا يجد مكانًا خاليًا */
  function clusterNames8(items, k, placed, seen = new Set(), solid = [], vb = null, max = LS6.z >= 3 ? 40 : LS6.z >= 1.8 ? 24 : 12) {
    const fs = 12 * k, pad = 2 * k;
    const out = [];
    for (const it of items.slice().sort((a, b) => b.n - a.n)) {
      if (out.length >= max) break;
      if (!it.t || seen.has(it.t)) continue;
      const w = it.t.length * fs * 0.56, g = it.r + 3 * k;
      const spot = [[it.x, it.y + g + fs * .8], [it.x, it.y - g], [it.x + g + w / 2, it.y + fs * .35], [it.x - g - w / 2, it.y + fs * .35]].find(([x, y]) => {
        const b = [x - w / 2 - pad, y - fs * .85, x + w / 2 + pad, y + fs * .3];
        return (!vb || (b[0] > vb[0] && b[2] < vb[0] + vb[2] && b[1] > vb[1] && b[3] < vb[1] + vb[3])) && !hit8(b, placed) && !hit8(b, solid);
      });
      if (!spot) continue;
      const [x, y] = spot; placed.push([x - w / 2 - pad, y - fs * .85, x + w / 2 + pad, y + fs * .3]); seen.add(it.t);
      out.push(`<text class="cln" x="${x}" y="${y}" text-anchor="middle" font-size="${fs}" style="fill:var(--ink);paint-order:stroke;stroke:var(--surface);stroke-width:${3 * k}px;pointer-events:none">${esc(it.t)}</text>`);
    }
    return '<g id="clnames">' + out.join('') + '</g>';
  }
  /* أسماء الدول خلفية خافتة، ولا تُرسم فوق فقاعة أو اسم */
  function geoLabels6(k, placed = [], solid = [], seen = new Set(), vb = null, pts = []) {
    const fs = 12 * k, pad = 3 * k;
    /* البلد الذي تقع عليه نقطة من نقاط الأسرة يُرفع اسمه فوقها، فلا يغطيها ولا يختفي */
    const up = g => {
      const hw = g.name.length * fs * 0.3 + pad + 5 * k, q = pts.filter(p => Math.abs(p[0] - g.x) < hw && p[1] > g.y - fs - 5 * k && p[1] < g.y + fs * .35 + 5 * k).sort((a, b) => a[1] - b[1])[0];
      return q ? { ...g, x: q[0], y: q[1] - 11 * k } : g;
    };
    const out = D.geo.map(up).filter(g => {
      const w = g.name.length * fs * 0.6, box = [g.x - w / 2 - pad, g.y - fs, g.x + w / 2 + pad, g.y + fs * .35];
      if (seen.has(g.name) || (vb && !(box[0] > vb[0] && box[2] < vb[0] + vb[2] && box[1] > vb[1] && box[3] < vb[1] + vb[3])) || hit8(box, placed) || hit8(box, solid)) return false;
      placed.push(box); return true;
    });
    return '<g id="geo">' + out.map(g => `<text class="plab gl" x="${g.x}" y="${g.y}" text-anchor="middle" font-size="${fs}" style="stroke-width:${3 * k}px">${esc(g.name)}</text>`).join('') + '</g>';
  }
  function zoomTo6(x, y, z) { resetView6(); LS6.fx = x; LS6.fy = y; LS6.z = z; drawMaps(); }
  $('#ptcard').addEventListener('click', e => {
    const z = e.target.closest('[data-zoom]'); if (z) { const q = ALLREC[z.dataset.zoom]; if (q && q.pl) zoomTo6(q.x, q.y2, 4); return; }
  });
  $('#bigSvg').addEventListener('click', e => { /* النقر على العنقود يعرض قائمته ويتيح الأزرار أدناه */ });
  function showCluster(ci) {
    const list = CLUSTERS[ci] || [];
    const cx = list.reduce((s, i) => s + D.pts[i].x, 0) / list.length, cy = list.reduce((s, i) => s + D.pts[i].y2, 0) / list.length;
    SPIDER6 = { x: cx, y: cy, list, on: false };
    $('#ptcard').innerHTML = `<div class="pc"><div class="pch"><b>${CNT(list.length, 'نقطة')} في هذا الموضع</b></div><div class="pc-sec"><div class="li"><button type="button" id="cityzoom" data-cz="${cx},${cy}">تكبير على الموضع</button><button type="button" id="cityfan" data-cf="${cx},${cy}">تفريد النقاط على الخريطة</button></div></div><div class="pc-sec"><div class="li">${list.map(i => `<button type="button" data-pi="${i}">${esc(D.pts[i].n)}</button>`).join('')}</div></div></div>`;
    $('#ptcard').scrollTop = 0;
  }
  $('#ptcard').addEventListener('click', e => {
    const pf = e.target.closest('#pickfam');
    if (pf) {
      const f = byId[pf.dataset.fid]; if (!f) return;
      const s = f.s.find(x => x.k === 'معاصر') || f.s[0];
      if (s && placeBy[key(s.b, s.c)]) selectPlace(key(s.b, s.c), f.id); else setList([f], 'من النقطة', f.id);
      return;
    }
    const cz = e.target.closest('#cityzoom'), cf = e.target.closest('#cityfan');
    if (cz) { const [x, y] = cz.dataset.cz.split(',').map(Number); if (SPIDER6) SPIDER6.on = false; zoomTo6(x, y, 3); return; }
    if (cf) { const [x, y] = cf.dataset.cf.split(',').map(Number); if (SPIDER6) SPIDER6.on = true; LS5.clus = false; $$('#clmode button').forEach(b => b.classList.toggle('on', b.dataset.k === 'off')); zoomTo6(x, y, 3); return; }
  });
  // الروابط المرئية تُمرَّر إلى الخريطة عند فتح السجل
  const _showPointOld = showPoint;
  showPoint = function (i) {
    CUR_REC = D.pts[i] ? D.pts[i].id : null; _showPointOld(i); autoSpreadFor(D.pts[i]);
    const fid = D.pts[i] && D.pts[i].fid;
    if (fid && byId[fid]) $('#ptcard').insertAdjacentHTML('beforeend', `<div class="pc-sec"><button type="button" class="chipb" id="pickfam" data-fid="${esc(fid)}">مسار هذه الأسرة على الخريطة</button></div>`);
    if (!$('#sheet').hidden) drawMaps();
  };
  function familyProfile(fid) {
    const f = byId[fid]; if (!f) return;
    const kids = D.fams.filter(c => c.par === fid);
    const st = f.s.map(s => `<span>${esc(s.p)} <small>${s.k === 'معاصر' ? 'حضور معاصر' : s.k === 'أصل' ? 'أصل' : 'محطة تاريخية'}</small></span>`).join('');
    openDialog(f.n, `<div class="pd-sec"><small>${esc(f.gs || '')}</small></div>` +
      (kids.length ? `<div class="pd-sec"><h4>فروعه المسجلة (${kids.length})</h4><div class="li">${kids.map(k => `<button type="button" data-fam="${esc(k.id)}">${esc(k.n)}</button>`).join('')}</div></div>` : '') +
      `<div class="pd-sec"><h4>مواضعه</h4><div class="li">${st || '<small>لا مواضع منصوصة</small>'}</div></div>` +
      ((D.acts && D.acts[fid]) ? `<div class="pd-sec"><h4>الأعمال والمناصب (${D.acts[fid].length})</h4>${D.acts[fid].map(a => `<div class="actrow"><b>${esc(a.c)}</b> ${esc(a.t)} <small>${a.p ? esc(a.p) + ' · ' : ''}«تاريخ قبائل الأنصار»، ص ${esc(a.l)}</small></div>`).join('')}</div>` : '') +
      ((D.moves && D.moves[fid]) ? `<div class="pd-sec"><h4>الحركة من المدينة</h4>${D.moves[fid].map(m => `<div class="actrow">من ${esc(m.f)} إلى ${esc(m.t)} <small>${esc(m.d)} · ${esc(m.c)} · ${m.l ? `«تاريخ قبائل الأنصار»، ص ${esc(m.l)}` : 'رواية الأسرة'}</small></div>`).join('')}${((D.mtypes && D.mtypes[fid]) || []).map(x => `<div class="actrow"><b>حكم المحرّر وفق المعيار 21: ${esc(x.n)}</b> <small>${esc(x.m)} · ${esc(x.d)} · ${esc(x.e)}</small></div>`).join('')}</div>` : '') +
      `<div class="pd-sec"><div class="li"><button type="button" id="tmap" data-tmap="${esc(fid)}">أسرها على الخريطة</button><button type="button" data-fam="${esc(fid)}">فتح البطاقة</button></div></div>`);
  }
  function bellyPeople4(tribe, belly, anyBelly) {
    return Object.entries(PEO).filter(([, x]) => x.cat !== 'group' && (x.tribe || 'غير مذكور') === tribe && (anyBelly || (x.bc || '') === (belly || '')));
  }
  function famKidsLine4(f) {
    const kids = D.fams.filter(c => c.par === f.id);
    return kids.length ? `${kids.length} فرع: ${kids.slice(0, 3).map(k => k.n).join('، ')}${kids.length > 3 ? '…' : ''}` : '';
  }
  function groupProfile(key) {
    const [t, b0] = key.split(' · ');
    const b = b0 === 'بلا بطن مسمّى' ? '' : b0;
    const list = famSort8(D.fams.filter(f => gkey(f) === key));
    const ps = bellyPeople4(t, b, b0 === undefined);
    openDialog(b0 || t, `<div class="pd-sec"><small>${esc(t)} · ${CNT(list.length, 'أسرة')} · ${PPL(ps.length)}</small></div>` +
      (ps.length ? `<div class="pd-sec"><h4>الصحابة والأعلام</h4><div class="li">${ps.map(([id, x]) => `<button type="button" data-pp="${esc(id)}">${esc(x.name.split(' (')[0])}</button>`).join('')}</div></div>` : '') +
      `<div class="pd-sec"><h4>الأسر</h4><div class="li">${list.map(f => `<button type="button" data-fam="${esc(f.id)}">${esc(f.n)}</button>`).join('')}</div></div>` +
      `<div class="pd-sec"><div class="li"><button type="button" data-gk2="${esc(key)}">إظهار البطن في الشجرة</button></div></div>`);
  }
  /* السردية: سبعة فصول، والنص المنقول بلفظه في إطار مع رابطه */
  const NARR8_N = t => t.replace(/\{\{F\}\}/g, D.fams.length).replace(/\{\{C\}\}/g, new Set(D.fams.flatMap(f => f.s.filter(s => s.k === 'معاصر').map(s => s.c))).size);
  const NARR8_HTML = NARR8_N("<nav class=\"nr-tl\" aria-label=\"فصول القصة\"><button type=\"button\" data-nrch=\"0\"><i></i><b>1</b><small>قبل <br>الإسلام</small><span>الوصول</span></button><button type=\"button\" data-nrch=\"1\"><i></i><b>2</b><small>قبل <br>الهجرة</small><span>البيعة</span></button><button type=\"button\" data-nrch=\"2\"><i></i><b>3</b><small>1هـ</small><span>النصرة</span></button><button type=\"button\" data-nrch=\"3\"><i></i><b>4</b><small>15–52هـ</small><span>الخروج</span></button><button type=\"button\" data-nrch=\"4\"><i></i><b>5</b><small>63هـ</small><span>الحرّة</span></button><button type=\"button\" data-nrch=\"5\"><i></i><b>6</b><small>ق2–13هـ</small><span>الانتشار</span></button><button type=\"button\" data-nrch=\"6\"><i></i><b>7</b><small>اليوم</small><span>الأثر</span></button></nav><div class=\"pd-sec nr-hero\"><p class=\"nr-kicker\">القصة كاملة</p><h4 class=\"nr-title\"><span class=\"nr-ta\">الأنصار:</span> من يثرب إلى العالم</h4><p class=\"nr-sub\">من هم الأنصار؟ ولماذا تفرقوا في البلدان؟</p><p>القصة كاملة في سبعة فصول، ومع كل فصل مصادره.</p></div><section class=\"pd-sec nr-ch\" id=\"nr-ch0\" data-nrch=\"0\"><p class=\"nr-n\">الفصل 1 · قبل الإسلام</p><h4>الوصول</h4><p class=\"nr-lead\">الأوس والخزرج، قبيلتان من الأزد، خرجتا من اليمن واستقرتا في يثرب.</p><p>الأوس والخزرج أخوان، أبوهما حارثة بن ثعلبة من الأزد، وأمهما قَيلة، ولذلك يُقال لذريتهما: أبناء قيلة. وتذكر الأخبار أن الأزد تفرقوا من اليمن بعد سيل العرم، فنزل الأوس والخزرج يثرب.</p><p>كانت أرض يثرب ونخلها في أيدي اليهود، وعاش الأوس والخزرج أول أمرهم في ضيق. ثم استعانوا بأبي جبيلة، ملك غسان في الشام، فجاء وقتل رؤساء من اليهود، وصارت الغلبة للأوس والخزرج، وسكنوا من يثرب حيث شاؤوا.</p><p>ثم وقعت بين القبيلتين حروب، آخرها يوم بُعاث، وقُتل فيه كثير من ساداتهم. وجاءهم الإسلام وقد سئموا الحرب. قالت عائشة رضي الله عنها: «كان يوم بعاث يومًا قدّمه الله لرسوله ﷺ».</p><p class=\"nr-src\"><small>المصادر: ابن حزم، جمهرة أنساب العرب، ص332 (الشاملة 9793/329) · ابن خلدون، ج2 ص343–347 (الشاملة 12320/1146–1150) · صحيح البخاري: 3777 (الشاملة 1681/5728).</small></p><div class=\"nr-go\"><span>في الأطلس</span><button type=\"button\" class=\"nr-gobtn\" data-nrgo=\"az\">القبيلتان وبطونهما</button></div></section><section class=\"pd-sec nr-ch\" id=\"nr-ch1\" data-nrch=\"1\"><p class=\"nr-n\">الفصل 2 · قبل الهجرة</p><h4>البيعة</h4><p class=\"nr-lead\">بايعوا النبي ﷺ في العقبة الأولى والعقبة الثانية، ودعوه للهجرة إليهم.</p><p>في موسم الحج لقي النبي ﷺ ستة من الخزرج عند العقبة، فدعاهم إلى الإسلام فآمنوا. ورجعوا إلى يثرب يخبرون قومهم، حتى لم تبقَ دار من دور الأنصار إلا وفيها ذكر النبي ﷺ.</p><p><b>العقبة الأولى:</b> في العام التالي جاء اثنا عشر رجلًا فبايعوه. وأرسل معهم مصعب بن عمير يقرئهم القرآن ويعلّمهم الإسلام.</p><p><b>العقبة الثانية:</b> ثم جاء ثلاثة وسبعون رجلًا وامرأتان، هما نسيبة بنت كعب وأسماء بنت عمرو. خرجوا إلى العقبة سرًّا بعد ثلث الليل، فقال لهم النبي ﷺ: «أبايعكم على أن تمنعوني مما تمنعون منه نساءكم وأبناءكم». فبايعوه.</p><p>وسأله أبو الهيثم بن التيهان: إذا نصرك الله، هل ترجع إلى قومك وتتركنا؟ فقال: «أنا منكم وأنتم مني، أحارب من حاربتم، وأسالم من سالمتم».</p><p class=\"nr-src\"><small>المصادر: ابن هشام، السيرة النبوية، ج1 ص428–434 و441–442 و454 (الشاملة 23833/451–457 و464–465 و477).</small></p><div class=\"nr-go\"><span>في الأطلس</span><button type=\"button\" class=\"nr-gobtn\" data-nrgo=\"sky\">سماء الصحابة: شهود العقبتين وبدر</button></div></section><section class=\"pd-sec nr-ch\" id=\"nr-ch2\" data-nrch=\"2\"><p class=\"nr-n\">الفصل 3 · 1هـ</p><h4>النصرة</h4><p class=\"nr-lead\">استقبلوا رسول الله ﷺ، وآووا المهاجرين، وأشركوهم في ثمر نخلهم، فسمّاهم الله «الأنصار».</p><p><b>الاستقبال:</b> كان المسلمون في المدينة يخرجون كل صباح إلى الحرّة ينتظرون النبي ﷺ، ولا يرجعون حتى يشتد الحر. ورجعوا يومًا بعد انتظار طويل، فرآه رجل من اليهود مقبلًا مع أصحابه، فنادى: «يا معاشر العرب، هذا جدكم الذي تنتظرون»، أي: حظكم. فخرجوا إليه واستقبلوه، ونزل في بني عمرو بن عوف.</p><p><b>المؤاخاة:</b> آخى النبي ﷺ بين المهاجرين والأنصار. ومنهم سعد بن الربيع، عرض على أخيه عبد الرحمن بن عوف نصف ماله. فدعا له عبد الرحمن بالبركة، وسأل عن السوق ليعمل بيده.</p><p><b>النخل:</b> طلب الأنصار أن يُقسم نخلهم بينهم وبين المهاجرين، فقال النبي ﷺ: «لا». فاتفقوا على أن يكفيهم المهاجرون العمل في النخل، ويشاركوهم في التمر.</p><p><b>الاسم:</b> سُئل أنس بن مالك عن اسم الأنصار: أكنتم تسمّون به، أم سمّاكم الله؟ فقال: «بل سمّانا الله».</p><p class=\"nr-src\"><small>المصادر: صحيح البخاري: 3906 (الشاملة 1681/5900) · 3780 (1681/5733) · 3782 (1681/5735) · 3776 (1681/5727).</small></p><div class=\"nr-go\"><span>في الأطلس</span><button type=\"button\" class=\"nr-gobtn\" data-nrgo=\"texts\">الأنصار في القرآن والحديث</button></div></section><section class=\"pd-sec nr-ch\" id=\"nr-ch3\" data-nrch=\"3\"><p class=\"nr-n\">الفصل 4 · 15–52هـ</p><h4>الخروج من المدينة</h4><p class=\"nr-lead\">خرج كثير منهم مع الفتوحات للجهاد والتعليم والقضاء والولاية، واستقروا في الشام والعراق ومصر.</p><p>سكن كثير من الأنصار الشام والعراق بعد الفتح، ونزل بعضهم مصر.</p><p><b>في الشام:</b> من أشهر من سكن الشام منهم: معاذ بن جبل، الذي سكن فلسطين. وعبادة بن الصامت، الذي أقام في حمص، ثم انتقل إلى فلسطين، وكان أول من ولي قضاءها. وأبو الدرداء، الذي سكن دمشق.</p><p><b>في العراق:</b> ممن سكن العراق منهم: قرظة بن كعب، الذي أرسله عمر بن الخطاب في عشرة من الأنصار ليعلّموا الناس، فسكنوا الكوفة.</p><p><b>في مصر:</b> ممن نزل مصر منهم: مسلمة بن مخلد، الذي ولي مصر في خلافة معاوية بن أبي سفيان.</p><p>ومات العديد منهم بعيدًا عن المدينة، مثل سيد الخزرج سعد بن عبادة، خرج إلى الشام ومات بحوران نحو عام 15هـ، وأبي أيوب الأنصاري، الذي مات في غزو القسطنطينية عام 52هـ، ودُفن عند أسوارها.</p><p class=\"nr-src\"><small>المصادر: الإصابة، ج3 ص507 (الشاملة 9767/1738) · أسد الغابة، ج3 ص159 (1110/1416) · ابن سعد، الطبقات الكبرى، ج3 ص370 و463 (1686/1048 و1141) وج6 ص95 (1686/2027) · الإصابة، ج5 ص328–329 (9767/2710–2711) · ابن حزم، جمهرة أنساب العرب، ص366 (9793/363).</small></p><div class=\"nr-go\"><span>في الأطلس</span><button type=\"button\" class=\"nr-gobtn\" data-nrgo=\"place:حمص\">حمص</button><button type=\"button\" class=\"nr-gobtn\" data-nrgo=\"place:دمشق\">دمشق</button><button type=\"button\" class=\"nr-gobtn\" data-nrgo=\"place:فلسطين\">فلسطين</button></div></section><section class=\"pd-sec nr-ch\" id=\"nr-ch4\" data-nrch=\"4\"><p class=\"nr-n\">الفصل 5 · 63هـ</p><h4>وقعة الحرّة</h4><p class=\"nr-lead\">قاتلوا جيش يزيد بن معاوية وانهزموا، ثم خرج كثير منهم بعد انكسار المدينة وتفرقوا.</p><p>خلع أهل المدينة بيعة يزيد بن معاوية، وجعلوا على الأنصار عبد الله بن حنظلة. فأرسل إليهم يزيد جيشًا من الشام يقوده مسلم بن عقبة.</p><p>التقوا عند الحرّة، وقاتل أهل المدينة قتالًا شديدًا. ثم دخل جيش الشام المدينة من خلفهم، فانهزموا. وقدّم عبد الله بن حنظلة أبناءه الثمانية للقتال واحدًا بعد واحد حتى قُتلوا، ثم قاتل حتى قُتل.</p><p>عدّ خليفة بن خياط قتلى الأنصار 173 رجلًا، وعدّ غيره أكثر من ذلك. وأباح مسلم بن عقبة المدينة ثلاثة أيام.</p><p>وكان من الأنصار من خرج قبل الحرّة للجهاد والتعليم، ثم زاد تفرقهم بعدها. قال ابن خلدون: «وافترقت قبائل المهاجرين والأنصار في قاصية الثغور بالعراق والشام والأندلس وإفريقية والمغرب».</p><p class=\"nr-src\"><small>المصادر: تاريخ خليفة بن خياط، ص237–250 (الشاملة 6615/189–202) · السمهودي، وفاء الوفاء، ج1 ص104–108 (23695/100–104) · ابن خلدون، ج2 ص353 (12320/1156).</small></p><div class=\"nr-go\"><span>في الأطلس</span><button type=\"button\" class=\"nr-gobtn\" data-nrgo=\"sky\">بطون الأنصار في سماء الصحابة</button></div></section><section class=\"pd-sec nr-ch\" id=\"nr-ch5\" data-nrch=\"5\"><p class=\"nr-n\">الفصل 6 · ق2–13هـ</p><h4>الانتشار</h4><p class=\"nr-lead\">خرجت معظم أسرهم من المدينة، وتفرقوا في بلدان كثيرة.</p><p><b>في الأندلس:</b> صار الأنصار من أكثر القبائل عددًا. قال ابن سعيد المغربي: «والعجب أنك تعدم هذا النسب بالمدينة، وتجد منه بالأندلس في أكثر بلدانها ما يشذ عن العدد كثرة». وذكر أن رجلًا سأل عن هذا النسب في المدينة، فلم يجد إلا شيخًا من الخزرج وعجوزًا من الأوس.</p><p>وإلى قيس بن سعد بن عبادة ينتسب بنو الأحمر، سلاطين غرناطة، وهم آخر ملوك المسلمين في الأندلس.</p><p><b>في البلدان الأخرى:</b> تفرقت أسرهم بين المغرب ومصر والشام والعراق وفارس والسودان واليمن ونجد. وهذا الأطلس يجمع ما عُرف من أسر الأنصار في العالم العربي والإسلامي، من المصادر التراثية والوثائق التاريخية وروايات أهل العلم والنسب، ويبيّن لكل أسرة دليلها: وثيقة، أو مصدر مدوّن، أو رواية متوارثة.</p><p class=\"nr-src\"><small>المصادر: المقّري، نفح الطيب، ج1 ص294 (الشاملة 1002/313) · سجل الأسر في الأطلس.</small></p><div class=\"nr-go\"><span>في الأطلس</span><button type=\"button\" class=\"nr-gobtn\" data-nrgo=\"place:قرطبة\">قرطبة</button><button type=\"button\" class=\"nr-gobtn\" data-nrgo=\"place:إشبيلية\">إشبيلية</button></div></section><section class=\"pd-sec nr-ch\" id=\"nr-ch6\" data-nrch=\"6\"><p class=\"nr-n\">الفصل 7 · اليوم</p><h4>الأثر</h4><p class=\"nr-lead\">{{F}} أسرة في {{C}} دولة ينتسبون إلى الأنصار، ولكل أسرة دليلها: وثيقة، أو كتاب، أو رواية متوارثة.</p><p><b>وصية النبي ﷺ:</b> في آخر مرة صعد فيها المنبر قال: «أوصيكم بالأنصار، فإنهم كرشي وعيبتي، وقد قضوا الذي عليهم وبقي الذي لهم، فاقبلوا من محسنهم وتجاوزوا عن مسيئهم». وكرشي وعيبتي، أي: خاصتي وموضع سري.</p><p>وقال أيضًا: «فإن الناس يكثرون، وتقل الأنصار حتى يكونوا كالملح في الطعام».</p><p><b>أسرهم اليوم:</b> بقيت أسر تنتسب إليهم في بلدان كثيرة، منها أسر في المدينة نفسها. وقد جمع الأطلس {{F}} أسرة في {{C}} دولة، وبيّن دليل كل أسرة. ابحث عن أسرتك، وإن لم تجدها فأضفها.</p><p class=\"nr-src\"><small>المصادر: صحيح البخاري: 3799 (الشاملة 1681/5760) · 3800 (1681/5761).</small></p><div class=\"nr-go\"><span>في الأطلس</span><button type=\"button\" class=\"nr-gobtn\" data-nrgo=\"fam:barakat\">بيت الأنصاري (الزرندي سابقًا)</button><button type=\"button\" class=\"nr-gobtn\" data-nrgo=\"place:المدينة المنورة\">الأسر في المدينة اليوم</button></div></section>");
  const ENTRY = {
    about: ['نبذة عن الأطلس', () => `
      <div class="pd-sec"><p>الأنصار أهل المدينة من الأوس والخزرج، الذين آووا رسول الله ﷺ وأصحابه المهاجرين ونصروهم، فسُمّوا بهذا الاسم. قال تعالى: «وَالَّذِينَ تَبَوَّءُوا الدَّارَ وَالْإِيمَانَ مِن قَبْلِهِمْ»، وقال: «وَالسَّابِقُونَ الْأَوَّلُونَ مِنَ الْمُهَاجِرِينَ وَالْأَنصَارِ».</p>
      <p>وفي السنة قال ﷺ: «آيَةُ الإِيمَانِ حُبُّ الأَنْصَارِ، وَآيَةُ النِّفَاقِ بُغْضُ الأَنْصَارِ» (صحيح البخاري، رقم 17). ويُروى عنه: «الأَنْصَارُ شِعَارٌ، وَالنَّاسُ دِثَارٌ» (صحيح البخاري، رقم 4330).</p>
      <p>هذا الأطلس يتتبعهم بعد المدينة: كيف تفرّقت بطونهم، وأين استقرت أسرهم، وإلى من تنتسب. وفي بطاقة كل أسرة دليل نسبها ونوعه.</p>
      <p>نسأل الله أن يجعل هذا العمل سببًا لصلة الرحم ومعرفة الأنساب على وجهها.</p></div>
      <div class="pd-sec"><small>أرقام الأطلس: ${D.stats.fams} أسرة، و${D.stats.places} موضعًا، و${D.stats.studies} كتابًا ودراسة.</small></div>`],
    narrative: ['القصة كاملة: من يثرب إلى العالم', () => NARR8_HTML],
    texts: ['الأنصار في الوحيين', () => {
      const W = D.wahy;
      const ayah = a => `﴿${esc(a.text)}﴾ <small>(${a.s}:${a.a})</small>`;
      const hadithRow = h => `<details class="wh"><summary><b>${esc(h.cn)}</b> <small>رقم ${esc(String(h.no))}</small></summary><p>${esc(h.text)}</p><small class="src">المصدر: ${esc(h.cn)} · رقم ${esc(String(h.no))}</small><small class="grade">${esc(h.status)}</small></details>`;
      return `
      <div class="pd-sec"><h4>في القرآن الكريم</h4>
        ${W.quran.lexical.map(a => `<p class="qr">${ayah(a)}</p>`).join('')}
        <h4>آيات يُفسّرها المفسّرون بالأنصار (تفسيرًا لا لفظًا)</h4>
        ${W.quran.tafsir.map(a => `<p class="qr">${ayah(a)}<br><small>${esc(a.note)}</small></p>`).join('')}</div>
      <div class="pd-sec"><h4>فضائل الأنصار في الحديث (${D.virtues.filter(v => v.cat === 'فضل').length} حديثًا صريحًا)</h4>
        <small>صُنّفت الأحاديث بقراءة مباشرة لنصوص المرشحين. «فضل» قول أو نص يُثني على الأنصار، و«قصة» واقعة فيها ثناء لا قول صريح فيه.</small>
        ${D.virtues.filter(v => v.cat === 'فضل').map(v => `<details class="wh"><summary><b>${esc(v.cn)}</b> <small>رقم ${esc(String(v.no))}</small></summary><p>${esc(v.text)}</p><small>${esc(v.status)}${v.note ? ' · ' + esc(v.note) : ''}</small></details>`).join('')}
        <h4>قصص فيها ثناء على الأنصار</h4>
        ${D.virtues.filter(v => v.cat === 'قصة').map(v => `<details class="wh"><summary><b>${esc(v.cn)}</b> <small>رقم ${esc(String(v.no))}</small></summary><p>${esc(v.text)}</p><small>${esc(v.status)}</small></details>`).join('')}</div>
      <div class="pd-sec"><h4>أبرز ما ورد في الحديث</h4>
        ${W.featured.map(f => `<div class="actrow"><b>${esc(f.phrase)}</b>${f.hits.map(hadithRow).join('')}</div>`).join('')}</div>
      <div class="pd-sec"><h4>بطون الأوس والخزرج في الوحيين</h4>
        <select id="wbel" class="wq">${D.bellies.bellies.map(x => `<option value="${esc(x.name)}">${esc(x.tribe)} · ${esc(x.name)} (${x.people})</option>`).join('')}</select>
        <input id="wbq" type="search" placeholder="تصفية نصوص البطن بكلمة" class="wq">
        <small id="wbcount" class="cnt"></small>
        <div id="wbres"></div></div>
      <div class="pd-sec"><h4>بحث في النصوص</h4>
        <div class="mseg" id="wsrc" role="group" aria-label="نوع النص"><button type="button" data-ws="all" class="on">الكل</button><button type="button" data-ws="quran">القرآن</button><button type="button" data-ws="hadith">الحديث</button></div>
        <input id="wq" type="search" placeholder="ابحث بكلمة من النص أو اسم الكتاب" class="wq">
        <small id="wcount" class="cnt"></small>
        <div id="wres"></div></div>
      <div class="pd-sec"><small>تُراجع أرقام الآيات والأحاديث في نسخة معتمدة قبل الاستشهاد بها خارج الأطلس. الترقيم وفق النسخة الإلكترونية المرجعية المستخدمة في إعداد الأطلس. درجة أحاديث أبي داود من الألباني، ودرجة النسائي وابن ماجه والترمذي عند غياب حكمه من دار السلام، من مجموعة مفتوحة الرخصة (MIT)، ولم تُراجع على المصادر الأصلية بعد.</small></div>`;
    }],
  };
  const wnorm = s => String(s || '').normalize('NFKC').replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x660).replace(/[\u064B-\u065F\u0670\u0640\u0610-\u061A\u06D6-\u06ED]/g, '').replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ی/g, 'ي').replace(/ک/g, 'ك').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  function hrow8(h) { return hadithCard8({ cn: h.cn, no: h.no, text: htext(h), status: h.status, note: '' }, (D.bexpl || {})[h.c + ':' + h.no] || 'شرح لم يُكتب بعد.'); }
  function bellyShow() {
    const BB = D.bellies, k = $('#wbel').value;
    const bl = BB.bellies.find(x => x.name === k);
    const cur = BB.curated.filter(c => c.belly === k);
    const q = wnorm($('#wbq').value);
    const hs = bl ? bl.hadith.filter(h => !q || wnorm(h.text || '').includes(q)) : [];
    const curHTML = cur.map(c => `<div class="actrow"><b>${c.kind === 'قرآن' ? 'القرآن' : 'الحديث'} · ${esc(c.ref)}</b>${c.kind === 'قرآن' ? `<p>﴿${esc(c.text)}﴾</p>` : `<p>${esc(c.text)}</p>`}<small>${esc(c.note)}. ${esc(c.basis)}.</small></div>`).join('');
    $('#wbres').innerHTML = (curHTML || '') + (hs.length ? hs.slice(0, 40).map(hrow8).join('') : '<p class="muted">لا نص في الكتب الستة بهذا الاسم</p>');
    $('#wbcount').textContent = `${hs.length} حديثًا` + (hs.length > 40 ? ' (يُعرض أول 40، فضيّق البحث)' : '') + txNote();
  }
  const EX = D.explain;
  function hadithCard8(v, expl) {
    return `<details class="wh"><summary><b>${esc(v.cn)}</b> <small>رقم ${esc(String(v.no))}</small></summary><p>${esc(v.text)}</p><p class="expl"><b>المعنى:</b> ${esc(expl)}</p><small class="src">المصدر: ${esc(v.cn)} · رقم ${esc(String(v.no))}</small><small class="grade"><span class="gtag gc-${gcls8(gradeKey8(v.status))}">${esc(gtxt8(gradeKey8(v.status)))}</span> ${esc(v.status)}${v.note ? ' · ' + esc(v.note) : ''}</small></details>`;
  }
  /* الربط: البطاقات والافتتاحية والسردية تتحدث عن المرحلة نفسها */
  const DECK8 = { sync: null }, OPX = { go: null };
  const LAST8 = { type: '', id: '' };
  /* أماكن كل مرحلة كما يذكرها النص. «map» تعني موضعًا على مستوى الدولة لا مدينة في السجل */
  const STAGE_PL8 = [
    [{ n: 'المدينة المنورة' }],
    [],
    [{ n: 'المدينة المنورة' }],
    [{ n: 'حمص' }, { n: 'دمشق' }, { n: 'فلسطين' }, { n: 'بيت المقدس' }],
    [],
    [{ n: 'قرطبة' }, { n: 'إشبيلية' }, { n: 'الأحساء' }, { n: 'جلاجل' }, { n: 'مسيد ود عيسى' }, { n: 'المحلة' }],
    [{ n: 'المدينة المنورة' }],
  ];
  /* اسم المكان كما هو في السجل: قد يحمل الاسم قوسًا، مثل «الأحساء (المبرز)» */
  function placeKey8(name) {
    const cnt = {};
    D.pts.forEach(p => {
      if ((p.l === 'L6' || p.l === 'L4' || p.l === 'L5') && p.pp && (p.pp === name || p.pp.startsWith(name + ' ') || p.pp.startsWith(name + ' ('))) cnt[p.pp] = (cnt[p.pp] || 0) + 1;
    });
    const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : null;
  }
  /* السردية عند المرحلة: تُفتح في موضعها من النص */
  function openNarrative8(i) {
    openEntry('narrative');
    const sec0 = $('#nr-ch' + (STAGE_CH8[i] ?? 0)); const h = sec0 && sec0.querySelector('h4');
    if (!h) return;
    const sec = h.closest('.pd-sec');
    if (sec) sec.classList.add('hl');
    h.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  /* كل مرحلة من مراحل الافتتاحية تفتح الفصل الذي يقابلها في السردية */
  const STAGE_CH8 = [0, 1, 2, 3, 4, 5, 6];
  /* نص كل فصل كاملًا من السردية نفسها، يُعرض داخل لوح الرحلة */
  const FULL8 = (() => { const t = document.createElement('div'); t.innerHTML = NARR8_HTML; return [...t.querySelectorAll('.nr-ch')].map(sec => { sec.querySelectorAll('h4, .nr-n, .nr-go, .nr-lead').forEach(x => x.remove()); return sec.innerHTML; }); })();
  /* المرحلة على الخريطة: تنتقل الافتتاحية إليها */
  function opGo8(i) { const f = $('#h-open') && $('#h-open').classList.contains('fold'); unfoldSalt(false); if (OPX.go) { if (f) setTimeout(() => OPX.go(i), 80); else OPX.go(i); } }

  const STAGES8 = [
    ["الوصول", "الأوس والخزرج، قبيلتان من الأزد، خرجتا من اليمن واستقرتا في يثرب."],
    ["البيعة", "بايعوا النبي ﷺ في العقبة الأولى والعقبة الثانية، ودعوه للهجرة إليهم."],
    ["النصرة", "استقبلوا رسول الله ﷺ، وآووا المهاجرين، وأشركوهم في ثمر نخلهم، فسمّاهم الله «الأنصار»."],
    ["الخروج من المدينة", "خرج كثير منهم مع الفتوحات للجهاد والتعليم والقضاء والولاية، واستقروا في الشام والعراق ومصر."],
    ["وقعة الحرّة", "قاتلوا جيش يزيد بن معاوية وانهزموا، ثم خرج كثير منهم بعد انكسار المدينة وتفرقوا."],
    ["الانتشار", "خرجت معظم أسرهم من المدينة، وتفرقوا في بلدان كثيرة."],
    ["الأثر", "{{F}} أسرة في {{C}} دولة ينتسبون إلى الأنصار، ولكل أسرة دليلها: وثيقة، أو كتاب، أو رواية متوارثة."],
  ].map(([t, p]) => [t, NARR8_N(p)]);
  function renderDeck8() {
    const deck = $('#deck');
    if (!deck) return;
    const N = STAGES8.length;
    deck.innerHTML = STAGES8.map(([t, s], i) => {
      const chips = (STAGE_PL8[i] || []).map(pl => {
        if (pl.map) return `<button type="button" class="dchip" data-map="${i}">${esc(pl.n)}</button>`;
        const key = placeKey8(pl.n);
        return key ? `<button type="button" class="dchip" data-place="${esc(key)}">${esc(pl.n)}</button>` : '';
      }).join('');
      return `<article class="dcard" data-i="${i}" data-n="${NUM(i + 1)}"><span class="dn">المرحلة ${i + 1} من ${N}</span><h3>${esc(t)}</h3><p>${esc(s)}</p><div class="dcard-foot">${chips ? `<div class="dcard-pl">${chips}</div>` : ''}<div class="dcard-act"><button type="button" class="dact" data-narr="${i}">اقرأ القصة عند هذه المرحلة ←</button><button type="button" class="dact" data-map="${i}">أرِها على الخريطة</button></div></div></article>`;
    }).join('');
    const dots = $('#ddots');
    dots.innerHTML = STAGES8.map(([t], i) => `<button type="button" data-i="${i}" aria-label="${esc(t)}"></button>`).join('');
    const cards = [...deck.querySelectorAll('.dcard')];
    let cur = 0, sx = null, moved = false;
    const place = () => {
      /* قوس دائري مركزه أسفل البطاقات: كل مرحلة على محيطه، وتميل مع انحنائه */
      const ARC = 15, R = 560;
      cards.forEach((c, i) => {
        const d = i - cur, a = Math.abs(d);
        const th = d * ARC * Math.PI / 180;
        const x = -R * Math.sin(th), y = R * (1 - Math.cos(th));
        const sc = 1 - a * .03, r = -d * ARC;
        const op = a === 0 ? 1 : a === 1 ? .6 : a === 2 ? .22 : 0;
        c.style.setProperty('--x', x.toFixed(1) + 'px');
        c.style.setProperty('--y', y.toFixed(1) + 'px');
        c.style.setProperty('--sc', sc.toFixed(3));
        c.style.setProperty('--r', r + 'deg');
        c.style.setProperty('--op', op.toFixed(3));
        c.style.zIndex = 20 - a;
        c.classList.toggle('on', d === 0);
      });
      dots.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', i === cur ? 'true' : 'false'));
      $('#dprev').disabled = cur === 0;
      $('#dnext').disabled = cur === N - 1;
    };
    const go = i => { cur = Math.max(0, Math.min(N - 1, i)); place(); };
    DECK8.sync = i => { if (i !== cur) go(i); };
    $('#dprev').addEventListener('click', () => go(cur - 1));
    $('#dnext').addEventListener('click', () => go(cur + 1));
    dots.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) go(+b.dataset.i); });
    deck.addEventListener('click', e => {
      if (moved) return;
      const pl = e.target.closest('[data-place]');
      if (pl) { cmGoPlace(pl.dataset.place); return; }
      const mp = e.target.closest('[data-map]');
      if (mp) { opGo8(+mp.dataset.map); return; }
      const nr = e.target.closest('[data-narr]');
      if (nr) { openNarrative8(+nr.dataset.narr); return; }
      const c = e.target.closest('.dcard');
      if (!c) return;
      const i = +c.dataset.i;
      if (i === cur) openNarrative8(i); else go(i);
    });
    deck.addEventListener('pointerdown', e => { sx = e.clientX; moved = false; });
    deck.addEventListener('pointermove', e => { if (sx !== null && Math.abs(e.clientX - sx) > 8) moved = true; });
    deck.addEventListener('pointerup', e => {
      if (sx === null) return;
      const dx = e.clientX - sx; sx = null;
      if (Math.abs(dx) > 50) go(cur + (dx < 0 ? 1 : -1));
    });
    deck.addEventListener('pointercancel', () => { sx = null; });
    deck.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur + 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(cur - 1); }
    });
    place();
  }
  /* حلقة البطون: بطاقة لكل بطن على حلقة ثلاثية الأبعاد، والبطاقة الأمامية هي المختارة */
  const BR8 = { i: 0, n: 0, step: 0, R: 0 };
  const TRIBE_C8 = t => (t === 'الأوس' ? 'var(--aws)' : t === 'الخزرج' ? 'var(--khazraj)' : 'var(--other)');
  function renderBring8() {
    const list = D.bellies.bellies;
    BR8.n = list.length;
    BR8.step = 360 / list.length;
    BR8.R = Math.round((95 + 16) / Math.tan(Math.PI / list.length));
    $('#bringRing').innerHTML = list.map((b, i) => `<button type="button" class="bc2" data-i="${i}" style="--tc:${TRIBE_C8(b.tribe)}"><span class="tr">${esc(b.tribe)}</span><span class="nm">${esc(b.name)}</span><span class="mt">${PPL(b.people)} · ${CNT(b.hadith.length, 'نص')} في الكتب الستة</span></button>`).join('');
    $$('#bringRing .bc2').forEach((el, i) => { el.style.transform = `rotateY(${i * BR8.step}deg) translateZ(${BR8.R}px)`; });
    bLayout8();
  }
  function bLayout8() {
    if (!BR8.n) return;
    const i = BR8.i, b = D.bellies.bellies[i];
    $('#bringRing').style.transform = `translateZ(${-BR8.R}px) rotateY(${-i * BR8.step}deg)`;
    $$('#bringRing .bc2').forEach((el, k) => el.classList.toggle('on', k === i));
    $('#bName').textContent = b.name;
    $('#bMeta').textContent = `${b.tribe} · ${i + 1} من ${BR8.n}`;
  }
  function bGo8(d) { BR8.i = (BR8.i + d + BR8.n) % BR8.n; bLayout8(); }
  function openBelly8() {
    const name = D.bellies.bellies[BR8.i].name;
    openEntry('texts');
    $('#wbel').value = name;
    bellyShow();
  }
  $('#bprev').addEventListener('click', () => bGo8(-1));
  $('#bnext').addEventListener('click', () => bGo8(1));
  $('#bOpen').addEventListener('click', openBelly8);
  $('#bringRing').addEventListener('click', e => {
    const c = e.target.closest('.bc2'); if (!c) return;
    if (+c.dataset.i === BR8.i) openBelly8(); else { BR8.i = +c.dataset.i; bLayout8(); }
  });
  {
    const bb = $('#bringbox');
    let sx = null, moved = false;
    bb.addEventListener('pointerdown', e => { sx = e.clientX; moved = false; });
    bb.addEventListener('pointermove', e => { if (sx !== null && Math.abs(e.clientX - sx) > 8) moved = true; });
    bb.addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 45) bGo8(dx < 0 ? 1 : -1); });
    bb.addEventListener('pointercancel', () => { sx = null; });
    bb.addEventListener('click', e => { if (moved) { moved = false; e.stopPropagation(); } }, true);
    bb.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); bGo8(1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); bGo8(-1); }
    });
  }
  /* الأطلس على مساحة واحدة: ثلاثة مستويات على سطح واحد.
     1) القبيلتان: بطونهما نقاط تعطي شكل العنقود.   2) القبيلة مفتوحة: بطونها بطاقات.
     3) البطن مفتوح: ورقة تملأ السطح بأسره، فيها أسره وأعلامه. */
  const AZ = { tribes: [], mode: 'ov', fo: -1, bi: -1 };
  const AZ_HH = 64, AZ_G = 12;
  function azSetBox(el, x, y, w, h) {
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px';
  }
  function azInit8() {
    const cv = $('#azCanvas');
    if (!cv) return;
    const list = D.bellies.bellies;
    AZ.tribes = [...new Set(list.map(b => b.tribe))].map(t => {
      const bl = list.map((b, i) => ({ b, i })).filter(x => x.b.tribe === t).sort((a, c) => c.b.people - a.b.people);
      const all = Object.values(D.people).filter(p => p.tribe === t).length;
      return { name: t, bl, color: TRIBE_C8(t), people: all, inBelly: bl.reduce((s, x) => s + x.b.people, 0), fams: D.fams.filter(f => f.t === t).length };
    });
    cv.innerHTML = AZ.tribes.map((t, ti) => `<div class="azr" data-t="${ti}" style="--tc:${t.color}" role="button" tabindex="0" aria-label="${esc(t.name)}، ${CNT(t.bl.length, 'بطن')}"><div class="azh"><b>${esc(t.name)}</b><small>${CNT(t.bl.length, 'بطن')} · ${CNT(t.fams, 'أسرة')} · ${PPL(t.people)}${t.people > t.inBelly ? ` (منهم ${t.people - t.inBelly} بلا بطن مذكور)` : ''}</small></div><span class="azbig" aria-hidden="true">${t.fams}</span><span class="azhint" aria-hidden="true">اضغط لترى بطونها</span><div class="azb">${t.bl.map(x => `<button type="button" class="azc" data-bi="${x.i}"><span class="azl"><b>${esc(x.b.name)}</b><small>${PPL(x.b.people)} ${x.b.hadith.length ? ' · ' + CNT(x.b.hadith.length, 'نص') : ''}</small></span></button>`).join('')}</div></div>`).join('') +
      '<div class="azp" id="azPanel" aria-live="polite"></div>';
    cv.addEventListener('click', azClick);
    cv.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('azr')) { e.preventDefault(); azClick(e); }
    });
    addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !$('#pdlg').hidden || !$('#sheet').hidden || !$('#cmdk').hidden) return;
      if (AZ.mode === 'bl') azBackFromBelly(); else if (AZ.mode === 'fo') azOverview();
    });
    $('#azBack').addEventListener('click', azOverview);
    addEventListener('resize', azLayout);
    azLayout(); azCrumb();
    /* مجموع البطاقتين أقل من عدد الأسر: تُذكر البقية بأسمائها */
    const rest = D.fams.filter(f => !AZ.tribes.some(t => t.name === f.t)), rb = $('#azRest');
    if (rest.length && rb) {
      rb.innerHTML = `<details><summary>${D.fams.length - rest.length} أسرة في القبيلتين، و${rest.length} أسر لم يذكر الأطلس قبيلتها</summary><p class="mini">تنتسب إلى الأنصار، ولم يرد في بياناتها أمن الأوس هي أم من الخزرج.</p><div class="li">${rest.map(f => `<button type="button" data-fam="${esc(f.id)}">${esc(f.n)}</button>`).join('')}</div></details>`;
      rb.addEventListener('click', e => { const f = e.target.closest('[data-fam]'); if (f) openFamLayer(f.dataset.fam); });
    }
  }
  function azClick(e) {
    const t = e.target;
    if (t.closest('#azPBack')) { azBackFromBelly(); return; }
    const tx = t.closest('[data-tx]'); if (tx) { azOpenBelly(+tx.dataset.tx); return; }
    const pp = t.closest('[data-pp]'); if (pp) { openPerson(pp.dataset.pp); return; }
    const fm = t.closest('[data-fam]'); if (fm) { openFamLayer(fm.dataset.fam); return; }
    const bz = t.closest('.azc');
    if (bz) { if (AZ.mode === 'fo') azBellyFocus(+bz.dataset.bi); return; }
    const r = t.closest('.azr');
    if (r && AZ.mode === 'ov') azFocus(+r.dataset.t);
  }
  function azOpenBelly(bi) {
    const name = D.bellies.bellies[bi].name;
    openEntry('texts');
    $('#wbel').value = name;
    bellyShow();
  }
  function azFocus(ti) { AZ.mode = 'fo'; AZ.fo = ti; azLayout(); azCrumb(); $('#azBack').hidden = false; saveHash(); }
  function azOverview() { AZ.mode = 'ov'; AZ.fo = -1; AZ.bi = -1; azLayout(); azCrumb(); $('#azBack').hidden = true; saveHash(); }
  function azCrumb() {
    const txt = AZ.mode === 'bl' ? `الأنصار › ${AZ.tribes[AZ.fo].name} › ${D.bellies.bellies[AZ.bi].name}`
      : AZ.mode === 'fo' ? `الأنصار › ${AZ.tribes[AZ.fo].name} · اضغط بطنًا لتقرأ أسره وأعلامه`
      : 'القبيلتان: الأوس والخزرج';
    $('#azCrumb').textContent = txt;
  }
  /* الورقة: تنطلق من البطاقة نفسها وتتمدّد إلى السطح كله */
  function azBellyFocus(bi) {
    const bel = D.bellies.bellies[bi];
    const cv = $('#azCanvas'), pn = $('#azPanel');
    const card = cv.querySelector(`.azc[data-bi="${bi}"]`);
    if (!card) return;
    const cr = cv.getBoundingClientRect(), r = card.getBoundingClientRect();
    AZ.mode = 'bl'; AZ.bi = bi; AZ.fo = AZ.tribes.findIndex(t => t.name === bel.tribe);
    azRenderBelly(bi);
    pn.style.transition = 'none';
    pn.classList.add('on');
    azSetBox(pn, r.left - cr.left, r.top - cr.top, r.width, r.height);
    pn.style.opacity = '1';
    void pn.offsetWidth;
    pn.style.transition = '';
    azSetBox(pn, 0, 0, cv.clientWidth, cv.clientHeight);
    pn.style.borderRadius = '24px';
    $('#azBack').hidden = true;
    azCrumb();
    pn.querySelector('.azp-b').scrollTop = 0;
    saveHash();
  }
  function azBackFromBelly() {
    if (AZ.mode !== 'bl') return;
    const cv = $('#azCanvas'), pn = $('#azPanel');
    const card = cv.querySelector(`.azc[data-bi="${AZ.bi}"]`);
    AZ.mode = 'fo';
    if (card) {
      const cr = cv.getBoundingClientRect(), r = card.getBoundingClientRect();
      azSetBox(pn, r.left - cr.left, r.top - cr.top, r.width, r.height);
    }
    pn.style.opacity = '0';
    setTimeout(() => { if (AZ.mode !== 'bl') pn.classList.remove('on'); }, 620);
    AZ.bi = -1;
    $('#azBack').hidden = false;
    azCrumb();
    saveHash();
  }
  function azRenderBelly(bi) {
    const bel = D.bellies.bellies[bi];
    const fams = famSort8(D.fams.filter(f => gkey(f) === `${bel.tribe} · ${bel.name}`));
    const ps = bellyPeople4(bel.tribe, bel.name, false);
    $('#azPanel').innerHTML = `
      <div class="azp-h"><button type="button" class="azp-back" id="azPBack">البطون</button><div class="azp-t"><b>${esc(bel.name)}</b><small>${esc(bel.tribe)} · ${[fams.length ? CNT(fams.length, 'أسرة') : '', `${PPL(ps.length)}`, bel.hadith.length ? CNT(bel.hadith.length, 'نص') : ''].filter(Boolean).join(' · ')}</small></div><button type="button" class="azp-tx" data-tx="${bi}">نصوص البطن</button></div>
      <div class="azp-b">
        ${BATN[bel.name] ? `<a class="azp-go" href="/batn/${BATN[bel.name]}/">صفحة ${esc(gen8(bel.name))}: النسب والحديث والرجال والأسر</a>` : ''}
        ${fams.length ? `<h4>الأسر</h4><div class="azp-g">${fams.map(f => {
          const kids = D.fams.filter(c => c.par === f.id).length;
          return `<button type="button" class="azp-f" data-fam="${esc(f.id)}"><b>${esc(f.n)}</b>${f.sub ? `<small class="tsub">› ${esc(f.sub)}</small>` : ''}<small>${CNT((f.s || []).length, 'موضع')}${kids ? ` · ${CNT(kids, 'فرع')}` : ''}</small><small>${esc(EVF(f).l)}</small></button>`;
        }).join('')}</div>` : ''}
        ${ps.length ? `<h4>الصحابة والأعلام (${ps.length})</h4><div class="li">${ps.map(([id]) => pBtn(id)).join('')}</div>` : ''}
        ${fams.length ? '' : `<h4>الأسر</h4><p class="azp-empty">لم تصل إلى الأطلس أسرة من هذا البطن بعد. وهذا لا يعني انقطاع نسله، فالبطن معروف برجاله في المصادر.</p>${addFamHTML('')}`}
      </div>`;
  }
  function azLayout() {
    const cv = $('#azCanvas');
    if (!cv || !AZ.tribes.length) return;
    const cw = cv.clientWidth, ch = cv.clientHeight, phone = cw < 640, focus = AZ.mode !== 'ov';
    AZ.tribes.forEach((t, ti) => {
      const el = cv.querySelector(`.azr[data-t="${ti}"]`);
      let x = 0, y = 0, w = cw, h = ch;
      if (!focus) {
        if (phone) { h = (ch - AZ_G) / 2; y = ti * (h + AZ_G); }
        else { w = (cw - AZ_G) / 2; x = ti * (w + AZ_G); }
      }
      azSetBox(el, x, y, w, h);
      el.classList.toggle('dim', focus && ti !== AZ.fo);
      el.classList.toggle('fo', focus && ti === AZ.fo);
      const bodyW = w, bodyH = h - AZ_HH;
      const belly = [...el.querySelectorAll('.azc')];
      if (focus && ti === AZ.fo) {
        const pad = 14, gap = 14, cols = Math.max(1, Math.floor((bodyW - 2 * pad + gap) / (230 + gap)));
        const cardW = Math.floor((bodyW - 2 * pad - (cols - 1) * gap) / cols), cardH = 118;
        belly.forEach((c, k) => azSetBox(c, pad + (k % cols) * (cardW + gap), pad + Math.floor(k / cols) * (cardH + gap), cardW, cardH));
      } else {
        const cx = bodyW / 2, cy = bodyH / 2 - 6, c0 = 24;
        belly.forEach((c, k) => {
          const sz = 12 + Math.min(12, t.bl[k].b.people / 3);
          const a = k * 2.399963, r = c0 * Math.sqrt(k + 0.6);
          azSetBox(c, cx + r * Math.cos(a) - sz / 2, cy + r * Math.sin(a) - sz / 2, sz, sz);
        });
      }
    });
    if (AZ.mode === 'bl') azSetBox($('#azPanel'), 0, 0, cw, ch);
  }
  /* المرحلة ج: بحث شامل (Ctrl+K): قبيلة وبطن وأسرة وشخص، ويقفز بك إلى موضعه على الأطلس */
  const CM = { items: null, list: [], idx: 0 };
  const CM_RANK = { 'قبيلة': 0, 'بطن': 1, 'مدينة': 2, 'أسرة': 3, 'شخص': 4 };
  function cmBuild() {
    if (CM.items) return;
    const tribes = AZ.tribes.map((t, ti) => ({ k: 'قبيلة', sub: `${CNT(t.bl.length, 'بطن')} · ${CNT(t.fams, 'أسرة')}`, label: t.name, act: () => cmGo('tribe', ti) }));
    const bellies = D.bellies.bellies.map((b, bi) => ({ k: 'بطن', sub: `${b.tribe} · ${PPL(b.people)}`, label: b.name, act: () => cmGo('belly', bi) }));
    const fams = D.fams.map(f => ({ k: 'أسرة', sub: [f.t, f.b].filter(Boolean).join(' · '), label: f.n, act: () => openFamLayer(f.id) }));
    const ppl = Object.entries(PEO).filter(([, p]) => p.cat !== 'group').map(([id, p]) => ({ k: 'شخص', sub: [p.tribe, bkOf(p)].filter(Boolean).join(' · '), label: p.name, act: () => openPerson(id) }));
    const cities = [...new Set(D.places.map(p => p.p))].filter(n => placeRecs8(n).length).map(n => {
      const pl = D.places.find(p => p.p === n);
      return { k: 'مدينة', sub: [pl.c, pl.ta].filter(Boolean).join(' · '), label: n, act: () => cmGoPlace(n) };
    });
    CM.items = [...tribes, ...bellies, ...cities, ...fams, ...ppl].map(it => Object.assign(it, { lab: norm(it.label), key: norm(it.label + ' ' + it.sub) }));
  }
  function cmSearch(q) {
    const t = norm(q).trim();
    if (!t) return CM.items.filter(it => it.k === 'قبيلة' || it.k === 'بطن').slice(0, 12);
    const toks = t.split(' ').filter(Boolean);
    return CM.items
      .filter(it => toks.every(x => it.key.includes(x)))
      .sort((a, b) => ((a.lab.startsWith(t) ? 0 : 1) - (b.lab.startsWith(t) ? 0 : 1)) || (CM_RANK[a.k] - CM_RANK[b.k]))
      .slice(0, 40);
  }
  function cmRender() {
    CM.list = cmSearch($('#cmdkQ').value);
    CM.idx = Math.min(CM.idx, Math.max(0, CM.list.length - 1));
    $('#cmdkList').innerHTML = CM.list.length
      ? CM.list.map((it, i) => `<button type="button" class="cmi" role="option" aria-selected="${i === CM.idx}" data-i="${i}"><span class="cmk">${esc(it.k)}</span><span class="cmt"><b>${esc(it.label)}</b><small>${esc(it.sub)}</small></span></button>`).join('')
      : '<p class="cmnone">لا نتائج. جرّب اسمًا آخر أو جزءًا منه.</p>' + addFamHTML($('#cmdkQ').value);
  }
  function cmMark() {
    const btns = $$('#cmdkList .cmi');
    btns.forEach((b, i) => b.setAttribute('aria-selected', i === CM.idx ? 'true' : 'false'));
    if (btns[CM.idx]) btns[CM.idx].scrollIntoView({ block: 'nearest' });
  }
  function cmOpen() {
    cmBuild();
    $('#cmdk').hidden = false;
    $('#cmdkQ').value = '';
    CM.idx = 0;
    cmRender();
    $('#cmdkQ').focus();
  }
  function cmClose() { $('#cmdk').hidden = true; }
  function cmPick(i) {
    const it = CM.list[i];
    if (!it) return;
    cmClose();
    it.act();
  }
  function cmScrollTo(el) {
    VW.show(el);
    const nav = document.querySelector('.secnav'), bar = document.querySelector('.bar');
    const off = (nav ? nav.offsetHeight : 0) + (bar ? bar.offsetHeight : 0) + 16;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY - off, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function cmScrollCanvas() { cmScrollTo($('#azCanvas')); }
  /* المدينة: كما يفعل زرّها في شريط المدن، أي تكبير الخريطة عليها وفتح بطاقتها */
  function cmGoPlace(name) {
    const L = placeRecs8(name);
    if (!L.length) return;
    const cx = L.reduce((s, p) => s + p.x, 0) / L.length, cy = L.reduce((s, p) => s + p.y2, 0) / L.length;
    cmScrollTo($('#h-places').closest('section'));
    LS5.clus = false; $$('#clmode button').forEach(x => x.classList.toggle('on', x.dataset.k === 'off'));
    zoomTo6(cx, cy, 3); openPlace8(name);
  }
  function cmGo(kind, i) {
    cmScrollCanvas();
    if (kind === 'tribe') { azOverview(); azFocus(i); return; }
    const bel = D.bellies.bellies[i];
    const ti = AZ.tribes.findIndex(t => t.name === bel.tribe);
    azOverview(); azFocus(ti);
    setTimeout(() => azBellyFocus(i), 760);
  }
  $('#cmdkBtn').addEventListener('click', cmOpen);
  $('#cmdkQ').addEventListener('input', () => { CM.idx = 0; cmRender(); });
  $('#cmdkQ').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = CM.list.length; if (!n) return;
      CM.idx = (CM.idx + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      cmMark();
    } else if (e.key === 'Enter') { e.preventDefault(); cmPick(CM.idx); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cmClose(); }
  });
  $('#cmdkList').addEventListener('click', e => { const b = e.target.closest('.cmi'); if (b) cmPick(+b.dataset.i); });
  $('#cmdk').addEventListener('click', e => { if (e.target.hasAttribute('data-x')) cmClose(); });
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); cmOpen(); return; }
    if (e.key === '/' && $('#cmdk').hidden && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); cmOpen(); }
  });
  /* رحلة أسرتك: تُرسم من أصل الأسرة إلى مواضعها المنصوصة، ويُصدَّر منها صورة تحمل درجة إثباتها. لا يُحفظ شيء. */
  function fjInit() {
    const root = $('#fjRoot'); if (!root) return;
    const inp = $('#fjIn'), go = $('#fjGo'), cv = $('#fjCv'), stage = $('#fjStage'), out = $('#fjOut'), cnt = $('#fjCount'), dl = $('#fjList');
    const FAMS = D.fams.slice().sort((a, b) => a.n.localeCompare(b.n, 'ar'));
    const cs = getComputedStyle(document.documentElement);
    const FONT = (cs.getPropertyValue('--f-display') || 'sans-serif').trim();
    const BODY = (cs.getPropertyValue('--f-body') || 'sans-serif').trim();
    const LAND = new Path2D(D.land);
    const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const PLX = name => D.places.find(p => p.p === name && p.x != null) || null;
    const DEGP = {
      'وثيقة ومصدر مدوّن': 'بوثيقة قديمة ومصدر مدوّن',
      'مصادر قديمة متعددة': 'حسب مصادر قديمة متعددة',
      'مصدر مدوّن': 'حسب مصدر مدوّن',
      'وثيقة أسرية مؤرخة': 'بوثيقة أسرية مؤرخة',
      'جد مسمّى في رواية الأسرة': 'حسب رواية الأسرة، وفيها جدّ مسمّى',
      'فرع من أسرة مقبولة': 'فرع متصل بأسرة في الأطلس، ودليله دليل أسرته الأم',
      'رواية متوارثة عن تدوين قديم': 'حسب رواية متوارثة عن تدوين قديم',
      'رواية منقولة': 'حسب رواية منقولة',
      'نسبة أنصارية عامة': 'نسبة عامة بلا جد أو مصدر يبيّنها',
    };
    const basisOf = f => DEGP[f.bs] || 'بلا درجة إثبات مذكورة';
    const KIND = { 'أصل': 'المنطلق', 'محطة': 'محطة', 'معاصر': 'اليوم' };
    /* from: النقطة التي يصل منها الخط. المحطات متتابعة من المدينة، ومواضع اليوم تتفرع من آخرها. ok: انتقال مدوّن تاريخه */
    const journeyOf = f => {
      const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 6;
      const pt = (q, k, from, arm) => ({ k, n: rtName(q), d: rtDate(q), x: q[2], y: q[3], ok: !!q[4], from, arm });
      const pts = rtW(f).map((q, i) => pt(q, i ? 'محطة' : 'أصل', i ? i - 1 : null, false)), end = pts.length - 1;
      rtA(f).forEach(q => {
        const n = pt(q, q[5] ? 'محطة' : 'معاصر', end, true), by = end >= 0 && near(pts[end], n);
        if (by && pts[end].n === n.n) { if (end) pts[end].k = n.k; return; }
        if (pts.some(p => p.arm && near(p, n))) return;
        if (by) n.from = null;
        pts.push(n);
      });
      return pts;
    };
    const lined = pts => pts.some(p => p.from != null);
    const phases = pts => pts.filter(p => p.from != null && !p.arm).length + (pts.some(p => p.arm && p.from != null) ? 1 : 0);
    let DL = null;
    try { if (window.claude && window.claude.use) window.claude.use('downloads').then(x => { DL = x || null; }, () => {}); } catch (e) {}
    const withRoute = FAMS.filter(f => lined(journeyOf(f))).length;
    cnt.textContent = `${CNT(withRoute, 'أسرة')} من ${NUM(FAMS.length)} لها رحلة مرسومة على الخريطة`;
    dl.innerHTML = FAMS.map(f => `<option value="${esc(f.n)}"></option>`).join('');

    /* رسم الأرض والطريق والمواضع داخل مستطيل بعينه */
    function paint(ctx, X, Y, W, H, pts, prog, k) {
      const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const bw = Math.max(90, x1 - x0), bh = Math.max(90, y1 - y0), pad = 60 * k;
      const S = Math.min((W - 2 * pad) / bw, (H - 2 * pad) / bh);
      const ox = X + (W - bw * S) / 2 - x0 * S, oy = Y + (H - bh * S) / 2 - y0 * S;
      const to = q => [ox + q.x * S, oy + q.y * S];
      ctx.save();
      ctx.beginPath(); ctx.rect(X, Y, W, H); ctx.clip();
      ctx.save(); ctx.transform(S, 0, 0, S, ox, oy); ctx.fillStyle = 'rgba(120,170,150,.16)'; ctx.fill(LAND); ctx.restore();
      const P = pts.map(to), N = phases(pts), W8 = pts.filter(p => p.from != null && !p.arm).length;
      /* المحطات تُرسم واحدة بعد أخرى، ثم تتفرع مواضع اليوم معًا */
      const at = i => pts[i].from == null ? 1 : Math.max(0, Math.min(1, prog * N - (pts[i].arm ? W8 : i - 1)));
      const bez = (a, b) => {
        const mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * 0.22, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.22 - Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.12;
        return t => { const v = 1 - t; return [v * v * a[0] + 2 * v * t * mx + t * t * b[0], v * v * a[1] + 2 * v * t * my + t * t * b[1]]; };
      };
      const heads = [];
      for (let i = 0; i < P.length; i++) {
        if (pts[i].from == null) continue;
        const f = bez(P[pts[i].from], P[i]), u = at(i);
        const ok = pts[i].ok, col = ok ? '#e4bb62' : '#d98a63';
        ctx.setLineDash([3 * k, 6 * k]); ctx.strokeStyle = ok ? 'rgba(228,187,98,.22)' : 'rgba(217,138,99,.22)'; ctx.lineWidth = 1.2 * k;
        ctx.beginPath(); for (let j = 0; j <= 60; j++) { const [x, y] = f(j / 60); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.stroke(); ctx.setLineDash([]);
        if (u > 0) {
          ctx.strokeStyle = col; ctx.lineWidth = 2.4 * k; ctx.lineCap = 'round'; ctx.setLineDash(ok ? [] : [.1, 5.5 * k]); ctx.beginPath();
          const n = Math.max(2, Math.round(60 * u));
          for (let j = 0; j <= n; j++) { const [x, y] = f(u * j / n); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
          ctx.stroke(); ctx.setLineDash([]);
          if (u < 1) heads.push(f(u));
        }
      }
      heads.forEach(head => {
        ctx.fillStyle = 'rgba(247,241,228,.28)'; ctx.beginPath(); ctx.arc(head[0], head[1], 9 * k, 0, 6.2832); ctx.fill();
        ctx.fillStyle = '#f7f1e4'; ctx.beginPath(); ctx.arc(head[0], head[1], 3 * k, 0, 6.2832); ctx.fill();
      });
      /* الأسماء: الأصل والمحطات أولًا، ولا يعلو اسم اسمًا ولا نقطة، وما لا مكان له يبقى في القائمة تحت الخريطة */
      const used = P.map(q => [q[0] - 6 * k, q[1] - 6 * k, q[0] + 6 * k, q[1] + 6 * k]);
      const free = b => b[0] >= X + 4 * k && b[2] <= X + W - 4 * k && b[1] >= Y + 4 * k && b[3] <= Y + H - 4 * k && !used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]);
      P.forEach((q, i) => {
        const p = pts[i], reached = at(i) >= 1;
        const col = p.k === 'معاصر' ? '#5fd3b8' : '#e4bb62';
        const r = (p.k === 'أصل' ? 6 : p.k === 'معاصر' ? 5.5 : 4.2) * k;
        ctx.globalAlpha = reached ? 1 : 0.3;
        if (reached && p.k === 'معاصر') { ctx.fillStyle = 'rgba(95,211,184,.22)'; ctx.beginPath(); ctx.arc(q[0], q[1], r + 6 * k, 0, 6.2832); ctx.fill(); }
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 1;
        if (reached) {
          ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
          ctx.font = `600 ${13 * k}px ${FONT}`; ctx.lineWidth = 3.5 * k; ctx.strokeStyle = 'rgba(4,10,8,.9)';
          const in8 = q[0] < X + W / 2, kd = p.d || KIND[p.k] || '', nw = ctx.measureText(p.n).width;
          ctx.font = `500 ${11 * k}px ${BODY}`; const dw = ctx.measureText(kd).width; ctx.font = `600 ${13 * k}px ${FONT}`;
          let put = null;
          for (const tall of [true, false]) {
            for (const l of [in8, !in8]) for (const dy of [0, -12, 12]) {
              if (put) break;
              const w = tall ? Math.max(nw, dw) : nw, tx = q[0] + (l ? 1 : -1) * 10 * k, ty = q[1] + (dy - 2) * k, x0 = l ? tx : tx - w;
              const b = [x0, ty - 8 * k, x0 + w, ty + (tall ? 22 : 8) * k];
              if (free(b)) put = { l, tx, ty, tall, b };
            }
          }
          if (!put) return;
          used.push(put.b);
          const { tx, ty } = put;
          ctx.textAlign = put.l ? 'left' : 'right';
          ctx.strokeText(p.n, tx, ty); ctx.fillStyle = '#eef6f2'; ctx.fillText(p.n, tx, ty);
          if (!put.tall) return;
          ctx.font = `500 ${11 * k}px ${BODY}`; ctx.fillStyle = 'rgba(238,246,242,.6)';
          ctx.strokeText(kd, tx, ty + 15 * k); ctx.fillText(kd, tx, ty + 15 * k);
        }
      });
      ctx.restore();
    }

    let raf = 0, cur = null, CTX = null;
    function size() {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      return { ctx: cv.getContext('2d'), W: r.width, H: r.height, dpr };
    }
    function draw(p) {
      const c = CTX; if (!c) return;
      c.ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
      c.ctx.fillStyle = '#040a08'; c.ctx.fillRect(0, 0, c.W, c.H);
      if (cur && cur.pts.length) paint(c.ctx, 0, 0, c.W, c.H, cur.pts, p, 1);
    }
    function play(f, pts) {
      cancelAnimationFrame(raf); cur = { f, pts }; stage.hidden = false; CTX = size();
      if (RM || !lined(pts)) { draw(1); return; }
      const dur = Math.min(9000, 1600 + phases(pts) * 1100), t0 = performance.now();
      const tick = now => { const p = Math.min(1, (now - t0) / dur); draw(p); if (p < 1) raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);
    }
    addEventListener('resize', () => { if (cur) { CTX = size(); draw(1); } });

    let cur8 = null;
    function show(f) {
      cur8 = f;
      const pts = journeyOf(f);
      const steps = pts.map(p => `<li><b>${esc(KIND[p.k] || p.k)}</b><span>${esc(p.n)}${p.d ? ` <small>${esc(p.d)}</small>` : ''}</span></li>`).join('');
      let note;
      const key = pts.some(p => p.from != null) ? `<p class="fj-key">${rtKey(f)}</p>` : '';
      if (pts.length >= 2) note = key + (f.rt.nt ? `<p class="fj-note">${esc(f.rt.nt)}</p>` : '');
      else if (pts.length === 1) note = '<p class="fj-note">المعلوم عن هذه الأسرة حتى الآن موضع واحد، ولا طريق يُرسم بين موضعين. وبطاقتها تقرأ نسبها.</p>';
      else note = '<p class="fj-note">لا موضع منصوص لهذه الأسرة في الأطلس بعد. وبطاقتها تذكر ما هو معلوم من نسبها.</p>';
      out.innerHTML = `<article class="fj-card"><h3>${esc(f.n)}</h3>
        <p class="fj-note">${esc(f.t || '')}${f.b ? ' · ' + esc(f.b) : ''}</p>
        <p class="fj-basis"><b>الإثبات:</b> ${esc(basisOf(f))}.</p>
        ${pts.length ? `<ol class="fj-steps">${steps}</ol>` : ''}
        ${note}
        <div class="fj-acts"><button type="button" data-fj="card">افتح البطاقة</button>${pts.length < 2 && bellySpread(f) ? '<button type="button" class="primary" data-fj="belly">انتشار بطنها على الخريطة</button>' : ''}${pts.length >= 2 ? '<button type="button" class="primary" data-fj="img">' + (lined(pts) ? 'صدّر صورة الرحلة' : 'صدّر صورة المواضع') + '</button>' : ''}</div></article>`;
      if (pts.length) play(f, pts);
      else { stage.hidden = true; cur = null; }
    }

    function search() {
      const k = wnorm(inp.value);
      if (!k) { out.innerHTML = '<p class="fj-note">اكتب اسم أسرتك، أو اسم جدّها، أو اسم بطنها. لا يُحفظ شيء مما تكتبه.</p>'; stage.hidden = true; cur = null; return; }
      const f = FAMS.find(x => wnorm(x.n) === k) || FAMS.find(x => wnorm(x.n).includes(k));
      if (!f) { out.innerHTML = '<p class="fj-note">لم نجد هذا الاسم في الأطلس. جرّب اسم الجد أو البطن.</p>'; stage.hidden = true; cur = null; return; }
      inp.value = f.n; show(f);
    }
    go.addEventListener('click', search);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });

    out.addEventListener('click', e => { if (e.target.closest('[data-fj="belly"]') && cur8) fshOpen(cur8.id); });
    /* صورة الرحلة: الخريطة واسم الأسرة ودرجة إثباتها، بلا ادعاء يتجاوز ما في بطاقتها */
    function exportImg(f, pts) {
      const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d');
      x.fillStyle = '#040a08'; x.fillRect(0, 0, W, H);
      x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
      x.fillStyle = 'rgba(238,246,242,.62)'; x.font = `500 34px ${BODY}`; x.fillText('كالملح في الطعام · أطلس الأنصار', W - 70, 110);
      let fs = 96; x.font = `700 ${fs}px ${FONT}`;
      while (x.measureText(f.n).width > W - 140 && fs > 48) { fs -= 4; x.font = `700 ${fs}px ${FONT}`; }
      x.fillStyle = '#fbf7ee'; x.fillText(f.n, W - 70, 240);
      x.fillStyle = 'rgba(238,246,242,.7)'; x.font = `500 32px ${BODY}`;
      x.fillText([f.t, f.b].filter(Boolean).join(' · '), W - 70, 298);
      paint(x, 50, 340, W - 100, 760, pts, 1, 1.6);
      x.fillStyle = '#fbf7ee'; x.font = `600 40px ${BODY}`; x.fillText('الإثبات: ' + basisOf(f), W - 70, 1200);
      x.fillStyle = 'rgba(238,246,242,.55)'; x.font = `400 27px ${BODY}`;
      x.fillText('المواضع منصوصة في الأطلس، والإثبات كما في بطاقة الأسرة.', W - 70, 1300);
      c.toBlob(bl => {
        const name = 'rihla-' + f.id.replace(/[^a-z0-9_-]/gi, '') + '.png';
        const link = famPageURL(f.id);
        const file = new File([bl], name, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: 'رحلة ' + f.n, text: 'رحلة ' + f.n + ' من المدينة، حسب الأطلس: ' + link }).catch(() => {});
          return;
        }
        if (DL) { DL.save({ filename: name, data: bl }).catch(() => {}); return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }, 'image/png');
    }
    out.addEventListener('click', e => {
      const b = e.target.closest('[data-fj]'); if (!b || !cur) return;
      if (b.dataset.fj === 'card') openFamLayer(cur.f.id);
      else if (b.dataset.fj === 'img') exportImg(cur.f, cur.pts);
    });
  }

  /* الافتتاحية: مراحلها فصول السردية السبعة، وترسم كل مرحلة المسارات التي يذكرها فصلها، وفي الأخيرة تظهر مواضع السجلات */
  const OP = { idx: -1, forced: -1, routes: [], N: 0, live: false };
  const OP_TAG = [
    "ابن خلدون، ج2 ص343–347 · صحيح البخاري: 3777",
    "ابن هشام، السيرة النبوية، ج1 ص428–454",
    "صحيح البخاري: 3906 · 3780 · 3782 · 3776",
    "الإصابة، ج3 ص507 · ابن سعد، ج3 ص370 و463، وج6 ص95",
    "خليفة بن خياط، ص237–250 · وفاء الوفاء، ج1 ص104–108",
    "نفح الطيب، ج1 ص294",
    "صحيح البخاري: 3799 · 3800",
  ];
  const OP_ERA = ['قبل الإسلام', 'قبل الهجرة', '1هـ', '15–52هـ', '63هـ', 'ق2–13هـ', 'اليوم'];
  const SL8 = (c, t) => `<span><i style="color:${c};background:${c}"></i>${t}</span>`;
  const SALT_LEG = [
    SL8('#e4bb62', 'الأوس') + SL8('#5fd3b8', 'الخزرج') + SL8('#f7f1e4', 'كل برج أُطُم'),
    SL8('#e4bb62', 'الأوس') + SL8('#5fd3b8', 'الخزرج') + SL8('#f7f1e4', 'من المدينة إلى العقبة في منى'),
    SL8('#f7f1e4', 'حبيبات الحيّين صارت اسمًا واحدًا'),
    SL8('#f7f1e4', 'أمثلة ممن خرجوا، وكل خيط رحلة من المدينة'),
    SL8('#f7f1e4', 'عدد قتلى الأنصار عند خليفة بن خياط') + SL8('#f0a078', 'وعند غيره أكثر'),
    SL8('#f7f1e4', 'أغزر الخيوط إلى الأندلس، حيث كانوا من أكثر القبائل'),
    SL8('#5fd3b8', 'سجلّ في الأطلس') + SL8('#f7f1e4', 'الأسر الحاضرة في المدينة'),
  ];
  function opPoint(kind, name) {
    const g = kind === 'geo' ? D.geo.find(x => x.name === name) : D.places.find(x => x.p === name && x.x != null);
    return g ? { x: g.x, y: kind === 'geo' ? g.y : g.y } : null;
  }
  function opInit() {
    const sec = $('#h-open');
    if (!sec) return;
    entriesInit();
    OP.routes = []; OP.spots = []; OP.spokes = []; OP.migs = [];
    const N = STAGES8.length; OP.N = N;
    $('#opDots').innerHTML = STAGES8.map((st, i) => `<button type="button" data-i="${i}" aria-label="${esc(st[0])}"></button>`).join('');
    $('#opDots').addEventListener('click', e => {
      const b = e.target.closest('button[data-i]'); if (!b) return;
      const i = +b.dataset.i;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { OP.forced = i; opPaint(); return; }
      const top = sec.offsetTop + ((i + 0.5) / N) * (sec.offsetHeight - innerHeight);
      scrollTo({ top, behavior: 'smooth' });
    });
    $('#opGo').addEventListener('click', () => cmScrollTo($('#azCanvas')));
    $('#saltSkip').addEventListener('click', () => cmScrollTo($('#azCanvas')));
    $('#saltRead').addEventListener('click', () => {
      const hud = $('#saltHud'), full = $('#saltFull'), open = !hud.classList.contains('open');
      hud.classList.toggle('open', open); full.hidden = !open;
      $('#saltRead').textContent = open ? 'اختصر الفصل' : 'اقرأ الفصل كاملًا';
      if (open) full.innerHTML = FULL8[OP.idx < 0 ? 0 : OP.idx] || '';
    });
    const stick = sec.querySelector('.op-stick');
    let px = null;
    stick.addEventListener('pointerdown', e => { px = e.clientX; });
    stick.addEventListener('pointercancel', () => { px = null; });
    stick.addEventListener('pointerup', e => {
      if (px === null) return;
      const dx = e.clientX - px; px = null;
      if (Math.abs(dx) < 50) return;
      const nx = (OP.idx < 0 ? 0 : OP.idx) + (dx < 0 ? 1 : -1);
      if (nx >= 0 && nx < N) OPX.go(nx);
    });
    OPX.go = i => {
      const top = sec.offsetTop + ((i + 0.5) / N) * (sec.offsetHeight - innerHeight);
      scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    function opStage(i) {
      OP.idx = i;
      saveHash();
      if (DECK8.sync && OP.live) DECK8.sync(i);
      $('#opK').textContent = `الفصل ${NUM(i + 1)} من ${NUM(N)} · ${OP_ERA[i]}`;
      { const sf = $('#saltFull'); if (sf) sf.innerHTML = FULL8[i] || ''; }
      $('#saltLeg').innerHTML = SALT_LEG[i] || '';
      const hud = $('#saltHud'); hud.classList.remove('swap'); void hud.offsetWidth; hud.classList.add('swap');
      $('#h-open-t').textContent = STAGES8[i][0];
      $('#opP').textContent = STAGES8[i][1];
      $('#opTag').textContent = OP_TAG[i];
      $$('#opDots button').forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
    }
    function opPaint() {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const rr = sec.getBoundingClientRect();
      OP.live = rr.bottom > 0 && rr.top < innerHeight;
      let x;
      if (reduce) x = OP.forced >= 0 ? OP.forced + 0.99 : 0;
      else {
        const range = sec.offsetHeight - innerHeight;
        const p = range > 0 ? Math.min(1, Math.max(0, -sec.getBoundingClientRect().top / range)) : 0;
        x = Math.min(N - 0.001, p * N);
      }
      OP.x = x; if (OP.onPaint) OP.onPaint();
      const idx = Math.floor(x), t = Math.min(1, Math.max(0, (x - idx) / 0.8));
      if (idx !== OP.idx && OP.live) opStage(idx);
      OP.migs.forEach(mg => {
        const v = idx === 6 ? Math.min(1, Math.max(0, t * 1.25 - (mg.k % 61) / 61 * 0.25)) : 0;
        mg.el.style.strokeDashoffset = (mg.len * (1 - v)).toFixed(2);
      });
      OP.spokes.forEach(sp => {
        const v = idx === 6 ? Math.min(1, Math.max(0, t * 1.25 - (sp.k % 97) / 97 * 0.25)) : 0;
        sp.el.style.strokeDashoffset = (sp.len * (1 - v)).toFixed(2);
      });
      OP.spots.forEach(sp => {
        const o = idx === 6 ? Math.min(1, Math.max(0, t * 1.3 - (sp.k % 97) / 97 * 0.3)) : 0;
        sp.el.style.opacity = o.toFixed(3);
      });
      OP.routes.forEach(r => {
        const v = r.s < idx ? 1 : r.s === idx ? t : 0;
        r.el.style.strokeDashoffset = r.len * (1 - v);
        r.el.classList.toggle('ghost', idx === 6);
        r.t.classList.toggle('on', v > 0.92);
        r.pin.style.opacity = v > 0 ? 1 : 0;
      });
    }
    let raf = 0;
    const queue = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; opPaint(); }); };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    opStage(0);
    opPaint();
  }
  /* البطاقات الثلاث في «ابدأ من هنا»: تُفتح في مكانها، وفي كل واحدة محتواها */
  function entriesInit() {
    const ab = $('#entAboutB');
    ab.innerHTML = ENTRY.about[1]();
    [...ab.querySelectorAll(':scope > .pd-sec')].forEach((sec, i) => {
      const h = sec.querySelector(':scope > h4');
      if (!h || i === 0) return;
      const d = document.createElement('details');
      d.className = 'fold';
      const sm = document.createElement('summary');
      sec.replaceWith(d);
      sm.appendChild(h);
      d.appendChild(sm);
      d.appendChild(sec);
    });
    $('#entNarrB').innerHTML = `<p><b>كالملح في الطعام:</b> سبعة فصول من واحة يثرب إلى اليوم، بنصوص المصادر بألفاظها، وكل فصل يفتح ما يقابله في الأطلس. والافتتاحية أدناه تمر بالفصول نفسها على الخريطة.</p><div class="op-acts" style="margin-top:8px"><button type="button" data-open-entry="narrative">اقرأ القصة كاملة</button></div>`;
    const ayat = D.wahy.quran.lexical.slice(0, 3).map(a => `<p class="qr">﴿${esc(a.text)}﴾ <small>(${a.s}:${a.a})</small></p>`).join('');
    $('#entTextsB').innerHTML = `<p class="muted" style="margin:0">من القرآن:</p>${ayat}<p class="muted" style="margin:6px 0 0">من الحديث: حديثان في فضلهم، ونصّاهما ودرجتاهما في قسم «أحاديث الأنصار».</p><div class="op-acts" style="margin-top:8px"><button type="button" data-open-entry="texts">فتح النصوص كاملة</button></div>`;
  }
  /* أحاديث الأنصار: عبارة واحدة في كل مرة تتوهج كلماتها، وأشعة من وسطها بعدد رواياتها */
  function quoteInit() {
    const stage = $('#qstage'); if (!stage || !D.wahy || !D.wahy.featured) return;
    const F = D.wahy.featured, cv = $('#qCv'), ctx = cv.getContext('2d');
    const host = cv;
    const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    let cur = 0, W = 1, H = 1, dpr = 1, rays = 0, raysTo = 0, angle = 0, raf = 0, vis = true, last = performance.now();
    const txt = $('#qText'), src = $('#qSrc'), nav = $('#qNav'), cnt = $('#qCount'), more = $('#qMore');
    const isHL = w => /نصار/.test(w);

    nav.innerHTML = F.map((f, i) => `<button type="button" data-q="${i}" aria-label="${esc(f.phrase)}" title="${esc(f.phrase)}"></button>`).join('');

    function show(i) {
      cur = (i + F.length) % F.length;
      const f = F[cur], h = f.hits[0] || {};
      txt.innerHTML = f.phrase.split(' ').map((w, k) => `<span class="qw${isHL(w) ? ' hl' : ''}" style="--d:${k * 110}ms">${esc(w)}</span>`).join(' ');
      txt.dataset.k = String(cur);
      src.innerHTML = `<b>${esc(h.cn || '')}</b> · رقم ${esc(String(h.no || ''))}`;
      cnt.innerHTML = `<b>${f.hits.length}</b> ${f.hits.length === 1 ? 'رواية' : 'روايات'}`;
      more.setAttribute('aria-expanded', 'false');
      const box = $('#qList'); box.hidden = true;
      box.innerHTML = f.hits.map(x => `<details class="wh"><summary><b>${esc(x.cn)}</b> <small>رقم ${esc(String(x.no))}</small></summary><p>${esc(x.text)}</p><small class="src">${esc(x.status || '')}</small></details>`).join('');
      nav.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-current', k === cur ? 'true' : 'false'));
      raysTo = Math.min(44, 10 + f.hits.length * 9);
      kick();
    }

    function layout() {
      const r = stage.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      kick();
    }

    function drawRays(dt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      rays += (raysTo - rays) * Math.min(1, dt * 3);
      angle += dt * 0.08;
      const cx = W / 2, cy = H * 0.42, L = Math.hypot(W, H);
      const n = Math.round(rays);
      for (let i = 0; i < n; i++) {
        const a = angle + (i / n) * Math.PI * 2 + Math.sin(i * 12.9898) * 0.05;
        const w = 0.5 + (i % 3) * 0.35;
        const g = ctx.createLinearGradient(cx, cy, cx + Math.cos(a) * L * 0.6, cy + Math.sin(a) * L * 0.6);
        g.addColorStop(0, 'rgba(228,187,98,0.16)'); g.addColorStop(1, 'rgba(228,187,98,0)');
        ctx.strokeStyle = g; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - 0.012) * L * 0.6, cy + Math.sin(a - 0.012) * L * 0.6); ctx.stroke();
      }
      const hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * 0.42);
      hg.addColorStop(0, 'rgba(95,211,184,0.16)'); hg.addColorStop(1, 'rgba(95,211,184,0)');
      ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);
    }

    function frame(now) {
      raf = 0;
      // لا رسم خلف نافذة الخريطة المفتوحة: تبقى قدرة الجهاز لحركة الخريطة
      if (!vis || !document.getElementById('sheet').hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      drawRays(dt);
      if (!RM && Math.abs(rays - raysTo) > 0.05) raf = requestAnimationFrame(frame);
      else if (!RM) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && vis) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    addEventListener('atlas:mapclose', kick);

    $('#qPrev').addEventListener('click', () => show(cur - 1));
    $('#qNext').addEventListener('click', () => show(cur + 1));
    nav.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) show(+b.dataset.q); });
    more.addEventListener('click', () => {
      const box = $('#qList'), open = box.hidden;
      box.hidden = !open; more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? 'إخفاء الروايات' : 'اقرأ الروايات';
    });
    stage.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(cur + 1); if (e.key === 'ArrowRight') show(cur - 1); });
    let sx = null;
    stage.addEventListener('pointerdown', e => { sx = e.clientX; });
    stage.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) show(dx < 0 ? cur + 1 : cur - 1); });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) kick(); }).observe(stage);
    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(stage);
    layout();
    show(0);
  }
  lz(quoteInit);
  $('.entries').addEventListener('click', e => {
    const oe = e.target.closest('[data-open-entry]'); if (oe) { openEntry(oe.dataset.openEntry); return; }
    const g = e.target.closest('[data-opgo]'); if (g) { opGo8(+g.dataset.opgo); return; }
    const n = e.target.closest('[data-opn]'); if (n) openNarrative8(+n.dataset.opn);
  });
  /* البطاقة تعرض أول خمس روايات، والباقي خلف زرّ، فتتقارب أطوال البطاقات */
  const TH_MAX = 5;
  function renderThemes8() {
    const byKey = Object.fromEntries(D.virtues.map(v => [v.c + ':' + v.no, v]));
    const N = EX.themes.length;
    $('#themes').innerHTML = '<div class="tcar" id="tcar" tabindex="0" aria-label="موضوعات أحاديث الأنصار، استخدم الأسهم للتنقل">' +
      EX.themes.map((th, i) => `<article class="theme"><h3><span class="num">${i + 1} / ${N}</span>${esc(th.title)}</h3><p class="mini">${esc(th.intro)}</p><div class="wh-list${th.keys.length > TH_MAX + 1 ? ' wh-fold' : ''}">${th.keys.map(k => byKey[k] ? hadithCard8(byKey[k], EX.virtue[k] || '') : '').join('')}</div>${th.keys.length > TH_MAX + 1 ? `<button type="button" class="wh-more" aria-expanded="false">كل الروايات (${th.keys.length})</button>` : ''}</article>`).join('') +
      '</div><nav class="tnav" aria-label="تنقل بين موضوعات الأحاديث"><button type="button" id="tprev">السابق</button><div class="tdots" id="tdots"></div><button type="button" id="tnext">التالي</button></nav>';
    $('#themes').addEventListener('click', e => {
      const b = e.target.closest('.wh-more'); if (!b) return;
      const list = b.previousElementSibling, open = list.classList.toggle('wh-fold') === false;
      b.setAttribute('aria-expanded', String(open));
      b.textContent = open ? 'أول الروايات فقط' : `كل الروايات (${list.children.length})`;
    });
    carouselSetup8();
  }
  function carouselSetup8() {
    const car = $('#tcar');
    if (!car) return;
    const cards = [...car.querySelectorAll('.theme')];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dots = $('#tdots');
    dots.innerHTML = cards.map((c, i) => `<button type="button" data-i="${i}" aria-label="${esc(c.querySelector('h3').textContent.trim())}"></button>`).join('');
    let cur = 0, raf = 0;
    const centerOf = el => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
    const paint = () => {
      raf = 0;
      const mid = car.getBoundingClientRect().left + car.clientWidth / 2;
      let best = 0, bd = Infinity;
      cards.forEach((c, i) => {
        const a = Math.abs(centerOf(c) - mid) / car.clientWidth;
        if (a < bd) { bd = a; best = i; }
        if (!reduce) { c.style.setProperty('--s', Math.max(.93, 1 - a * .12).toFixed(3)); c.style.setProperty('--o', Math.max(.55, 1 - a * .6).toFixed(3)); }
      });
      cur = best;
      cards.forEach((c, i) => c.classList.toggle('on', i === best));
      dots.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', i === best ? 'true' : 'false'));
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(paint); };
    car.addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    const go = i => {
      const c = cards[(i + cards.length) % cards.length];
      const delta = centerOf(c) - (car.getBoundingClientRect().left + car.clientWidth / 2);
      car.scrollBy({ left: delta, behavior: reduce ? 'auto' : 'smooth' });
    };
    dots.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) go(+b.dataset.i); });
    $('#tprev').addEventListener('click', () => go(cur - 1));
    $('#tnext').addEventListener('click', () => go(cur + 1));
    car.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur + 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(cur - 1); }
    });
    car.scrollBy({ left: centerOf(cards[0]) - (car.getBoundingClientRect().left + car.clientWidth / 2), behavior: 'auto' });
    paint();
  }
  function renderBTree8() {
    const BB = D.bellies;
    const tribes = [...new Set(BB.bellies.map(b => b.tribe))];
    $('#btree').innerHTML = tribes.map(tr => {
      const bl = BB.bellies.filter(b => b.tribe === tr).sort((a, b) => b.people - a.people);
      return `<details class="tribe"><summary><b>${esc(tr)}</b> <small>${CNT(bl.length, 'بطن')} · اضغط للفتح</small></summary>` + bl.map(b => {
        const items = BB.curated.filter(c => c.belly === b.name);
        const curatedRefs = new Set(items.map(c => c.ref));
        const quranCur = items.filter(c => c.kind === 'قرآن').map(c => `<div class="actrow"><b>القرآن · ${esc(c.ref)}</b><p>﴿${esc(c.text)}﴾</p><p class="expl"><b>المعنى:</b> ${esc(EX.belly[b.name + '|' + c.kind + '|' + c.ref] || c.note)}</p><small class="grade">الدرجة: نص الآية ثابت بالتواتر. ${esc(c.basis)}</small><small class="src">المصدر: القرآن الكريم، سورة ${esc(c.ref.split(':')[0])} آية ${esc(c.ref.split(':')[1])}</small></div>`).join('');
        const GM = {};
        BB.bellies.forEach(x => x.hadith.forEach(h => { GM[h.cn + ' · رقم ' + h.no] = h.status; }));
        const hadCur = items.filter(c => c.kind !== 'قرآن').map(c => `<div class="actrow"><b>الحديث · ${esc(c.ref)}</b><p>${esc(c.text)}</p><p class="expl"><b>المعنى:</b> ${esc(EX.belly[b.name + '|' + c.kind + '|' + c.ref] || c.note)}</p><small class="src">المصدر: ${esc(c.ref)}</small><small class="grade">${esc(GM[c.ref] || '')}</small></div>`).join('');
        const restRefs = b.hadith.filter(h => !curatedRefs.has(`${h.cn} · رقم ${h.no}`));
        const restHad = restRefs.length ? `<div class="refl"><p class="mini">نصوص أخرى لهذا البطن في الكتب الستة، بلا نصّها هنا؛ «كل النصوص» تعرضها:</p>` + restRefs.map(h => `<div class="refr"><b>${esc(h.cn)}</b> · رقم ${esc(String(h.no))}${h.status ? ` <small class="grade">${esc(h.status)}</small>` : ''}</div>`).join('') + '</div>' : '';
        const body = quranCur + hadCur + restHad || '<p class="mini">لا نص في الكتب الستة بهذا الاسم.</p>';
        return `<details class="bnode"><summary><b>${esc(b.name)}</b> <small>${PPL(b.people)} ${b.hadith.length ? ' · ' + CNT(b.hadith.length, 'نص') + ' في الكتب الستة' : ''}</small></summary>${body}<button type="button" class="chipb" data-open-belly="${esc(b.name)}">كل النصوص (${b.hadith.length})</button></details>`;
      }).join('') + '</details>';
    }).join('');
  }
  function gtxt8(k) { return k === 'none' ? 'بلا حكم' : k; }
  function gcls8(k) { return { صحيح: 's', حسن: 'h', ضعيف: 'w', منكر: 'x', none: 'n' }[k] || 'n'; }
  function gradeKey8(s) {
    if (/منكر|شاذ|موضوع/.test(s)) return 'منكر';
    if (/ضعيف/.test(s)) return 'ضعيف';
    if (/حسن/.test(s)) return 'حسن';
    if (/صحيح/.test(s)) return 'صحيح';
    return 'none';
  }
  function renderGrades8() {
    const seen = new Map();
    D.wahy.hadith.forEach(h => seen.set(h.c + ':' + h.no, h));
    D.bellies.bellies.forEach(b => b.hadith.forEach(h => { if (!seen.has(h.c + ':' + h.no)) seen.set(h.c + ':' + h.no, h); }));
    window.GRADE_ROWS8 = [...seen.values()].sort((a, b) => a.c.localeCompare(b.c) || a.no - b.no);
    drawGrades8();
  }
  const GR8_PAGE = 40, GR8 = { L: [], n: GR8_PAGE, key: '', last: '' };
  function drawGrades8() {
    const col = $('#gcol').value, gr = $('#ggr').value, q = wnorm($('#gq').value);
    const L = window.GRADE_ROWS8.filter(h => (col === 'all' || h.c === col)
      && (gr === 'all' || gradeKey8(h.status) === gr)
      && (!q || wnorm(h.text || '').includes(q)));
    const idxKeys = new Set(D.wahy.hadith.map(h => h.c + ':' + h.no));
    const fromIdx = L.filter(h => idxKeys.has(h.c + ':' + h.no)).length;
    $('#gcount').textContent = `${L.length} حديثًا · ${fromIdx} من الفهرس العام و${L.length - fromIdx} مرتبطة بالبطون` + txNote();
    const GK = ['صحيح', 'حسن', 'ضعيف', 'منكر', 'none'], GL = { صحيح: 'صحيح', حسن: 'حسن', ضعيف: 'ضعيف', منكر: 'منكر', none: 'بلا حكم في المصدر' };
    const cnt = Object.fromEntries(GK.map(k => [k, 0]));
    L.forEach(h => { cnt[gradeKey8(h.status)]++; });
    const tot = L.length || 1;
    const cols = {};
    L.forEach(h => { if (!cols[h.c]) cols[h.c] = { name: String(h.cn || h.c).replace(/ ·.*$/, ''), n: 0 }; cols[h.c].n++; });
    $('#gsum').innerHTML = L.length ? `
      <div class="gbar" role="img" aria-label="توزع الدرجات">${GK.filter(k => cnt[k]).map(k => `<i class="gc-${gcls8(k)}" style="width:${(cnt[k] / tot * 100).toFixed(2)}%" title="${esc(GL[k])}: ${cnt[k]}"></i>`).join('')}</div>
      <div class="glegend">${GK.filter(k => cnt[k]).map(k => `<span><i class="gc-${gcls8(k)}"></i>${esc(GL[k])} <b>${cnt[k]}</b></span>`).join('')}</div>
      <div class="gcols">${Object.values(cols).sort((a, b) => b.n - a.n).map(c => `<span class="gcol">${esc(c.name)} <b>${c.n}</b></span>`).join('')}</div>
      <div class="gbtns"><button type="button" data-gall="open">فتح كل المجموعات</button><button type="button" data-gall="close">طيّ كل المجموعات</button></div>` : '';
    GR8.open = GR8.open || new Set();
    const groups = new Map();
    L.forEach(h => { if (!groups.has(h.c)) groups.set(h.c, { name: String(h.cn || h.c).replace(/ ·.*$/, ''), rows: [] }); groups.get(h.c).rows.push(h); });
    const topOf8 = c => ['bukhari', 'muslim'].includes(c) ? 'sahih' : (['abudawud', 'tirmidhi', 'nasai', 'ibnmajah'].includes(c) ? 'sunan' : 'other');
    const TOPN8 = { sahih: 'الصحاح', sunan: 'السنن', other: 'مصادر أخرى' };
    GR8.keys = [...groups.keys()];
    ['sahih', 'sunan', 'other'].filter(t => GR8.keys.some(c => topOf8(c) === t)).forEach(t => GR8.keys.push('T:' + t));
    if (q) GR8.keys.forEach(c => GR8.open.add(c));
    const rk8 = c => { const i = ['bukhari', 'muslim', 'abudawud', 'tirmidhi', 'nasai', 'ibnmajah'].indexOf(c); return i < 0 ? 99 : i; };
    GR8.keys.sort((a, b) => rk8(a) - rk8(b));
    const rowH = h => `<details class="wh"><summary><b>${esc(h.cn)}</b> <small>رقم ${esc(String(h.no))}</small> <span class="gtag gc-${gcls8(gradeKey8(h.status))}">${esc(gtxt8(gradeKey8(h.status)))}</span></summary><p>${esc(htext(h))}</p><small class="src">المصدر: ${esc(h.cn)} · رقم ${esc(String(h.no))}</small><small class="grade">${esc(h.status)}</small></details>`;
    const bookH = ([c, g]) => {
      const on = GR8.open.has(c);
      return `<div class="gg${on ? ' on' : ''}"><button type="button" class="gg-h" data-gg="${esc(c)}" aria-expanded="${on}"><span class="gg-t"><b>${esc(g.name)}</b> <small>${CNT(g.rows.length, 'حديث')}</small></span><span class="gg-a">${on ? 'إخفاء النتائج' : 'عرض النتائج'}</span></button>${on ? `<div class="gg-b">${g.rows.map(rowH).join('')}</div>` : ''}</div>`;
    };
    const topsH = ['sahih', 'sunan', 'other'].map(t => {
      const books = [...groups].filter(([c]) => topOf8(c) === t).sort((x, y) => rk8(x[0]) - rk8(y[0]));
      if (!books.length) return '';
      const n = books.reduce((sum, [, g]) => sum + g.rows.length, 0);
      const on = GR8.open.has('T:' + t);
      return `<div class="gg gg-top${on ? ' on' : ''}"><button type="button" class="gg-h" data-gg="T:${t}" aria-expanded="${on}"><span class="gg-t"><b>${TOPN8[t]}</b> <small>${CNT(books.length, 'كتاب')} · ${CNT(n, 'حديث')}</small></span><span class="gg-a">${on ? 'إخفاء' : 'عرض'}</span></button>${on ? `<div class="gg-b">${books.map(bookH).join('')}</div>` : ''}</div>`;
    }).join('');
    $('#glist').innerHTML = topsH || '<p class="muted">لا نتائج</p>';
    $('#gmore').hidden = true;
  }
  $('#glist').addEventListener('click', e => {
    const b = e.target.closest('[data-gg]'); if (!b) return;
    const c = b.dataset.gg;
    GR8.open.has(c) ? GR8.open.delete(c) : GR8.open.add(c);
    drawGrades8();
  });
  $('#gsum').addEventListener('click', e => {
    const b = e.target.closest('[data-gall]'); if (!b) return;
    if (b.dataset.gall === 'open') (GR8.keys || []).forEach(c => GR8.open.add(c));
    else GR8.open.clear();
    drawGrades8();
  });
  $('#gmore').addEventListener('click', () => { GR8.n += GR8_PAGE; drawGrades8(); });
  $('#gcol').addEventListener('change', drawGrades8);
  $('#ggr').addEventListener('change', drawGrades8);
  $('#gq').addEventListener('input', drawGrades8);
  $('#btree').addEventListener('click', e => {
    const b = e.target.closest('[data-open-belly]'); if (!b) return;
    openEntry('texts');
    $('#wbel').value = b.dataset.openBelly;
    bellyShow();
  });
  function wahySearch() {
    const W = D.wahy, q = wnorm($('#wq').value), src = document.querySelector('#wsrc .on')?.dataset.ws || 'all';
    const Q = [...W.quran.lexical, ...W.quran.tafsir].filter(() => src !== 'hadith');
    const H = W.hadith.filter(() => src !== 'quran');
    const qh = Q.filter(a => !q || wnorm(a.text).includes(q));
    const hh = H.filter(h => !q || wnorm(h.text || '').includes(q) || wnorm(h.cn).includes(q));
    const total = qh.length + hh.length;
    const shown = [...qh.map(a => `<p>﴿${esc(a.text)}﴾ <small>(${a.s}:${a.a})</small></p>`), ...hh.slice(0, 40).map(h => `<details class="wh"><summary><b>${esc(h.cn)}</b> <small>رقم ${esc(String(h.no))}</small></summary><p>${esc(htext(h))}</p><small class="src">المصدر: ${esc(h.cn)} · رقم ${esc(String(h.no))}</small><small class="grade">${esc(h.status)}</small></details>`)].join('');
    $('#wres').innerHTML = shown || '<p class="muted">لا نتائج</p>';
    $('#wcount').textContent = `${total} نصًّا` + (hh.length > 40 ? ` (يُعرض أول 40 من الحديث، فضيّق البحث)` : '') + txNote();
  }
  function bindTexts() {
    $('#wq').addEventListener('input', wahySearch);
    $('#wbel').addEventListener('change', bellyShow);
    $('#wbq').addEventListener('input', bellyShow);
    bellyShow();
    $('#wsrc').addEventListener('click', e => {
      const b = e.target.closest('[data-ws]'); if (!b) return;
      $$('#wsrc button').forEach(x => x.classList.toggle('on', x === b));
      wahySearch();
    });
    wahySearch();
  }
  /* طيّ أقسام نصوص الأنصار الطويلة: العنوان والعدد يظهران، والمحتوى عند الطلب. يبقى مفتوحًا البحث والبطون لأنهما أداة العمل */
  function foldTexts() {
    const keep = /بحث في النصوص|تُراجع أرقام|بطون الأوس والخزرج/;
    $$('#pdBody > .pd-sec').forEach(sec => {
      const h = sec.querySelector(':scope > h4');
      if (!h || keep.test(h.textContent)) return;
      const d = document.createElement('details');
      d.className = 'fold';
      const sm = document.createElement('summary');
      sec.replaceWith(d);
      sm.appendChild(h);
      d.appendChild(sm);
      d.appendChild(sec);
    });
  }
  function openEntry(k) {
    const [title, body] = ENTRY[k];
    openDialog(title, body(), k === 'texts' ? { rebind: bindTexts } : k === 'narrative' ? { rebind: bindNarr8 } : {});
    if (k === 'texts') foldTexts();
  }
  $$('[data-entry]').forEach(b => b.addEventListener('click', () => openEntry(b.dataset.entry)));
  $('#geoMap').addEventListener('click', () => openMap('all'));
  /* ===== تجربة أوضح: ثلاثة أبواب، وقصة في سبع محطات، وأُسر الأنصار ببطاقة لكل أسرة ===== */
  const AR = NUM;
  const NOW_C = new Set(D.fams.flatMap(f => f.s.filter(s => s.k === 'معاصر').map(s => s.c)));
  const HS = { on: false, i: 0, t0: 0, auto: true, timer: 0 };
  const HL = { refresh() {}, kick() {}, vis: () => true };
  /* المحطات السبع: كل محطة بجملة واحدة، ومواضعها على الخريطة المضيئة (خط الطول، خط العرض، الاسم) */
  const STORY7 = [
    { era: 'قبل الإسلام', t: 'الوصول', p: 'الأوس والخزرج، قبيلتان من الأزد، خرجتا من اليمن واستقرتا في يثرب.', go: 'in', pts: [[45.32, 15.46, 'مأرب']], col: '#e4bb62', med: 'يثرب', map: 'roots' },
    { era: 'قبل الهجرة', t: 'البيعة', p: 'يبايعون النبي صلى الله عليه وسلم في العقبة الأولى والعقبة الثانية، ويدعونه للهجرة إليهم.', go: 'link', pts: [[39.89, 21.41, 'العقبة']], col: '#e4bb62', med: 'يثرب', map: 'prophet' },
    { era: 'سنة 1 هـ', t: 'النصرة', p: 'احتفوا بهجرة رسول الله صلى الله عليه وسلم، وآووا المهاجرين في بيوتهم وأشركوهم في ثمر نخلهم، ونصروا الله ورسوله، فسمّاهم الله «الأنصار».', go: 'in', pts: [[39.83, 21.42, 'مكة']], col: '#5fd3b8', ring: true, map: 'prophet' },
    { era: 'سنة 15 - 52 هـ', t: 'الخروج من المدينة', p: 'خرج كثير منهم مع الفتوحات الإسلامية للجهاد والتعليم والقضاء والولاية، واستقروا في الشام والعراق ومصر.', go: 'out', pts: [[36.3, 33.51, 'الشام'], [44.4, 32.0, 'الكوفة'], [47.8, 30.5, 'البصرة'], [31.23, 30.0, 'مصر']], col: '#5fd3b8', map: 'out' },
    { era: 'سنة 63 هـ', t: 'وقعة الحرّة', p: 'قاتلوا جيش يزيد بن معاوية وانهزموا، ثم خرج كثير منهم بعد انكسار المدينة وتفرقوا.', go: 'scatter', col: '#f0a078', map: 'out' },
    { era: 'القرن 2 - 13 للهجرة', t: 'الانتشار', p: 'خرجت معظم أسرهم من المدينة وتفرقوا بين الأندلس والمغرب ومصر والشام والعراق وفارس والسودان واليمن ونجد.', go: 'out', pts: [[-4.78, 37.88, 'الأندلس'], [-5.0, 34.03, 'المغرب'], [31.23, 30.0, 'مصر'], [36.3, 33.51, 'الشام'], [44.4, 33.3, 'العراق'], [52.5, 29.6, 'فارس'], [32.5, 15.6, 'السودان'], [43.3, 14.2, 'اليمن'], [46.7, 24.7, 'نجد']], col: '#5fd3b8', map: 'out' },
    { era: 'اليوم', t: 'الأثر', p: `${AR(D.fams.length)} أسرة في ${AR(NOW_C.size)} دولة ينتسبون إلى الأنصار، ولكل أسرة دليلها: وثيقة، أو كتاب، أو رواية متوارثة.`, go: 'today', col: '#e4bb62', map: 'today' },
  ];
  const STAY = 22;
  const markSeen = () => { try { localStorage.setItem('atlas:seen', '1'); } catch (e) { /* تخزين محجوب */ } };
  const focusQuiet = el => { if (el && el.focus) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } } };
  function goSec(id) {
    const h = VW.show(document.getElementById(id)); if (!h) return;
    const s = h.closest('section') || h, nav = $('.secnav'), bar = $('.bar');
    const top = s.getBoundingClientRect().top + scrollY - ((nav ? nav.offsetHeight : 0) + (bar ? bar.offsetHeight : 0) + 14);
    scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
  }

  /* --- الأبواب --- */
  $('#doorN').textContent = AR(D.fams.length) + ' أسرة';
  (function doorsInit() {
    let seen = false;
    try { seen = localStorage.getItem('atlas:seen') === '1'; } catch (e) { /* تخزين محجوب */ }
    if (seen) $('#heroQ').textContent = 'أهلًا بعودتك. بماذا نبدأ؟';
    $('#heroStart').addEventListener('click', () => storyOpen(0));
    $('#heroFams').addEventListener('click', () => VW.go('fams'));
    $('#heroMap').addEventListener('click', () => VW.go('research'));
  })();
  function researchOpen() {
    markSeen();
    openMap('layers');
    const m = $('#lmore'); if (m) m.open = true;
  }

  /* --- القصة على الخريطة المضيئة --- */
  /* «المجلس»: القصة بصوت راوٍ. كل محطة تسجيل في assets/majlis/ بترتيب المحطات، وتنتقل المحطة حين ينتهي صوتها.
     وما دامت القائمة فارغة تبقى القصة صامتة كما هي، ويبقى زر الصوت مخفيًا */
  const MAJLIS = { files: [] };
  /* نص الراوي: يظهر لمن لا يسمع، ويطابق التسجيل */
  const SAY7 = [
    'قبل الإسلام بزمن طويل، كانت الأزد في اليمن. وتقول الأخبار إنه لمّا تصدّع سدّ مأرب تفرّقوا في البلاد، وطلع منهم الأوس والخزرج، أبناء حارثة بن ثعلبة. مشوا شمال لين وصلوا يثرب، واحة نخل وماء، فنزلوها جيرانًا ليهودها، وبنوا فيها آطامهم، وصارت ديارهم. ومن هنا تبدأ القصة.',
    'مرّت السنين، وبين الأوس والخزرج حروب طويلة. وفي موسم الحج لقي ستة من الخزرج النبي صلى الله عليه وسلم عند العقبة في منى، فسمعوا منه وآمنوا. ورجعوا السنة اللي بعدها اثنا عشر رجلًا فبايعوه، وبعدها بسنة جاه ثلاثة وسبعون رجلًا وامرأتان، فبايعوه على النصرة، ودعوه إلى مدينتهم.',
    'وهاجر النبي صلى الله عليه وسلم من مكة إلى يثرب، وصار اسمها المدينة. واستقبل أهلها المهاجرين اللي تركوا بيوتهم وأموالهم، وآخى النبي بينهم، فآووهم في بيوتهم، وقالوا: يا رسول الله، اقسم النخل بيننا وبينهم. قال: لا. فأشركوهم في ثمره. وسمّاهم الله في كتابه الأنصار، وقال عنهم النبي: لولا الهجرة لكنت امرأً من الأنصار.',
    'وبعد وفاة النبي ما بقي الأنصار كلهم في المدينة. طلعوا مع الفتوح، وما طلعوا مقاتلين بس، طلعوا معلّمين وقضاة. عبادة بن الصامت يعلّم القرآن في الشام ويقضي في فلسطين، وأبو الدرداء قاضي دمشق، وقرظة بن كعب يعلّم أهل الكوفة. وأبو أيوب الأنصاري وصل أسوار القسطنطينية، ودُفن عندها.',
    'وفي سنة ثلاث وستين صارت وقعة الحرّة. دخل جيش يزيد المدينة، وكان عبد الله بن حنظلة في مقدّمة الأنصار، فقدّم عياله واحد بعد واحد حتى قُتلوا، ثم قُتل. وعدّ خليفة بن خياط من قتلى الأنصار مئة وثلاثة وسبعين رجلًا. بيوتٌ فقدت رجالها، وكثير ممن بقي تفرّقوا في البلاد.',
    'ومع القرون تجذّرت أسر الأنصار بعيد عن المدينة. في الأندلس صاروا من أكثر القبائل، وانتسب بنو الأحمر ملوك غرناطة إلى الخزرج. وتعجّب المؤرخ ابن سعيد المغربي في زمانه: النسب الأنصاري نادر في المدينة، وكثير في الأندلس. وفي المغرب واليمن ونجد والسودان بقيت أسر تحفظ نسبها، جيلًا بعد جيل.',
    'واليوم يجمع هذا الأطلس أكثر من مئة وستين أسرة في أكثر من عشرين دولة، تنتسب كلها إلى الأنصار. وكل أسرة معها دليلها: وثيقة، أو كتاب، أو رواية الأسرة، ونقول لك بوضوح أيّها. دوّر على أسرتك، أو أي أسرة تعرفها، وشف رحلتها ودليلها. القصة ما خلصت.',
  ];
  const AU = { el: null, pre: null, ok: MAJLIS.files.length === STORY7.length, snd: true, cur: -1, dur: 0, blocked: false, err: false };
  try { AU.snd = localStorage.getItem('atlas:mute') !== '1'; } catch (e) { /* تخزين محجوب */ }
  const voiced = () => AU.ok && AU.snd && !AU.blocked && !AU.err;
  function auEl() {
    if (AU.el) return AU.el;
    const a = AU.el = new Audio(); a.preload = 'auto';
    a.addEventListener('loadedmetadata', () => { if (AU.cur === HS.i && isFinite(a.duration)) { AU.dur = a.duration; progSync(); } });
    a.addEventListener('ended', () => {
      if (!HS.on || AU.cur !== HS.i || !HS.auto || HS.i >= STORY7.length - 1) return;
      clearTimeout(HS.timer); HS.timer = setTimeout(storyAdvance, 1200);
    });
    a.addEventListener('error', () => { if (!AU.ok) return; AU.err = true; sndSync(); storySchedule(); progSync(); });
    return a;
  }
  function auPlay(fromStart) {
    if (!voiced() || !HS.on || !HS.auto) return;
    const a = auEl();
    if (AU.cur !== HS.i) { AU.cur = HS.i; AU.dur = 0; a.src = MAJLIS.files[HS.i]; }
    else if (fromStart) { try { a.currentTime = 0; } catch (e) { /* قبل التحميل */ } }
    const p = a.play();
    if (p && p.catch) p.catch(e => { if (e && e.name === 'AbortError') return; AU.blocked = true; sndSync(); storySchedule(); progSync(); });
    const nx = MAJLIS.files[HS.i + 1];
    if (nx) { if (!AU.pre) { AU.pre = new Audio(); AU.pre.preload = 'auto'; } AU.pre.src = nx; }
  }
  function auStop() { if (AU.el) AU.el.pause(); }
  const SND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  const SND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/></svg>';
  function sndSync() {
    const b = $('#hsSnd'); if (!b) return;
    b.hidden = !AU.ok || AU.err;
    const on = voiced();
    b.innerHTML = on ? SND_ON : SND_OFF;
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'أسكت صوت الراوي' : 'اسمع صوت الراوي');
  }
  if (AU.ok) { const d = $('#heroStart .door-dur'); if (d) d.textContent = '3 دقائق · بصوت راوٍ'; }
  function progSync() {
    const last = HS.i === STORY7.length - 1, v = voiced();
    $('#hsProg').style.setProperty('--hsd', (v && AU.dur ? AU.dur + (last ? 0 : 1.2) : STAY) + 's');
    $('#hsProg').innerHTML = STORY7.map((_, k) => `<i class="${k < HS.i ? 'done' : k === HS.i ? 'on' + (v ? (AU.dur ? '' : ' wait') : (last || !HS.auto ? ' still' : '')) : ''}"></i>`).join('');
  }
  function storyRender() {
    const s = STORY7[HS.i], n = STORY7.length, last = HS.i === n - 1;
    $('#hsEra').innerHTML = `<em>${AR(HS.i + 1)} / ${AR(n)}</em>${esc(s.era)}`;
    $('#hsT').textContent = s.t;
    $('#hsP').textContent = s.p;
    const say = $('#hsSay'); if (say) { say.hidden = !AU.ok; $('#hsSayP').textContent = SAY7[HS.i] || ''; }
    $('#hsActs').innerHTML = last
      ? '<button type="button" class="pri" data-hs="fams">تعرّف على أُسر الأنصار</button><button type="button" data-hs="again">أعد القصة</button><button type="button" data-hs="map" aria-label="استكشف الخريطة: افتحها كاملة">استكشف الخريطة</button>'
      : `<button type="button" data-hs="prev"${HS.i ? '' : ' disabled'}>السابقة</button><button type="button" class="pri" data-hs="next">التالية ‹</button><button type="button" data-hs="map" aria-label="استكشف الخريطة: افتحها على هذه المحطة">استكشف الخريطة</button>`;
    progSync();
    const c = $('#hsCard'); c.classList.remove('swap'); void c.offsetWidth; c.classList.add('swap');
  }
  function ppSync() {
    const b = $('#hsPP');
    b.textContent = HS.auto ? '❚❚' : '▶';
    b.setAttribute('aria-pressed', String(!HS.auto));
    b.setAttribute('aria-label', HS.auto ? (voiced() ? 'أوقف الراوي مؤقتًا' : 'أوقف التقدّم التلقائي') : (voiced() ? 'أكمل مع الراوي' : 'شغّل التقدّم التلقائي'));
    $('#hs').classList.toggle('paused', !HS.auto);
  }
  function storyPause() { HS.auto = false; clearTimeout(HS.timer); auStop(); ppSync(); if (!voiced()) progSync(); }
  /* ينتقل إلى المحطة التالية إن كان الزائر ما زال يشاهد، وإلا يتوقف حتى يعود */
  function storyAdvance() {
    if (!HS.on) return;
    if (HL.vis() && !document.hidden && $('#sheet').hidden && $('#fsh').hidden) storyGo(HS.i + 1);
    else storyPause();
  }
  function storySchedule() {
    clearTimeout(HS.timer);
    if (!HS.on || !HS.auto || HS.i >= STORY7.length - 1 || voiced()) return;
    HS.timer = setTimeout(storyAdvance, STAY * 1000);
  }
  function storyGo(i) {
    clearTimeout(HS.timer);
    HS.i = Math.max(0, Math.min(STORY7.length - 1, i));
    HS.t0 = performance.now();
    if (AU.cur !== HS.i) AU.dur = 0;
    auStop();
    storyRender(); HL.kick();
    if (voiced()) auPlay(true); else storySchedule();
  }
  function storyOpen(i) {
    markSeen();
    const hero = $('header.hero');
    HS.on = true; AU.err = false;
    HS.auto = voiced() ? true : !reduce;
    hero.classList.add('hs-on'); $('#hs').hidden = false; ppSync(); sndSync();
    HL.refresh();
    const bar = $('.bar'), top = hero.getBoundingClientRect().top + scrollY - ((bar ? bar.offsetHeight : 0) + 6);
    scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
    storyGo(i || 0);
    setTimeout(() => focusQuiet($('#hsActs .pri')), 60);
  }
  function storyClose() {
    if (!HS.on) return;
    HS.on = false; clearTimeout(HS.timer); auStop();
    $('header.hero').classList.remove('hs-on'); $('#hs').hidden = true;
    HL.refresh();
    focusQuiet($('#heroStart'));
  }
  $('#hsActs').addEventListener('click', e => {
    const b = e.target.closest('[data-hs]'); if (!b) return;
    const k = b.dataset.hs;
    if (k === 'next') storyGo(HS.i + 1);
    else if (k === 'prev') storyGo(HS.i - 1);
    else if (k === 'again') { HS.auto = voiced() ? true : !reduce; ppSync(); storyGo(0); }
    else if (k === 'fams') { storyPause(); fshOpen(); }
    else if (k === 'map') { storyPause(); progSync(); openMap('layers'); presetApply(STORY7[HS.i].map); }
    if (k === 'next' || k === 'prev' || k === 'again') focusQuiet($('#hsActs .pri') || b);
  });
  $('#hsPP').addEventListener('click', () => {
    if (HS.auto) { storyPause(); return; }
    HS.auto = true; ppSync();
    if (voiced()) { const a = AU.el; if (a && AU.cur === HS.i && !a.ended && a.currentTime > 0) { const p = a.play(); if (p && p.catch) p.catch(() => {}); } else auPlay(true); }
    else { progSync(); storySchedule(); }
  });
  $('#hsSnd').addEventListener('click', () => {
    if (AU.blocked) { AU.blocked = false; AU.snd = true; } else AU.snd = !AU.snd;
    try { localStorage.setItem('atlas:mute', AU.snd ? '0' : '1'); } catch (e) { /* تخزين محجوب */ }
    clearTimeout(HS.timer); sndSync();
    if (voiced()) { HS.auto = true; ppSync(); AU.dur = AU.el && AU.cur === HS.i && isFinite(AU.el.duration) ? AU.el.duration : 0; progSync(); auPlay(true); }
    else { auStop(); ppSync(); progSync(); storySchedule(); }
  });
  /* يتوقف الراوي إذا غادر الزائر الصفحة أو مرّر بعيدًا عن الخريطة */
  document.addEventListener('visibilitychange', () => { if (document.hidden && HS.on && HS.auto) storyPause(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { if (HS.on && HS.auto && !es[0].isIntersecting) storyPause(); }, { threshold: 0 }).observe($('header.hero'));
  $('#hsX').addEventListener('click', storyClose);
  $('header.hero').addEventListener('keydown', e => {
    if (!HS.on) return;
    if (e.key === 'Escape') { e.preventDefault(); storyClose(); }
    else if (e.key === 'ArrowLeft' && !e.target.closest('input')) { e.preventDefault(); storyGo(HS.i + 1); }
    else if (e.key === 'ArrowRight' && !e.target.closest('input')) { e.preventDefault(); storyGo(HS.i - 1); }
  });

  /* --- القصة المختصرة، والرحلة الكاملة خلف زر --- */
  $('#s7tl').innerHTML = STORY7.map((s, i) => `<li><span class="dot" aria-hidden="true">${AR(i + 1)}</span><button type="button" data-s7="${i}" aria-label="المحطة ${AR(i + 1)}: ${esc(s.t)}، شاهدها على الخريطة"><span class="era">${esc(s.era)}</span><b>${esc(s.t)}</b><span class="p">${esc(s.p)}</span></button></li>`).join('');
  $('#s7tl').addEventListener('click', e => { const b = e.target.closest('[data-s7]'); if (b) storyOpen(+b.dataset.s7); });
  $('#s7play').addEventListener('click', () => storyOpen(0));
  $('#s7fams').addEventListener('click', () => fshOpen());
  $('#s7full').addEventListener('click', () => unfoldSalt(true));
  let saltReady = false;
  function unfoldSalt(go) {
    const sec = $('#h-open'); if (!sec) return;
    if (sec.classList.contains('fold')) {
      sec.classList.remove('fold');
      const b = $('#s7full'); b.setAttribute('aria-expanded', 'true'); b.textContent = 'القصة الكاملة ↓';
      if (!saltReady) { saltReady = true; saltInit(); }
      dispatchEvent(new Event('resize'));
    }
    if (go) requestAnimationFrame(() => VW.show(sec).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }));
  }
  document.addEventListener('click', e => { const a = e.target.closest('a[href="#h-open"]'); if (a) { e.preventDefault(); unfoldSalt(true); } });

  /* --- دليل النسب بكلام بسيط --- */
  function EVOf(bs) {
    bs = bs || '';
    /* أعلى المراتب: وثيقة مؤرخة ومعها مصدر مدوّن مستقل */
    if (/وثيقة ومصدر/.test(bs)) return { c: 'ev-both', l: 'ثابتة بوثيقة ومصدر مدوّن', r: -1, d: 'نسبها ثابت بأمرين معًا: وثيقة قديمة، ومصدر مدوّن مستقل.' };
    if (/وثيقة/.test(bs)) return { c: 'ev-doc', l: 'ثابتة بوثيقة', r: 0, d: 'نسبها ثابت بوثيقة أسرية مؤرخة.' };
    if (/مصدر مدوّن|مصادر قديمة/.test(bs)) return { c: 'ev-book', l: 'ثابتة بمصدر مدوّن', r: 1, d: 'نسبها ثابت بمصدر مدوّن.' };
    if (/رواية الأسرة/.test(bs)) return { c: 'ev-oral', l: 'بحسب رواية الأسرة', r: 2, d: 'تذكر الأسرة جدًّا مسمّى من الأنصار، ونسبها قائم على روايتها.' };
    if (/فرع من/.test(bs)) return { c: 'ev-oral', l: 'فرع من أسرة في الأطلس', r: 3, d: 'هي فرع من أسرة أنصارية مذكورة في الأطلس.' };
    if (/رواية/.test(bs)) return { c: 'ev-oral', l: 'رواية منقولة', r: 4, d: 'نسبها قائم على رواية منقولة.' };
    if (/عامة/.test(bs)) return { c: 'ev-oral', l: 'نسبة عامة تحتاج تفصيلًا', r: 5, d: 'تُنسب إلى الأنصار نسبة عامة، بلا جدّ مسمّى بعد.' };
    return { c: 'ev-oral', l: bs || 'لم يُذكر الدليل', r: 6, d: '' };
  }
  function BSN(k) { return /^فرع من/.test(k || '') ? 'فرع من أسرة في الأطلس' : k; }
  function bsTxt(f) { return EVF(f).l; }
  /* الفرع يتبع دليل أسرته الأم، فيُقال على ماذا تقوم: وثيقة أو مصدر، أو روايتها */
  function rootFam8(f) { const seen = new Set(); while (f && f.par && byId[f.par] && EVOf(f.bs).r === 3 && !seen.has(f.id)) { seen.add(f.id); f = byId[f.par]; } return f; }
  function EVF(f) {
    const v = EVOf(f.bs);
    if (v.r === 2 && !f.c) return { ...v, d: 'تنتسب الأسرة إلى الأنصار، ونسبها قائم على روايتها.' };
    if (v.r !== 3) return v;
    const m = rootFam8(f), r = EVOf(m.bs).r;
    return r <= 1 ? { ...v, k: 'doc', l: 'فرع من أسرة موثّقة', d: `هي فرع من «${m.n}»، ونسب الأسرة الأم ${r < 0 ? 'ثابت بوثيقة ومصدر مدوّن معًا' : r ? 'ثابت بمصدر مدوّن' : 'ثابت بوثيقة أسرية مؤرخة'}.` }
      : { ...v, k: 'oral', l: 'فرع من أسرة على روايتها', d: `هي فرع من «${m.n}»، ونسب الأسرة الأم قائم على روايتها.` };
  }
  const evBadge = f => { const v = EVF(f); return `<span class="evb ${v.c}"><i></i>${esc(v.l)}</span>`; };
  /* الجدّ كما يُعرض، ومعه قيده إن وُجد: «على المشهور» */
  const ancTxt = f => f.c + (f.cq ? '، ' + f.cq : '');
  const nowPlaces = f => { const seen = new Set(); return f.s.filter(s => s.k === 'معاصر').map(s => s.b || s.p).filter(x => x && !seen.has(x) && seen.add(x)); };
  const placesTxt = L => L.length <= 3 ? L.join('، ') : L.slice(0, 2).join('، ') + ` و${AR(L.length - 2)} غيرها`;

  /* --- أُسر الأنصار: البحث --- */
  const qn = s => norm(s).toLowerCase().replace(/[^ء-ي0-9a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const skel = s => qn(s).replace(/(^| )ال/g, '$1').replace(/[اويءئؤ ]/g, '');
  let FIDX = null;
  const FS = { q: '', t: '', n: 40, f: null, last: null, img: null, back: null };
  function fidx() {
    if (!FIDX) FIDX = D.fams.map(f => ({
      f, n: qn(f.n), all: qn([f.n, f.sub, (f.subs || []).join(' '), f.c, f.b, f.pa].filter(Boolean).join(' ')),
      sk: [f.n, f.sub, ...(f.subs || [])].filter(Boolean).map(skel).join(' '), r: EVOf(f.bs).r,
    }));
    return FIDX;
  }
  function fshSearch() {
    const raw = qn(FS.q).replace(/^ال /, ''), sk = skel(FS.q);
    let L = fidx().filter(x => !FS.t || tribeKey(x.f.t) === FS.t);
    if (raw) {
      L = L.map(x => {
        let sc = -1;
        if (x.n.startsWith(raw) || x.n.startsWith('ال ' + raw) || x.n.startsWith('ال' + raw)) sc = 0;
        else if (x.n.includes(raw)) sc = 1;
        else if (x.all.includes(raw)) sc = 2;
        else if (sk.length >= 3 && x.sk.includes(sk)) sc = 3;
        return [x, sc];
      }).filter(([, sc]) => sc >= 0).sort((a, b) => a[1] - b[1] || a[0].r - b[0].r || a[0].f.n.localeCompare(b[0].f.n, 'ar')).map(([x]) => x);
    } else L = L.slice().sort((a, b) => a.r - b.r || a.f.n.localeCompare(b.f.n, 'ar'));
    return L.map(x => x.f);
  }
  function fshRender() {
    const L = fshSearch(), total = D.fams.length;
    $('#fshHint').textContent = FS.q.trim()
      ? (L.length === 1 ? 'أسرة واحدة تطابق بحثك' : L.length === 2 ? 'أسرتان تطابقان بحثك' : L.length ? `${AR(L.length)} ${L.length <= 10 ? 'أسر' : 'أسرة'} تطابق بحثك` : '')
      : `يبحث في ${AR(total)} أسرة وفروعها، وفي أسماء الأجداد والبطون. الأسر الأوثق دليلًا أولًا.`;
    if (!L.length) {
      $('#fshRes').innerHTML = '<div class="fsh-none"><b>لم نجد أسرة بهذا الاسم.</b><br>جرّب جزءًا من الاسم، أو اسم الجدّ أو البطن. والأطلس يضمّ الأسر التي لها دليل نسب مذكور، ويُحدَّث كلما ثبت جديد.</div>' + addFamHTML(FS.q);
      return;
    }
    const rows = L.slice(0, FS.n).map(f => {
      const now = placesTxt(nowPlaces(f));
      const line = [f.t, f.b, now ? `اليوم في ${now}` : ''].filter(Boolean).join(' · ');
      return `<button type="button" class="fr" data-fk="${esc(f.id)}"><span><b>${esc(f.n)}</b><small>${esc(line)}</small>${evBadge(f)}</span><span class="go" aria-hidden="true">دليلها ‹</span></button>`;
    }).join('');
    $('#fshRes').innerHTML = rows + (L.length > FS.n ? `<button type="button" class="fsh-more" id="fshMore">اعرض ${AR(Math.min(40, L.length - FS.n))} أسرة أخرى</button>` : '');
  }
  function stepsSync(view) {
    $$('#fshSteps button').forEach(b => {
      const k = +b.dataset.step;
      b.classList.toggle('done', view === 'card' && k === 1);
      b.disabled = view === 'find' && k > 1;
      if ((view === 'find' && k === 1) || (view === 'card' && k === FS.step)) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  }
  function fshFind() {
    FS.f = null; FS.img = null;
    $('#fshFind').hidden = false; $('#fshCard').hidden = true; $('#fshCard').innerHTML = '';
    stepsSync('find'); fshRender();
    try { if (/^#fam-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* بيئة مقيّدة */ }
  }
  function fshOpen(fid) {
    markSeen();
    const box = $('#fsh');
    if (box.hidden) { FS.last = document.activeElement; box.hidden = false; document.documentElement.style.overflow = 'hidden'; }
    if (fid && byId[fid]) fshCard(fid);
    else { fshFind(); focusQuiet($('#fshQ')); }
  }
  function fshClose() {
    const box = $('#fsh'); if (box.hidden) return;
    box.hidden = true; document.documentElement.style.overflow = '';
    try { if (/^#fam-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* بيئة مقيّدة */ }
    focusQuiet(FS.last);
  }
  /* من فتح الخريطة أو الملف الكامل من بطاقة أسرة يعود إليها عند الإغلاق، ومن انتقل إلى مكان آخر لا يعود */
  function fshReturn(closed) {
    if (!FS.back) return;
    setTimeout(() => {
      if (!FS.back || !$('#pdlg').hidden || !$('#sheet').hidden || !$('#fsh').hidden) return;
      const b = FS.back, l = FS.last; FS.back = null;
      if (closed) { fshOpen(b.id); FS.last = l; $('#fshBody').scrollTop = b.y; }
    }, 0);
  }
  document.addEventListener('click', e => fshReturn(!!e.target.closest('#closeMap, #scrim, #pdlg [data-close]')), true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fshReturn(true); }, true);
  $('#fshQ').addEventListener('input', e => { FS.q = e.target.value; FS.n = 40; fshRender(); $('#fshBody').scrollTop = 0; });
  $('#fshFilt').addEventListener('click', e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    FS.t = b.dataset.t; FS.n = 40;
    $$('#fshFilt button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    fshRender();
  });
  $('#fsh').addEventListener('click', e => {
    if (e.target.closest('[data-fx]')) { fshClose(); return; }
    if (e.target.closest('#fshMore')) { FS.n += 40; fshRender(); return; }
    const r = e.target.closest('[data-fk]'); if (r) { fshCard(r.dataset.fk); return; }
    const st = e.target.closest('[data-step]');
    if (st && !st.disabled && FS.f) {
      const k = +st.dataset.step;
      if (k === 1) { fshFind(); focusQuiet($('#fshQ')); return; }
      FS.step = k; stepsSync('card');
      const t = k === 2 ? $('#fshCard .fk-map, #fshCard .fk-route') : $('#fshCard .fk-ev');
      if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    }
  });
  $('#fsh').addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); fshClose(); return; }
    if (e.key !== 'Tab') return;
    const F = [...$('#fshPanel').querySelectorAll('button:not([disabled]), input, [href]')].filter(x => x.offsetParent !== null);
    if (!F.length) return;
    if (e.shiftKey && document.activeElement === F[0]) { e.preventDefault(); F[F.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === F[F.length - 1]) { e.preventDefault(); F[0].focus(); }
  });

  /* --- بطاقة الأسرة: رحلتها ودليل نسبها، قابلة للمشاركة --- */
  const MED_PT = (() => { const q = D.places.find(x => x.p === 'المدينة المنورة' && x.x != null); return q ? [q.x, q.y] : null; })();
  /* مفتاح الخطوط: لا يُذكر إلا ما على الخريطة */
  function rtKey(f) {
    const L = rtLegs(f), g = (c, t) => `<span><i class="${c}"></i>${t}</span>`;
    return (L.some(l => l[2]) ? g('ok', 'انتقال مدوّن تاريخه') : '') + (L.some(l => !l[2]) ? g('un', 'انتقال لم يُدوَّن تاريخه') : '') + (rtA(f).some(q => !q[5]) ? g('now', 'اليوم') : '');
  }
  const RT_CH = { 3: ['الخروج من المدينة', '15–52هـ'], 5: ['رحلة الانتشار', 'ق2–13هـ'] };
  function famMapSVG(f) {
    const w = rtW(f), a = rtA(f), all = routePts(f); if (!all.length) return '';
    const vb = fit(all, 26, 110, 1.7), k = vb[2] / 360, many = a.length > 1, Q = [...w, ...a], m = w[0], ch = RT_CH[f.rt.ch];
    const old = [...w.slice(1), ...a.filter(q => q[5])], now = a.filter(q => !q[5]);
    return `<svg class="fk-map way" viewBox="${vb.map(v => v.toFixed(1)).join(' ')}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="طريق الأسرة من المدينة إلى مواضعها اليوم">
      <path d="${D.land}" fill="rgba(159,216,198,.10)" stroke="rgba(159,216,198,.28)" stroke-width="${0.6 * k}"/>
      ${rtLegs(f).map(([p, q, ok, arm]) => `<path d="${curve([p, q])}" fill="none" stroke="${ok ? '#e4bb62' : '#d98a63'}" stroke-width="${(arm && many ? 1.4 : 2.3) * k}"${ok ? '' : ` stroke-dasharray="${.1 * k} ${(arm && many ? 4 : 5) * k}"`} stroke-linecap="round"/>`).join('')}
      ${old.map(q => `<circle cx="${q[2]}" cy="${q[3]}" r="${2.8 * k}" fill="#e4bb62"/>`).join('')}<circle cx="${m[2]}" cy="${m[3]}" r="${10 * k}" fill="#e4bb62" opacity=".2"/><circle cx="${m[2]}" cy="${m[3]}" r="${3.6 * k}" fill="#e4bb62"/>
      ${now.map(q => `<circle cx="${q[2]}" cy="${q[3]}" r="${(many ? 7 : 10) * k}" fill="#5fd3b8" opacity=".22"/><circle cx="${q[2]}" cy="${q[3]}" r="${(many ? 3.2 : 3.8) * k}" fill="#5fd3b8"/>`).join('')}
      ${f.rt.lb.map(([i, x, y, d]) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${13 * k}" stroke-width="${3 * k}">${esc(rtName(Q[i]))}${d ? ` <tspan font-size="${11.5 * k}">${esc(rtDate(Q[i]))}</tspan>` : ''}</text>`).join('')}</svg>
      ${rtLegs(f).length ? `<p class="fk-key">${rtKey(f)}</p>` : ''}${f.rt.nt ? `<p class="fk-nt">${esc(f.rt.nt)}</p>` : ''}${ch ? `<button type="button" class="fk-ch" id="fkCh">أول انتقال مؤرخ لها في زمن «${ch[0]}» (<span class="nw">${ch[1]}</span>). <b>اقرأ الفصل ‹</b></button>` : ''}`;
  }
  /* أسرة لا طريق معلومًا لها: تعرض الخريطة مواضع أسر بطنها، ويُكتب صراحةً أنها ليست رحلة الأسرة نفسها */
  const gen8 = b => String(b).replace(/^بنو /, 'بني ');
  function bellySpread(f) {
    const P = routePts(f);
    /* مواضع متلاصقة على الخريطة لا يظهر بينها طريق */
    if (!f.b || P.some(a => P.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) >= 6))) return null;
    const M = new Map(), fams = D.fams.filter(x => x !== f && x.b === f.b && x.s.some(q => q.x != null));
    fams.forEach(x => { const now = x.s.filter(q => q.k === 'معاصر'); (now.length ? now : x.s).forEach(q => { if (q.x != null) M.set(Math.round(q.x) + ',' + Math.round(q.y), [q.x, q.y]); }); });
    return M.size >= 3 && MED_PT ? { b: f.b, n: fams.length, pts: [...M.values()] } : null;
  }
  function spreadSVG(f, B) {
    const own = routePts(f).pop(), many = f.s.filter(q => q.x != null).length > 1;
    const say = !own ? 'لم يُذكر لهذه الأسرة موضع مرسوم بعد.' : Math.hypot(own[0] - MED_PT[0], own[1] - MED_PT[1]) < 1 ? 'المعلوم من مواضع هذه الأسرة على الخريطة المدينة المنورة وحدها.' : many ? 'مواضع هذه الأسرة متقاربة، وتجمعها النقطة البيضاء.' : 'المعلوم عن هذه الأسرة موضع واحد على الخريطة، وهو النقطة البيضاء.';
    const vb = fit([MED_PT, ...B.pts, ...(own ? [own] : [])], 26, 110, 2.1), k = vb[2] / 360, m = MED_PT;
    return `<svg class="fk-map" viewBox="${vb.map(v => v.toFixed(1)).join(' ')}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="مواضع أسر ${esc(gen8(B.b))} على الخريطة">
      <path d="${D.land}" fill="rgba(159,216,198,.10)" stroke="rgba(159,216,198,.28)" stroke-width="${0.6 * k}"/>
      ${B.pts.map(p => `<path d="${curve([m, p])}" fill="none" stroke="#5fd3b8" stroke-opacity=".38" stroke-width="${1 * k}"/>`).join('')}
      ${B.pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="${2.8 * k}" fill="#5fd3b8"/>`).join('')}
      <circle cx="${m[0]}" cy="${m[1]}" r="${10 * k}" fill="#e4bb62" opacity=".2"/><circle cx="${m[0]}" cy="${m[1]}" r="${3.8 * k}" fill="#e4bb62"/>
      ${own ? `<circle cx="${own[0]}" cy="${own[1]}" r="${7.5 * k}" fill="none" stroke="#fff" stroke-width="${1.6 * k}"/><circle cx="${own[0]}" cy="${own[1]}" r="${3.4 * k}" fill="#fff"/>` : ''}</svg>
      <p class="fk-bj"><b>انتشار ${esc(gen8(B.b))}</b> ${say} والنقاط الخضراء مواضع أسر أخرى من بطنها (${B.n})، وليست طريق الأسرة نفسها.</p>`;
  }
  /* كل طريق يبدأ من المدينة، ومن ذُكر لها أصل آخر يُكتب تحتها كما ورد */
  function famFrom(f) { const o = f.o && f.o.p; return ['المدينة', o && o.indexOf('المدينة') !== 0 ? 'منطلق الأنصار. الأصل المذكور: ' + o : 'منطلق الأنصار']; }
  function famTo(f) { const L = nowPlaces(f); return L.length ? [placesTxt(L), 'اليوم'] : f.tl || ['', '']; }
  /* صفحات البطون الثابتة، ومحتواها في tools/bellies.py (ويتحقق build_pages.py من تطابق القائمتين) */
  const BATN = {"بنو ساعدة":"saidah","بنو النجار":"najjar","بنو الحبلى":"hubla","بنو سلمة":"salimah","بنو زريق":"zurayq","بنو عبد الأشهل":"abd-al-ashhal","بنو حارثة":"harithah","بنو بياضة":"bayadah","بنو مالك الأغر بن ثعلبة":"malik-al-agharr","بنو عمرو بن عوف":"amr-bin-awf","بنو الحارث بن الخزرج":"harith-bin-khazraj"};
  /* --- خيط الأسرة: الأسرة، فبطنها، فحديث ورد فيه، فصحابي، فموضعه. الاقتباسات منقولة بلفظها من بيانات الأطلس --- */
  const THR_H = {"بنو ساعدة": ["bukhari:3807", "خَيْرُ دُورِ الأَنْصَارِ بَنُو النَّجَّارِ، ثُمَّ بَنُو عَبْدِ الأَشْهَلِ، ثُمَّ بَنُو الْحَارِثِ بْنِ الْخَزْرَجِ، ثُمَّ بَنُو سَاعِدَةَ وَفِي كُلِّ دُورِ الأَنْصَارِ خَيْرٌ"], "بنو عبد الأشهل": ["muslim:6421", "خَيْرُ دُورِ الأَنْصَارِ بَنُو النَّجَّارِ ثُمَّ بَنُو عَبْدِ الأَشْهَلِ ثُمَّ بَنُو الْحَارِثِ بْنِ الْخَزْرَجِ ثُمَّ بَنُو سَاعِدَةَ وَفِي كُلِّ دُورِ الأَنْصَارِ خَيْرٌ"], "بنو النجار": ["bukhari:2771", "قَالُوا لاَ. وَاللَّهِ لاَ نَطْلُبُ ثَمَنَهُ إِلاَّ إِلَى اللَّهِ"], "بنو سلمة": ["muslim:1519", "يَا بَنِي سَلِمَةَ دِيَارَكُمْ تُكْتَبْ آثَارُكُمْ"], "بنو زريق": ["bukhari:2868", "وَأَجْرَى مَا لَمْ يُضَمَّرْ مِنَ الثَّنِيَّةِ إِلَى مَسْجِدِ بَنِي زُرَيْقٍ"], "بنو حارثة": ["bukhari:4558", "نَحْنُ الطَّائِفَتَانِ بَنُو حَارِثَةَ وَبَنُو سَلِمَةَ"], "بنو بياضة": ["abudawud:1069", "أَوَّلُ مَنْ جَمَّعَ بِنَا فِي هَزْمِ النَّبِيتِ مِنْ حَرَّةِ بَنِي بَيَاضَةَ"]};
  /* الجدّ كما كُتب في الأسرة: [الشخص، سجل موضعه، لفظ المصدر، المصدر] */
  const THR_C = {"سعد بن عبادة": ["U0186", "U0033", "خرج مهاجرا إلى الشام في أول خلافة عمر", "ابن سعد، ص274"], "عبد الله بن عبد الله بن أبي بن سلول": ["U0167", "U0167", "من فضلاء الصحابة بدرى، قتل-رضى الله عنه-يوم اليمامة", "ابن حزم، ص355"], "أبو أيوب خالد بن زيد": ["U0152", "U0152", "بدرىّ، ضيّف النبىّ -صلّى الله عليه وسلّم-", "ابن حزم، ص348"], "أبو طلحة زيد بن سهل": ["U0239", "U0239", "بدرىّ عقبى", "ابن حزم، ص347"], "أنس بن مالك": ["U0048", "U0048", "أنس بن مالك مات بالبصرة سنة اثنتين وتسعين", "ابن سعد، ص19"], "عبادة بن الصامت": ["U0164", "U0032", "ومات بالرملة من أرض الشام سنة أربع وثلاثين في خلافة عثمان بن عفان", "ابن سعد، ص271"], "معاذ بن جبل": ["U0342", "U0030", "وبعثه رسول الله -صلى الله عليه وسلم- إلى اليمن عاملا ومعلما", "ابن سعد، ص272"], "أبي بن كعب": ["U0151", "U0151", "بدرىّ، أحد القراء", "ابن حزم، ص348"], "النعمان بن بشير": ["U0063", "U0063", "وكان ولي الكوفة لمعاوية بن أبي سفيان وأقام بها", "ابن سعد، ص122"], "زياد بن لبيد البياضي": ["U0322", "U0054", "وعامله على حضرموت زياد بن لبيد", "ابن سعد، ص448"], "عباد بن بشر": ["U0275", "U0275", "", "ابن هشام، ص686"], "جابر بن عبد الله بن عمرو بن حرام": ["c:جابر بن عبد الله بن عمرو بن حرام", "", "", ""], "حسان بن ثابت": ["c:حسان بن ثابت", "", "", ""], "رافع بن خديج": ["c:رافع بن خديج", "", "", ""], "سعد بن معاذ": ["c:سعد بن معاذ", "", "", ""], "رفاعة بن رافع بن مالك الزرقي": ["c:رفاعه بن رافع بن مالك الزرقي", "", "", ""], "أبو حميد الساعدي": ["c:ابو حميد الساعدي", "", "", ""], "عمرو بن حزم": ["c:عمرو بن حزم", "", "", ""]};
  /* من لم يُذكر لها جدّ: صحابي من بطنها */
  const THR_B = {"بنو ساعدة": ["U0327", "U0327", "", "ابن هشام، ص695"], "بنو النجار": ["U0152", "U0152", "بدرىّ، ضيّف النبىّ -صلّى الله عليه وسلّم-", "ابن حزم، ص348"], "بنو سلمة": ["U0134", "U0134", "", "ابن هشام، ص697"], "بنو زريق": ["U0173", "U0173", "بدرىّ، عقبىّ، من شهداء أحد", "ابن حزم، ص357"]};
  /* حديث عن الجدّ لمن لا حديث باسم بطنها: [الاقتباس، الشرح، المصدر والدرجة، النص كاملًا] */
  const THR_A = {"عبد الله بن عبد الله بن أبي بن سلول": ["جَاءَ ابْنُهُ إِلَى النَّبِيِّ ﷺ فَقَالَ: يَا رَسُولَ اللهِ، أَعْطِنِي قَمِيصَكَ أُكَفِّنْهُ فِيهِ … فَأَعْطَاهُ النَّبِيُّ ﷺ قَمِيصَهُ", "لما توفي عبد الله بن أبيّ، طلب ابنه عبد الله قميص النبي ﷺ ليكفّن فيه أباه، فأعطاه إياه. وسمّى مسلم الابن في روايته (2774).", "صحيح البخاري، رقم 1269 · صحيح", "حَدَّثَنَا مُسَدَّدٌ قَالَ: حَدَّثَنَا يَحْيَى بْنُ سَعِيدٍ، عَنْ عُبَيْدِ اللهِ قَالَ: حَدَّثَنِي نَافِعٌ، عَنِ ابْنِ عُمَرَ رضي الله عنهما: «أَنَّ عَبْدَ اللهِ بْنَ أُبَيٍّ لَمَّا تُوُفِّيَ جَاءَ ابْنُهُ إِلَى النَّبِيِّ ﷺ فَقَالَ: يَا رَسُولَ اللهِ، أَعْطِنِي قَمِيصَكَ أُكَفِّنْهُ فِيهِ، وَصَلِّ عَلَيْهِ، وَاسْتَغْفِرْ لَهُ، فَأَعْطَاهُ النَّبِيُّ ﷺ قَمِيصَهُ فَقَالَ: آذِنِّي أُصَلِّي عَلَيْهِ. فَآذَنَهُ، فَلَمَّا أَرَادَ أَنْ يُصَلِّيَ عَلَيْهِ جَذَبَهُ عُمَرُ رضي الله عنه فَقَالَ: أَلَيْسَ اللهُ نَهَاكَ أَنْ تُصَلِّيَ عَلَى الْمُنَافِقِينَ؟ فَقَالَ: أَنَا بَيْنَ خِيَرَتَيْنِ؛ قَالَ: ﴿اسْتَغْفِرْ لَهُمْ أَوْ لا تَسْتَغْفِرْ لَهُمْ إِنْ تَسْتَغْفِرْ لَهُمْ سَبْعِينَ مَرَّةً فَلَنْ يَغْفِرَ اللهُ لَهُمْ﴾ فَصَلَّى عَلَيْهِ، فَنَزَلَتْ: ﴿وَلا تُصَلِّ عَلَى أَحَدٍ مِنْهُمْ مَاتَ أَبَدًا﴾.»"]};
  /* مواضع أجداد ليس لهم سجل موضع في الأطلس: [الموضع، أهو مشهد؟، لفظ المصدر، المصدر، بيان] */
  const THR_P = {"أبو حميد الساعدي": ["تبوك", 1, "غَزَوْنَا مَعَ النَّبِيِّ صلى الله عليه وسلم غَزْوَةَ تَبُوكَ", "صحيح البخاري، رقم 1481", ""], "جابر بن عبد الله بن عمرو بن حرام": ["حمراء الأسد", 1, "فَأَذِنَ لَهُ رَسُولُ اللَّهِ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ، فَخَرَجَ مَعَهُ", "ابن هشام، ج2 ص101 و102", "خرج مع النبي ﷺ في اليوم التالي لأُحد، وكان أبوه قد خلّفه على أخواته."], "حسان بن ثابت": ["حصن فارع (المدينة)", 0, "فَارِعٍ، حِصْنُ حَسَّانِ بْنِ ثَابِتٍ", "ابن هشام، ج2 ص228", ""], "سعد بن معاذ": ["بدر", 1, "بدرىّ، من شهداء يوم الخندق", "ابن حزم، ص339", ""], "رافع بن خديج": ["أُحد", 1, "إنَّ رَافِعًا رَامٍ، فَأَجَازَهُ", "ابن هشام، ج2 ص66", "أجازه النبي ﷺ يوم أُحد وهو ابن خمس عشرة سنة."], "رفاعة بن رافع بن مالك الزرقي": ["بدر", 1, "وشهدها ابناه رفاعة وخلاد", "ابن سعد، ج3 ص447", "الكلام عن غزوة بدر، شهدها رفاعة وأخوه خلاد."], "عمرو بن حزم": ["نجران", 0, "بَعَثَ إلَيْهِمْ بَعْدَ أَنْ وَلَّى وَفْدُهُمْ عَمْرَو ابْن حَزْمٍ، لِيُفَقِّهَهُمْ فِي الدِّينِ", "ابن هشام، ج2 ص594؛ والاستيعاب، ج3 ص1173", "بعثه النبي ﷺ إلى بني الحارث بن كعب، أهل نجران."]};
  /* موضع الجدّ أو الصحابي: من سجلّه، وإلا فمما وُثّق هنا */
  const thrPlace = (f, per) => {
    const r = per && per[1] && ALLREC[per[1]], x = f.c && THR_P[f.c];
    return r ? { p: r.p, met: r.p === 'بدر', q: per[2], s: per[3], n: !per[2] && PEO[per[0]].cat === 'badr' ? 'ورد اسمه في من شهد بدرًا.' : '' }
      : x ? { p: x[0], met: !!x[1], q: x[2], s: x[3], n: x[4] } : null;
  };
  function famThread(f) {
    const anc = f.c && THR_C[f.c], per = anc || (!f.c && f.b && THR_B[f.b]);
    if (!per && !(f.b && THR_H[f.b])) return '';
    const N = [`<li><small>الأسرة</small><b>${esc(f.n)}</b></li>`];
    if (f.b) {
      const n = D.fams.filter(x => x.b === f.b).length;
      N.push(`<li><small>بطنها</small><b>${esc(f.b)}</b><p>${n > 1 ? `في الأطلس ${AR(n)} ${n <= 10 ? 'أسر' : 'أسرة'} من هذا البطن.` : 'هي الأسرة الوحيدة من هذا البطن في الأطلس.'}</p>${n > 1 ? '<button type="button" data-th="belly">أسر البطن</button>' : ''}${BATN[f.b] ? `<a class="thr-go" href="/batn/${BATN[f.b]}/">صفحة البطن</a>` : ''}</li>`);
      const H = THR_H[f.b], h = H && D.bellies.bellies.find(x => x.name === f.b).hadith.find(x => x.c + ':' + x.no === H[0]);
      N.push(h ? `<li><small>حديث ورد فيه ذكر ${esc(gen8(f.b))}</small><q>${esc(H[1])}</q><p>${esc((D.bexpl || {})[H[0]] || '')}</p><p class="thr-s">${esc(h.cn)}، رقم ${esc(String(h.no))} · ${esc(h.status.replace('الدرجة: ', '').replace(/ \(من [^)]*\)$/, ''))}</p><details data-th="had"><summary>النص كاملًا</summary><p></p></details></li>`
        : THR_A[f.c] ? `<li><small>حديث ورد فيه ذكر الجدّ</small><q>${esc(THR_A[f.c][0])}</q><p>${esc(THR_A[f.c][1])}</p><p class="thr-s">${esc(THR_A[f.c][2])}</p><details><summary>النص كاملًا</summary><p>${esc(THR_A[f.c][3])}</p></details></li>`
        : `<li class="thr-x"><small>الحديث</small><p>لا نص باسم ${esc(gen8(f.b))} في أحاديث الكتب الستة في الأطلس.</p></li>`);
    }
    if (per) {
      const p = PEO[per[0]], r = thrPlace(f, per), nm = anc ? f.c : p.name.split(' (')[0];
      N.push(`<li><small>${anc ? 'الجدّ المذكور للأسرة' : 'صحابي من البطن'}</small><b>${esc(nm)}</b>${anc && ancHon(f) ? `<p class="thr-hon">★ ${esc(ancHon(f))}</p>` : ''}<p>${anc ? 'دليل النسبة إليه مبيَّن في البطاقة أعلاه.' : 'لم يُذكر للأسرة جدّ بعينه، وهذا صحابي من بطنها، لا جدّ لها.'}</p><button type="button" data-th="per">سجلّه في الأطلس</button></li>`);
      N.push(r ? `<li><small>${r.met ? 'مشهده' : 'موضعه'}</small><b>${esc(r.p)}</b>${r.q ? `<q>${esc(r.q)}</q>` : ''}${r.n ? `<p>${esc(r.n)}</p>` : ''}<p class="thr-s">${esc(r.s)}</p></li>`
        : '<li class="thr-x"><small>موضعه</small><p>لم يُسجَّل له موضع في الأطلس بعد.</p></li>');
    }
    const r = thrPlace(f, per), way = [f.b, f.b && (THR_H[f.b] || THR_A[f.c]) && 'حديث', per && (anc ? f.c : PEO[per[0]].name.split(' (')[0]), r && r.p].filter(Boolean);
    return `<details class="thr"><summary><b>خيط الأسرة إلى زمن النبي ﷺ</b><span>${way.map(esc).join(' ← ')}</span><i aria-hidden="true"></i></summary><ol>${N.join('')}</ol></details>`;
  }
  function threadBind(f) {
    const t = $('#fshCard .thr'); if (!t) return;
    const per = (f.c && THR_C[f.c]) || (!f.c && THR_B[f.b]);
    t.addEventListener('click', e => {
      const b = e.target.closest('button[data-th]'); if (!b) return;
      fshClose();
      if (b.dataset.th === 'per') openPerson(per[0]); else groupProfile(gkey(f));
    });
    const d = t.querySelector('details[data-th]');
    if (d) d.addEventListener('toggle', () => { const k = THR_H[f.b][0]; d.querySelector('p').textContent = htext(D.bellies.bellies.find(x => x.name === f.b).hadith.find(x => x.c + ':' + x.no === k)); });
  }
  /* --- شاركنا ما لديك: لمن لا بطن لها أو لا جدّ مسمّى. وجهة الردود هنا: رقم واتساب دوليًّا بلا +، أو بريد، ويختفي القسم إن خلت الاثنتان --- */
  const ASK_TO = { wa: '', mail: 'info@alansar-atlas.com' };
  const askNeeds = f => {
    if (f.b) return [];
    if (!f.c) return ['اسم الجدّ من الأنصار الذي تنتسب إليه الأسرة.', f.t ? `البطن الذي تنتسب إليه من ${f.t}.` : 'القبيلة: الأوس أم الخزرج؟ والبطن الذي تنتسب إليه منها.'];
    return THR_C[f.c] ? [`سلسلة النسب التي تصل الأسرة بجدّها المذكور ${f.c}.`] : [`من هو جدّها المذكور «${f.c.split(' (')[0]}»؟ اسمه كاملًا، وبطنه${f.t ? ` من ${f.t}` : ''}.`];
  };
  const ASK_HAVE = ['وثيقة مؤرخة', 'مشجّرة نسب', 'كتاب يذكر الأسرة', 'رواية كبار الأسرة'];
  function famAsk(f) {
    const N = askNeeds(f); if (!N.length || !(ASK_TO.wa || ASK_TO.mail)) return '';
    const par = f.par && byId[f.par];
    return `<section class="fas8" aria-labelledby="fasT"><h4 id="fasT">ما الذي ينقص توثيق هذه الأسرة؟</h4>
      <ul>${N.map(n => `<li>${esc(n)}</li>`).join('')}</ul>${par ? `<p class="fas-p">هي فرع من ${esc(par.n)}، وما يصلنا يفيد الأصل وفروعه.</p>` : ''}
      <details><summary>شاركونا ما لديكم</summary>
        <p class="fas-q" id="fasQ">اختاروا ما لديكم:</p>
        <div class="fas-h" role="group" aria-labelledby="fasQ">${ASK_HAVE.map(h => `<button type="button" aria-pressed="false" data-have="${esc(h)}">${esc(h)}</button>`).join('')}</div>
        <p class="fas-q">رسالتكم جاهزة، وتكملونها بعد فتحها:</p><p class="fas-m" id="fasM"></p>
        <div class="fas-b">${ASK_TO.wa ? '<a data-fas="wa" target="_blank" rel="noopener">أرسلها بواتساب</a>' : ''}${ASK_TO.mail ? '<a data-fas="mail">أرسلها بالبريد</a>' : ''}<button type="button" data-fas="copy">انسخ الرسالة</button></div>
        <p class="fas-n" id="fasN" role="status"></p>
        ${ASK_TO.mail ? `<p>أرفقوا صور الوثائق بالرسالة. وإن لم يُفتح البريد، فانسخوا الرسالة وأرسلوها إلى:<br><bdi class="fas-to" dir="ltr">${esc(ASK_TO.mail)}</bdi></p>` : ''}
        <p class="fas-w">غطّوا أرقام الهويات وبيانات الأحياء قبل الإرسال. ونراجع كل ما يصل قبل إضافته إلى الأطلس.</p>
      </details></section>`;
  }
  const askMsg = (f, have) => ['السلام عليكم،', `لديّ معلومة عن أسرة «${f.n}» في أطلس الأنصار.`, 'ما ينقص توثيقها: ' + askNeeds(f).join(' '), have.length ? 'لدينا: ' + have.join('، ') + '.' : '', famURL(f), 'التفاصيل: '].filter(Boolean).join('\n');
  function askBind(f) {
    const a = $('#fshCard .fas8'); if (!a) return;
    const have = () => [...a.querySelectorAll('[aria-pressed="true"]')].map(b => b.dataset.have);
    const paint = () => {
      const m = askMsg(f, have()), w = a.querySelector('[data-fas="wa"]'), l = a.querySelector('[data-fas="mail"]'); $('#fasM').textContent = m;
      if (w) w.href = 'https://wa.me/' + ASK_TO.wa + '?text=' + encodeURIComponent(m);
      if (l) l.href = 'mailto:' + ASK_TO.mail + '?subject=' + encodeURIComponent('معلومة عن أسرة ' + f.n) + '&body=' + encodeURIComponent(m.replace(/\n/g, '\r\n'));
    };
    paint();
    a.addEventListener('click', e => {
      const h = e.target.closest('[data-have]'), n = $('#fasN');
      if (h) { h.setAttribute('aria-pressed', h.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); paint(); return; }
      if (!e.target.closest('[data-fas="copy"]')) return;
      const no = () => { n.textContent = 'تعذّر النسخ. حدّد الرسالة أعلاه وانسخها.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(askMsg(f, have())).then(() => { n.textContent = 'نُسخت الرسالة.'; }, no); else no();
    });
  }
  function fshCard(fid) {
    const f = byId[fid]; if (!f) return;
    FS.f = f; FS.step = 2; FS.img = null;
    const ev = EVF(f), [o1, o2] = famFrom(f), [t1, t2] = famTo(f), BS = bellySpread(f);
    const kids = D.fams.filter(x => x.par === f.id), parent = f.par && byId[f.par];
    const gs = f.gs && !/^(مدوّنات ووثائق تاريخية عن الأسرة|تستند الرواية إلى نقل الأسرة اليوم)\.$/.test(f.gs) ? f.gs : '';
    const why = [ev.d, f.bn, gs].filter(Boolean).filter((x, i, A) => A.indexOf(x) === i).join(' ');
    const subsTxt = (f.subs || []).filter(n => !kids.some(k => k.n === n));
    $('#fshCard').innerHTML = `<button type="button" class="fk-back" data-step="1">→ كل الأسر</button>
      <article class="fk" aria-labelledby="fkName">
        <span class="fk-stamp">أطلس الأنصار</span>
        <span class="fk-tb">${esc([f.t, f.b, f.sub].filter(Boolean).join(' · ') || 'الأنصار')}</span>
        <h3 id="fkName" tabindex="-1">${esc(f.n)}</h3>
        ${f.c ? `<span class="fk-anc">الجدّ المذكور: ${esc(ancTxt(f))}</span>${ancHon(f) ? `<span class="fk-hon">★ ${esc(ancHon(f))}</span>` : ''}` : ''}
        ${f.df ? `<p class="fk-df">${esc(f.df)}</p>` : ''}
        ${BS ? spreadSVG(f, BS) : famMapSVG(f)}
        <div class="fk-route"><span><b>${esc(o1)}</b>${esc(o2)}</span><span class="ln${rtLegs(f).some(l => !l[2]) || !f.rt ? ' un' : ''}" aria-hidden="true"></span><span>${t1 ? `<b>${esc(t1)}</b>${esc(t2)}` : '<b>اليوم</b>بالتواصل مع الأسرة'}</span></div>
        <div class="fk-ev">${evBadge(f)}<br><b>كيف عرفنا؟</b> ${esc(why || 'لم يُذكر تفصيل الدليل بعد.')}</div>
      </article>
      <div class="fk-share"><button type="button" id="fkShare"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>شاركها مع العائلة</button><button type="button" class="sec" id="fkCopy">انسخ الرابط</button></div>
      <p class="fk-note" id="fkNote" aria-live="polite"></p>
      ${famThread(f)}
      ${famAsk(f)}
      <div class="fk-next">
        <button type="button" id="fkMap">رحلتها على الخريطة <span>افتح ‹</span></button>
        <button type="button" id="fkFull">الملف الكامل: النسب والمواضع والأعلام <span>افتح ‹</span></button>
        ${parent ? `<div class="fk-br"><h4>فرع من</h4><div class="li"><button type="button" data-fk="${esc(parent.id)}">${esc(parent.n)}</button></div></div>` : ''}
        ${kids.length || subsTxt.length ? `<div class="fk-br"><h4>فروعها (${AR(kids.length + subsTxt.length)})</h4><div class="li">${kids.map(k => `<button type="button" data-fk="${esc(k.id)}">${esc(k.n)}</button>`).join('')}${subsTxt.map(n => `<span>${esc(n)}</span>`).join('')}</div></div>` : ''}
      </div>`;
    threadBind(f); askBind(f);
    $('#fshFind').hidden = true; $('#fshCard').hidden = false;
    stepsSync('card');
    $('#fshBody').scrollTop = 0;
    focusQuiet($('#fkName'));
    try { history.replaceState(null, '', '#' + famHashKey8(f.id)); } catch (e) { /* بيئة مقيّدة */ }
    const leave = go => { FS.back = { id: f.id, y: $('#fshBody').scrollTop }; const l = FS.last; fshClose(); FS.last = l; go(f.id); };
    $('#fkMap').addEventListener('click', () => leave(openFam));
    if ($('#fkCh')) $('#fkCh').addEventListener('click', () => leave(() => openNarrative8(f.rt.ch)));
    $('#fkFull').addEventListener('click', () => leave(openFamLayer));
    $('#fkShare').addEventListener('click', () => famShare(f));
    $('#fkCopy').addEventListener('click', () => famCopy(f, $('#fkCopy')));
    famImage(f).then(b => { if (FS.f === f && b && typeof File === 'function') FS.img = new File([b], 'atlas-ansar-' + f.id + '.png', { type: 'image/png' }); }, () => {});
  }
  const famURL = f => famPageURL(f.id);
  function famCopy(f, btn) {
    const url = famURL(f), note = $('#fkNote');
    const ok = () => { if (btn) { const t = btn.textContent; btn.textContent = 'تم نسخ الرابط'; setTimeout(() => { btn.textContent = t; }, 2000); } if (note) note.textContent = 'نُسخ رابط الأسرة، ألصقه حيث تشاء.'; };
    const no = () => { if (note) note.textContent = url; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, no); else no();
  }
  function famShare(f) {
    const url = famURL(f), text = `${f.n}: من أسر الأنصار، ودليل نسبها في «أطلس الأنصار»`;
    if (navigator.share) {
      const d = { title: f.n, text, url };
      try { if (FS.img && navigator.canShare && navigator.canShare({ files: [FS.img] })) d.files = [FS.img]; } catch (e) { /* لا مشاركة ملفات */ }
      navigator.share(d).catch(e => { if (!e || e.name !== 'AbortError') famCopy(f, $('#fkShare')); });
      return;
    }
    famCopy(f, null);
  }
  /* صورة للمشاركة: اسم الأسرة ورحلتها ودليلها، بألوان الموقع */
  function famImage(f) {
    return new Promise((res, rej) => {
      try {
        const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d'); if (!x || !c.toBlob) { rej(); return; }
        const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0f2a23'); g.addColorStop(1, '#06100d');
        x.fillStyle = g; x.fillRect(0, 0, W, H);
        const R = { x: 60, y: 520, w: 960, h: 440 }, BS = bellySpread(f), own = BS && routePts(f).pop(), pts = BS ? [MED_PT, ...BS.pts, ...(own ? [own] : [])] : routePts(f);
        if (pts.length && typeof Path2D !== 'undefined') {
          const vb = fit(pts, 30, 120, R.w / R.h), sc = Math.min(R.w / vb[2], R.h / vb[3]);
          x.save(); x.beginPath(); x.rect(R.x, R.y, R.w, R.h); x.clip();
          x.setTransform(sc, 0, 0, sc, R.x + R.w / 2 - (vb[0] + vb[2] / 2) * sc, R.y + R.h / 2 - (vb[1] + vb[3] / 2) * sc);
          x.fillStyle = 'rgba(159,216,198,.12)'; x.strokeStyle = 'rgba(159,216,198,.3)'; x.lineWidth = 1.2 / sc;
          const land = new Path2D(D.land); x.fill(land); x.stroke(land);
          const dot = (p, col, r) => { x.globalAlpha = .25; x.fillStyle = col; x.beginPath(); x.arc(p[0], p[1], r * 2.6 / sc, 0, 6.2832); x.fill(); x.globalAlpha = 1; x.beginPath(); x.arc(p[0], p[1], r / sc, 0, 6.2832); x.fill(); };
          x.lineCap = 'round';
          if (BS) {
            x.strokeStyle = 'rgba(95,211,184,.4)'; x.lineWidth = 3 / sc; BS.pts.forEach(p => x.stroke(new Path2D(curve([MED_PT, p]))));
            BS.pts.forEach(p => dot(p, '#5fd3b8', 8)); dot(MED_PT, '#e4bb62', 11); if (own) dot(own, '#ffffff', 11);
          } else {
            const w = rtW(f), a = rtA(f), many = a.length > 1;
            rtLegs(f).forEach(([p, q, ok, arm]) => { x.strokeStyle = ok ? '#e4bb62' : '#d98a63'; x.lineWidth = (arm && many ? 3.6 : 6) / sc; x.setLineDash(ok ? [] : [.1 / sc, 13 / sc]); x.stroke(new Path2D(curve([p, q]))); });
            x.setLineDash([]);
            w.forEach((q, i) => dot(rtXY(q), '#e4bb62', i ? 7 : 11)); a.forEach(q => dot(rtXY(q), q[5] ? '#e4bb62' : '#5fd3b8', many ? 8 : 12));
          }
          x.restore();
        }
        const FD = 'ThmDisplay, "Reem Kufi", Amiri, serif', FB = 'ThmSans, Almarai, sans-serif';
        x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
        const fitFont = (t, w, size, fam, wt) => { let s = size; x.font = `${wt} ${s}px ${fam}`; while (x.measureText(t).width > w && s > 28) { s -= 2; x.font = `${wt} ${s}px ${fam}`; } };
        x.fillStyle = '#5fd3b8'; x.font = `700 34px ${FB}`; x.fillText('أطلس الأنصار', W - 70, 120);
        x.fillStyle = '#9fe0cf'; fitFont([f.t, f.b].filter(Boolean).join(' · '), 940, 38, FB, 700); x.fillText([f.t, f.b].filter(Boolean).join(' · '), W - 70, 240);
        x.fillStyle = '#ffffff'; fitFont(f.n, 940, 92, FD, 700); x.fillText(f.n, W - 70, 350);
        if (f.c) { x.fillStyle = '#b9cdc6'; fitFont('الجدّ المذكور: ' + ancTxt(f), 940, 34, FB, 400); x.fillText('الجدّ المذكور: ' + ancTxt(f), W - 70, 420); }
        const [o1] = famFrom(f), [t1] = famTo(f), route = t1 ? `${o1} ← ${t1}` : o1;
        x.fillStyle = '#eef6f2'; fitFont(route, 940, 40, FB, 700); x.fillText(route, W - 70, 1040);
        const ev = EVF(f);
        x.font = `700 34px ${FB}`; const ew = x.measureText(ev.l).width + 60;
        x.fillStyle = 'rgba(228,187,98,.16)'; x.beginPath(); if (x.roundRect) x.roundRect(W - 70 - ew, 1092, ew, 64, 32); else x.rect(W - 70 - ew, 1092, ew, 64); x.fill();
        x.fillStyle = '#e4bb62'; x.fillText(ev.l, W - 100, 1136);
        x.fillStyle = '#9fe0cf'; x.font = `500 30px ${FB}`; x.fillText(BS ? 'الخريطة: انتشار ' + gen8(BS.b) + '، لا طريق الأسرة نفسها' : rtLegs(f).some(l => !l[2]) ? 'المنقّط: انتقال لم يُدوَّن تاريخه' : 'رحلة الأسرة ودليل نسبها في الأطلس', W - 70, 1260);
        x.textAlign = 'left'; x.direction = 'ltr'; x.fillStyle = '#5fd3b8'; x.font = `700 30px ${FB}`; x.fillText(location.host || 'alansar-atlas.com', 70, 1260);
        c.toBlob(b => b ? res(b) : rej(), 'image/png');
      } catch (e) { rej(e); }
    });
  }

  /* --- ميزان الدليل: نقطة لكل أسرة، مجموعة بنوع دليلها. لون واحد للجميع، فلا يُقرأ حكمًا --- */
  (function scaleInit() {
    const box = $('#evs'); if (!box) return;
    const G = [
      ['وثيقة ومصدر مدوّن معًا', 'لنسب الأسرة وثيقة قديمة، ويشهد له مصدر مدوّن مستقل عنها.'],
      ['وثيقة أسرية مؤرخة', 'لنسب الأسرة وثيقة مؤرخة، تحفظها الأسرة أو ذكرها كتاب.'],
      ['ثابتة بمصدر مدوّن', 'يذكر نسبها كتاب أو مدوّنة.'],
      ['فرع من أسرة موثّقة في الأطلس', 'لأسرتها الأم وثيقة أو مصدر مدوّن.'],
      ['فرع من أسرة قائمة على روايتها', 'أسرتها الأم في الأطلس بحسب روايتها.'],
      ['رواية الأسرة، وفيها جدّ مسمّى', 'تنقل الأسرة نسبها إلى جدّ أنصاري بعينه.'],
      ['رواية منقولة أو نسبة عامة', 'تُنسب إلى الأنصار، ولم يصل تفصيل أكثر.'],
    ].map(g => ({ t: g[0], d: g[1], L: [] }));
    D.fams.forEach(f => { const v = EVF(f); G[v.r <= 1 ? v.r + 1 : v.r === 3 ? (v.k === 'doc' ? 3 : 4) : v.r === 2 ? 5 : 6].L.push(f); });
    const q = G[2].L.filter(f => /^الشاهد/.test(f.bn || '')).length;
    if (q) G[2].d += ` وفي ${AR(q)} منها ملاحظة على الشاهد، تجدها في بطاقة الأسرة.`;
    box.innerHTML = G.map((g, i) => `<div class="evs-g" data-eg="${i}"><div class="evs-t"><h3 id="evsT${i}">${g.t}</h3><b>${AR(g.L.length)}</b><p>${g.d}</p><button type="button" class="evs-n" aria-expanded="false" aria-controls="evsL${i}">اعرض الأسماء</button></div>
      <div class="evs-l" id="evsL${i}" role="group" aria-labelledby="evsT${i}">${g.L.map((f, j) => `<button type="button" data-ef="${esc(f.id)}" tabindex="${j ? -1 : 0}" aria-label="${esc(f.n)}"><i aria-hidden="true"></i><span>${esc(f.n)}</span></button>`).join('')}</div></div>`).join('');
    const tip = $('#evsTip');
    const tipOn = b => {
      if (b.closest('.evs-l').classList.contains('names')) { tip.hidden = true; return; }
      const f = byId[b.dataset.ef], r = b.getBoundingClientRect(), R = box.getBoundingClientRect();
      tip.innerHTML = `<b>${esc(f.n)}</b>${f.b || f.t ? `<small>${esc([f.t, f.b].filter(Boolean).join(' · '))}</small>` : ''}`; tip.hidden = false;
      const w = tip.offsetWidth, x = Math.max(0, Math.min(R.width - w, r.left - R.left + r.width / 2 - w / 2));
      tip.style.left = x + 'px'; tip.style.top = (r.top - R.top - tip.offsetHeight - 4 + box.offsetTop) + 'px';
    };
    box.addEventListener('pointerover', e => { const b = e.pointerType !== 'touch' && e.target.closest('[data-ef]'); if (b) tipOn(b); });
    box.addEventListener('pointerleave', () => { tip.hidden = true; });
    box.addEventListener('focusin', e => { const b = e.target.closest('[data-ef]'); if (b && b.matches(':focus-visible')) tipOn(b); else tip.hidden = true; });
    box.addEventListener('focusout', () => { tip.hidden = true; });
    box.addEventListener('keydown', e => {
      const b = e.target.closest('[data-ef]'), s = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[e.key]; if (!b || !s) return;
      const L = [...b.parentNode.children], n = L[L.indexOf(b) + s]; e.preventDefault(); if (!n) return;
      b.tabIndex = -1; n.tabIndex = 0; n.focus();
    });
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-ef]'); if (b) { tip.hidden = true; fshOpen(b.dataset.ef); return; }
      const n = e.target.closest('.evs-n'); if (!n) return;
      const on = n.getAttribute('aria-expanded') !== 'true'; n.setAttribute('aria-expanded', String(on)); n.textContent = on ? 'اعرض النقاط' : 'اعرض الأسماء';
      n.closest('.evs-g').querySelector('.evs-l').classList.toggle('names', on);
    });
  })();

  /* --- باب الأسر، وفهرس الباحثين، والباب التالي --- */
  (function viewsInit() {
    // الأوثق دليلًا، ومن كل بطن أسرة واحدة
    const seenB = new Set(), bt = D.fams.filter(f => f.b).map((f, i) => [EVOf(f.bs).r, i, f]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]).filter(f => !seenB.has(f.b) && seenB.add(f.b)).slice(0, 3);
    $('#ffLead').textContent = `${D.fams.length} أسرة في ${D.stats.countries} دولة. اختر أسرة لترى رحلتها على الخريطة ودليل نسبها.`;
    $('#ffRow').innerHTML = bt.map(f => `<button type="button" data-ff="${esc(f.id)}"><b>${esc(f.n)}</b><small>${esc([f.t, f.b].filter(Boolean).join(' · '))}</small>${evBadge(f)}</button>`).join('');
    $('#ffAll').textContent = `تصفّح كل الأسر (${D.fams.length})`;
    $('#ffIn').addEventListener('click', () => fshOpen()); $('#ffAll').addEventListener('click', () => fshOpen());
    $('#ffRow').addEventListener('click', e => { const b = e.target.closest('[data-ff]'); if (b) fshOpen(b.dataset.ff); });
    const n = { h: new Set(D.wahy.hadith.concat(...D.bellies.bellies.map(b => b.hadith)).map(h => h.c + ':' + h.no)).size, p: Object.keys(D.people).length };
    const R = [
      ['wv', 'أحاديث الأنصار', 'فضائلهم في الحديث، ومع كل حديث معناه.', `${EX.themes.length} موضوعات`, 'النصوص'],
      ['bt', 'بطون الأنصار في الوحيين', 'ما ورد في كل بطن من القرآن والسنة.', `${D.bellies.bellies.length} بطنًا`, 'النصوص'],
      ['gr', 'درجات الأحاديث ومصادرها', 'كل حديث بكتابه ورقمه ودرجته.', `${n.h} حديثًا`, 'النصوص'],
      ['tree', 'شجرة الأنساب', 'من الجدّ الأول إلى الأسرة، بأربع طرق للعرض.', `${D.fams.length} أسرة`, 'الأنساب'],
      ['enc', 'الموسوعة', 'الصحابة والأعلام والأعمال والسجلات.', `${n.p} شخصًا`, 'الأنساب'],
      ['map', 'خريطة الطبقات والزمن', 'من اليمن قبل الإسلام إلى مواطن الأسر اليوم.', `${D.layers.length} طبقات`, 'المراجع'],
      ['lib', 'المكتبة', 'كتب ودراسات عن الأنصار.', `${D.studies.length} كتابًا ودراسة`, 'المراجع'],
    ];
    $('#rxG').innerHTML = ['النصوص', 'الأنساب', 'المراجع'].map(g => `<div class="rx-c"><h3>${g}</h3>${R.filter(r => r[4] === g).map(r => `<button type="button" data-rx="${r[0]}"><b>${r[1]}</b><small>${r[2]}</small><em>${r[3]}</em></button>`).join('')}</div>`).join('');
    $('#rxG').addEventListener('click', e => { const b = e.target.closest('[data-rx]'); if (!b) return; if (b.dataset.rx === 'map') researchOpen(); else VW.go('research', b.dataset.rx); });
    $('#rxBack').addEventListener('click', e => { if (e.target.closest('button')) VW.go('research'); });
    const NX = { story: ['fams', 'بعد القصة', 'أُسر الأنصار', 'من بقي منهم اليوم، وأين، وما دليل نسب كل أسرة.'], fams: ['research', 'للتوسّع', 'للباحثين', 'النصوص ودرجاتها، وشجرة الأنساب، والموسوعة، والمكتبة.'], research: ['story', 'من البداية', 'قصة الأنصار', 'من يثرب إلى العالم في سبع محطات.'] };
    const sync = () => {
      const v = document.body.dataset.vw, x = NX[v];
      $('#nx').innerHTML = `<button type="button" data-go="${x[0]}"><span>${x[1]}</span><b>${x[2]}</b><small>${x[3]}</small></button>`;
      document.querySelectorAll('#dock [data-dk], .secnav [data-go]').forEach(b => b.setAttribute('aria-current', String((b.dataset.dk || b.dataset.go) === v)));
    };
    $('#nx').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) VW.go(b.dataset.go); });
    addEventListener('atlas:view', sync); VW.sync = sync; sync();
  })();

  /* --- الشريط السفلي على الجوال --- */
  (function dockInit() {
    const dock = $('#dock'); if (!dock) return;
    dock.addEventListener('click', e => {
      const b = e.target.closest('[data-dk]'); if (!b) return;
      const k = b.dataset.dk;
      if (k === 'map') openMap('all'); else VW.go(k);
    });
    const hero = $('header.hero');
    if ('IntersectionObserver' in window && hero) {
      new IntersectionObserver(es => es.forEach(e => document.body.classList.toggle('hero-in', e.isIntersecting && e.intersectionRect.height > innerHeight * 0.35)),
        { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] }).observe(hero);
    } else document.body.classList.add('hero-in');
  })();

  /* --- الخريطة: قصص جاهزة، وشرح لكل مصطلح --- */
  const PIN_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>';
  const CLK_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  $('#lpre').innerHTML = [
    ['today', PIN_I + 'أين هم اليوم؟', 'L6', 'sel'],
    ['prophet', CLK_I + 'في زمن النبي ﷺ', 'L2 L3', 'sel'],
    ['out', 'من المدينة إلى الأندلس', 'L5', 'sel'],
    ['journeys', 'رحلات الأسر', 'L4 L6', 'all'],
    ['roots', 'الأصل في اليمن', 'L1 L2', 'sel'],
    ['all', 'الكل', D.layers.map(l => l.key).join(' '), 'sel'],
  ].map(([k, l, lay, r]) => `<button type="button" data-pre="${k}" data-lay="${lay}" data-route="${r}" aria-pressed="false">${l}</button>`).join('');
  /* الزر المختار في وسط الصف. القياس بالمواضع لا بالشاشة، فلا تؤثر فيه حركة فتح اللوحة */
  function preCenter8() {
    const row = $('#lpre'), on = $('#lpre [aria-pressed="true"]'), first = row.firstElementChild;
    if (!on || !row.clientWidth) return;
    row.scrollLeft = (on.offsetLeft + on.offsetWidth / 2) - (first.offsetLeft + first.offsetWidth) + row.clientWidth / 2;
  }
  function presetApply(k) {
    const b = $(`#lpre [data-pre="${k}"]`); if (!b) return;
    tlStop();
    LS.lay = new Set(b.dataset.lay.split(' ')); LS.era = 'all'; LS.year = 15; LS.yfrom = 0; LS.undated = true; LS.src = 'all';
    $('#year').value = 15; $('#yfrom').value = 0; $('#undated').checked = true;
    $$('#srcmode button').forEach(x => x.classList.toggle('on', x.dataset.s === 'all'));
    LS3.route = b.dataset.route; $$('#routemode button').forEach(x => x.classList.toggle('on', x.dataset.r === LS3.route));
    resetView6(); drawLayerChips(); drawEraChips(); drawMaps();
    preCenter8();
  }
  /* إذا تغيّر حجم الخريطة بعد رسمها (تدوير الجوال أو تبديل الوضع) أُعيد رسمها بحجمها الجديد */
  if ('ResizeObserver' in window) {
    const big = $('#bigSvg'); let was = '';
    new ResizeObserver(() => {
      const now = big.clientWidth + '×' + big.clientHeight;
      if ($('#sheet').hidden || !big.clientWidth || now === was) return;
      was = now; drawMaps();
      preCenter8();
    }).observe(big);
  }
  $('#lpre').addEventListener('click', e => { const b = e.target.closest('[data-pre]'); if (b) presetApply(b.dataset.pre); });
  const TERMS = {
    color: '<dl><div><dt>المرحلة:</dt> <dd>لكل مرحلة من القصة لون، من الأصل في اليمن إلى اليوم.</dd></div><div><dt>كيف عرفنا؟</dt> <dd>اللون بحسب دليل نسب الأسرة: وثيقة، أو كتاب، أو رواية الأسرة.</dd></div><div><dt>هل ما زالوا هناك؟</dt> <dd>يفرّق بين مكان تسكنه الأسرة اليوم، ومكان كانت فيه قديمًا.</dd></div></dl>',
    stages: () => `<dl>${D.layers.map(l => `<div><dt>${esc(l.short)}:</dt> <dd>${esc(String(l.name || '').split('—').pop().trim())}${l.era ? ' · ' + esc(l.era) : ''}</dd></div>`).join('')}</dl>`,
  };
  $('#layerchips').insertAdjacentHTML('beforebegin', '<div class="lrow"><span class="lpre-l" style="margin:0">المراحل</span><button type="button" class="termq" data-term="stages" aria-label="ما هذه المراحل؟" aria-expanded="false">؟</button></div>');
  $('#lctl').addEventListener('click', e => {
    const b = e.target.closest('[data-term]'); if (!b) return;
    const row = b.closest('.lrow'), open = b.getAttribute('aria-expanded') === 'true';
    $$('#lctl .termtip').forEach(t => t.remove()); $$('#lctl [data-term]').forEach(x => x.setAttribute('aria-expanded', 'false'));
    if (open) return;
    const t = TERMS[b.dataset.term];
    row.insertAdjacentHTML('afterend', `<div class="termtip" role="note">${typeof t === 'function' ? t() : t}</div>`);
    b.setAttribute('aria-expanded', 'true');
  });

  /* --- روابط مباشرة: #story و#fams و#research و#journey و#ask=سؤال --- */
  setTimeout(() => {
    const h = HASH0;
    if (h === '#story') storyOpen(0);
    else if (h === '#fams' || h === '#families') fshOpen();
    else if (h === '#research') researchOpen();
    else if (h === '#journey') unfoldSalt(true);
    else if (h === '#ask') askOpen();
    else if (/^#ask=/.test(h)) { let v = ''; try { v = decodeURIComponent(h.slice(5)); } catch (e) { v = ''; } askOpen(v.slice(0, 200)); }
  }, 300);

  /* --- «اسأل الأطلس»: سؤال بكلام الناس، يجيب عنه الأطلس من بياناته مباشرة، بلا ذكاء اصطناعي ولا خادم.
     كل جواب يقول ما فهمه من السؤال، ويُعدّ من الأسر والسجلات نفسها، ثم يفتح الخريطة على ما سُئل عنه. --- */
  const akAl = w => w.length > 3 ? w.replace(/^ال/, '') : w;
  const akToks = s => qn(s).replace(/عبدال/g, 'عبد ال').split(' ').filter(Boolean);
  const AKW = s => akToks(s).map(akAl).join(' ');
  const akBase = s => String(s || '').split(/[(·،]/)[0].trim();
  function akVars(w) {
    const out = [akAl(w)]; let x = w;
    for (let i = 0; i < 2; i++) {
      if (/^لل/.test(x) && x.length > 4) x = 'ال' + x.slice(2);
      else if (/^[وفبلك]/.test(x) && x.length > 3) x = x.slice(1);
      else break;
      out.push(akAl(x));
    }
    return out;
  }
  /* كلمات السؤال نفسها: لا تُحسب كيانات، ولا تُعدّ مجهولة */
  const AK_STOP = new Set(AKW(['في من الى إلى على عن مع هل ما ماذا وش ايش إيش شو اللي الذي التي الذين هم هو هي كم عدد وين اين أين فين متى كيف ليش لماذا لم يا',
    'انتشر انتشروا انتشرت ينتشر ينتشرون انتشار توزع توزعت توزيع يسكن يسكنون تسكن سكن ساكنين موجود موجودين موجودة يوجد توجد فيه فيها بها به مواطن اماكن أماكن مكان أين',
    'اسر أسر اسرة أسرة الأسر عوايل عوائل عايلة عائلة عوائل بيت بيوت قبيلة قبائل قبايل الأنصار انصار أنصار انصاري الأنصاري الانصارية الأنصارية',
    'ذرية احفاد أحفاد نسل ابناء أبناء ينتسب ينتسبون تنتسب منتسب منسوب نسبهم نسب اعرض اعرضها ابي ابغى أبغى ابغا اعرف أعرف ودي شي شيء كل جميع اكثر أكثر اقل أقل',
    'اليوم الان الآن حاليا حالياً الحين ذحين معاصر المعاصر حالي قديما قديماً تاريخيا تاريخياً قديم زمان التاريخ',
    'دليل الدليل اثبات إثبات يثبت ثبوت صحة صحيح مصدر مصادر وثيقة عرفتم تعرفون بني بنو بطن بطون الى و او أو ثم بعد غير ايضا أيضا كانوا كان كانت صار صاروا راحوا طلعوا خرجوا هاجروا هاجر'].join(' ')).split(' '));
  const AK_NOW = new Set(AKW('اليوم الان الآن حاليا الحين ذحين معاصر حالي').split(' '));
  const AK_OLD = new Set(AKW('قديما قديم تاريخيا زمان التاريخ').split(' '));
  const AK_RANK = { where: 0, tribe: 1, belly: 2, anc: 3, fam: 4 };
  /* مناطق تجمع مدنًا أو دولًا. المدن خارج القائمة لا تُنسب إلى منطقة. */
  const AK_REG = [
    { l: 'الشام', al: ['الشام', 'بلاد الشام'], cs: ['سوريا', 'لبنان', 'فلسطين', 'الأردن'], hn: ['الشام', 'دمشق', 'حمص', 'بيت المقدس', 'فلسطين', 'كفر قدوم', 'صيدا'] },
    { l: 'الخليج', al: ['الخليج', 'الخليج العربي', 'دول الخليج'], cs: ['السعودية', 'الكويت', 'البحرين', 'قطر', 'الإمارات', 'عُمان'] },
    { l: 'المغرب العربي', al: ['المغرب العربي', 'بلاد المغرب', 'شمال افريقيا'], cs: ['المغرب', 'الجزائر', 'ليبيا', 'تونس', 'موريتانيا'] },
    { l: 'أفريقيا', al: ['افريقيا', 'أفريقيا', 'إفريقيا'], cs: ['مصر', 'السودان', 'ليبيا', 'الجزائر', 'المغرب', 'تونس', 'موريتانيا', 'مالي', 'نيجيريا'] },
    { l: 'الأندلس', al: ['الأندلس', 'اسبانيا', 'إسبانيا'], cs: [], hn: ['الأندلس', 'قرطبة', 'إشبيلية', 'شذونة'], st: 5,
      note: 'في الأندلس كان الأنصار من أكثر القبائل، وانتسب بنو الأحمر ملوك غرناطة إلى سعد بن عبادة. ولا يسجّل الأطلس أسرة أنصارية تسكن إسبانيا اليوم.' },
    { l: 'نجد', al: ['نجد'], c: 'السعودية', ks: ['الرياض', 'بريدة', 'جلاجل', 'عنيزة', 'شقراء', 'الخرج', 'الدرعية', 'حائل', 'المجمعة', 'الزلفي'], hn: ['القصب', 'القرعة'] },
    { l: 'القصيم', al: ['القصيم'], c: 'السعودية', ks: ['بريدة', 'عنيزة', 'الرس', 'البكيرية'] },
    { l: 'الحجاز', al: ['الحجاز'], c: 'السعودية', ks: ['مكة المكرمة', 'المدينة المنورة', 'جدة', 'الطائف', 'ينبع البحر', 'ينبع النخل', 'وادي فاطمة', 'البرابر', 'الحميمة', 'حداء', 'هدى الشام', 'ساية', 'الجمالة', 'بحرة', 'دف زيني', 'المقيطع', 'رابغ'], hn: ['الحجاز', 'المدينة', 'المدينة المنورة', 'مكة', 'مكة المكرمة', 'قباء', 'جدة', 'حداء', 'وادي فاطمة', 'الحميمة', 'ينبع النخل', 'الأبواء', 'هدى الشام', 'تيماء'] },
    { l: 'المنطقة الشرقية', al: ['المنطقة الشرقية', 'الشرقية'], c: 'السعودية', ks: ['الدمام', 'الأحساء', 'الجبيل', 'رأس تنورة', 'دارين', 'رحيمة', 'القطيف', 'الخبر'], hn: ['جزيرة تاروت'] },
    { l: 'صعيد مصر', al: ['الصعيد', 'صعيد مصر'], c: 'مصر', ks: ['جرجا', 'إدفو', 'إسنا', 'طهطا', 'أبو قرقاص', 'فرشوط', 'السمطا', 'بني مزار', 'بني حرام', 'البلينا', 'الكنوز', 'صعايدة كلح الجبل', 'برديس', 'هو', 'حجازة قبلي', 'الأنصار', 'محافظة سوهاج'], hn: ['قوص', 'بحري منفلوط', 'برديس'] },
    { l: 'حضرموت', al: ['حضرموت'], c: 'اليمن', ks: ['تريم', 'شبام', 'المكلا', 'وادي باوزير', 'مودودة', 'الدوعن', 'حورة', 'ضري', 'الواسطة', 'الواسطة وقسم', 'سدبة', 'الديس'], hn: ['حضرموت', 'تريم', 'شبام وتريم', 'غيظة باكريت'] },
  ];
  const AK_CAL = { 'السعودية': ['السعودية', 'المملكة', 'المملكة العربية السعودية'], 'الإمارات': ['الإمارات', 'الامارات العربية المتحدة'], 'عُمان': ['عمان', 'سلطنة عمان'], 'مصر': ['مصر'], 'السودان': ['السودان'], 'سوريا': ['سوريا', 'سورية'], 'المغرب': ['المغرب', 'المملكة المغربية'], 'تركيا': ['تركيا'], 'إندونيسيا': ['إندونيسيا', 'اندونيسيا'], 'فلسطين': ['فلسطين'], 'الأردن': ['الأردن'], 'العراق': ['العراق'] };
  const AK_PAL = { 'المدينة المنورة': ['المدينة', 'يثرب', 'طيبة', 'المدينة النبوية'], 'مكة المكرمة': ['مكة'], 'القدس': ['بيت المقدس'], 'الأحساء': ['الاحسا', 'الحسا'], 'إسطنبول': ['اسطنبول', 'القسطنطينية'] };
  /* أسماء أماكن تشبه كلمات عامة، فلا يُتعرَّف عليها وحدها */
  const AK_PSKIP = new Set(['السوق', 'هو', 'الأنصار', 'المصدر', 'البحر', 'أهل ماء', 'حسان', 'بيت عطاء', 'بلاد عك', 'الجزيرة']);
  let AKD = null;
  function akDict() {
    if (AKD) return AKD;
    const M = new Map(); let maxN = 1;
    const add = (phrase, e) => {
      const k = AKW(phrase); if (!k) return;
      const n = k.split(' ').length;
      if (n === 1 && (k.length < 3 || AK_STOP.has(k))) return;
      if (n > maxN) maxN = n;
      const L = M.get(k) || [];
      const same = L.find(x => x.id === e.id); if (same) return;
      if (e.ty === 'anc') { const o = L.findIndex(x => x.ty === 'anc'); if (o >= 0) { if ((L[o].w || 0) >= (e.w || 0)) return; L.splice(o, 1); } }
      L.push(e); M.set(k, L);
    };
    const W = {};
    const where = (id, label) => (W[id] = W[id] || { id: 'w:' + id, ty: 'where', label, cs: null, ks: null, hn: new Set() });
    /* الأماكن التاريخية في السجل (الطبقات القديمة) */
    const HB = new Set(D.pts.filter(r => r.l === 'L1' || r.l === 'L4' || r.l === 'L5').map(r => akBase(r.pp || r.p)).filter(Boolean));
    ['الأوس', 'الخزرج'].forEach(t => {
      const e = { id: 't:' + t, ty: 'tribe', v: t, label: t };
      [t, t + 'ي', t + 'يون'].forEach(p => add(p, e));
    });
    const BN = new Map();
    D.groups.forEach(g => { if (g.b) BN.set(g.b, -1); });
    ((D.bellies && D.bellies.bellies) || []).forEach((b, i) => BN.set(b.name, i));
    BN.forEach((bi, name) => {
      const e = { id: 'b:' + name, ty: 'belly', v: name, bi, label: name };
      const core = name.replace(/^بنو\s+/, '');
      ['بنو ', 'بني ', 'بطن '].forEach(p => add(p + core, e));
      if (core.split(' ').length > 2) { const c2 = core.split(' ').slice(0, 1).join(' '); ['بنو ', 'بني '].forEach(p => add(p + c2, e)); }
    });
    const countries = new Set([...D.places.map(p => p.c), ...D.fams.flatMap(f => f.s.map(s => s.c))].filter(Boolean));
    countries.forEach(c => {
      const w = where('c:' + c, c); w.cs = new Set([c]);
      if (HB.has(c)) w.hn.add(c);
      [c, ...(AK_CAL[c] || [])].forEach(p => add(p, w));
    });
    D.places.forEach(p => {
      const b = akBase(p.p); if (!b || countries.has(b) || AK_PSKIP.has(b)) return;
      const w = where('p:' + b, b); w.ks = w.ks || new Set(); w.ks.add(key(p.p, p.c));
      if (HB.has(b)) w.hn.add(b);
      (AK_PAL[b] || []).forEach(a => { if (HB.has(a)) w.hn.add(a); add(a, w); });
      add(b, w);
    });
    AK_REG.forEach(r => {
      const w = where('r:' + r.l, r.l); w.reg = r; w.note = r.note || ''; w.st = r.st;
      if (r.ks) { w.ks = new Set(D.places.filter(p => p.c === r.c && r.ks.includes(akBase(p.p))).map(p => key(p.p, p.c))); }
      else w.cs = new Set(r.cs);
      (r.hn || []).forEach(h => w.hn.add(h));
      r.al.forEach(a => { const o = (M.get(AKW(a)) || []).find(x => x.ty === 'where'); if (o && o !== w) M.set(AKW(a), (M.get(AKW(a)) || []).filter(x => x !== o)); add(a, w); });
    });
    /* اسم تاريخي لمكان معروف («المدينة»، «الشام») يُضمّ إليه، ولا يصير مكانًا ثانيًا */
    HB.forEach(b => {
      if (AK_PSKIP.has(b) || b.length < 3) return;
      const o = (M.get(AKW(b)) || []).find(x => x.ty === 'where');
      if (o) { o.hn.add(b); return; }
      const w = where('h:' + b, b); w.hn.add(b); add(b, w);
    });
    /* الأجداد: كما في سجل الأسر، ثم الأشخاص في الموسوعة */
    const famsOfC = c => D.fams.filter(f => f.c === c).length;
    const ANC = {};
    D.fams.forEach(f => { if (f.c && !/كما في/.test(f.c) && !ANC[f.c]) ANC[f.c] = { id: 'a:' + f.c, ty: 'anc', v: f.c, pid: null, label: f.c, w: famsOfC(f.c) }; });
    /* «عبد الله» و«أبو أيوب» وحدة واحدة، ثم يكفي الاسم واسم الأب: «جابر بن عبد الله» */
    const ancKeys = n => {
      const b = akBase(n), t = b.split(/\s+/), u = [], out = [b];
      for (let i = 0; i < t.length; i++) { if (/^(عبد|أبو|ابو)$/.test(t[i]) && t[i + 1]) { u.push(t[i] + ' ' + t[i + 1]); i++; } else u.push(t[i]); }
      if (/^(أبو|ابو) /.test(u[0])) { out.push(u[0]); if (u[1] && u[1] !== 'بن') out.push(u.slice(0, 2).join(' ')); }
      if (u[1] === 'بن' && u.length > 3) out.push(u.slice(0, 3).join(' '));
      return out;
    };
    Object.entries(PEO).forEach(([pid, p]) => {
      const b = akBase(p.name);
      const fc = Object.keys(ANC).find(c => AKW(c) === AKW(b));
      const e = fc ? ANC[fc] : { id: 'a:p:' + pid, ty: 'anc', v: null, pid, label: b, w: 0 };
      if (fc) { e.pid = e.pid || pid; }
      e.w = Math.max(e.w || 0, (fc ? famsOfC(fc) : 0) + famIdsOf(p).length + (p.recs || []).length * 0.01);
      ancKeys(p.name).forEach(k => add(k, e));
    });
    Object.values(ANC).forEach(e => ancKeys(e.v).forEach(k => add(k, e)));
    D.fams.forEach(f => {
      const e = { id: 'f:' + f.id, ty: 'fam', fid: f.id, label: f.n };
      const b = akBase(f.n); add(b, e);
      const t = akToks(b); if (t[0] === 'ال' && t.length > 1) add(t.slice(1).join(' '), e);
    });
    AKD = { M, maxN };
    return AKD;
  }
  function akParse(q) {
    const { M, maxN } = akDict(), toks = akToks(q);
    const ents = [], unk = []; let tm = '';
    let i = 0;
    while (i < toks.length) {
      let hit = null;
      for (let n = Math.min(maxN, toks.length - i); n >= 1 && !hit; n--) {
        const tail = toks.slice(i + 1, i + n).map(akAl).join(' ');
        for (const v of akVars(toks[i])) { const L = M.get(tail ? v + ' ' + tail : v); if (L) { hit = { L, n }; break; } }
      }
      if (hit) {
        const top = Math.min(...hit.L.map(e => AK_RANK[e.ty]));
        hit.L.filter(e => AK_RANK[e.ty] === top).forEach(e => { if (!ents.some(x => x.id === e.id)) ents.push(e); });
        i += hit.n; continue;
      }
      const v = akVars(toks[i]);
      if (v.some(x => AK_NOW.has(x))) tm = 'now';
      else if (v.some(x => AK_OLD.has(x))) tm = tm || 'old';
      else if (!v.some(x => AK_STOP.has(x)) && !/^\d+$/.test(toks[i]) && toks[i].length > 1) unk.push(toks[i]);
      i++;
    }
    return { ents, unk, tm, toks };
  }
  const AKN = n => n === 1 ? 'أسرة واحدة' : n === 2 ? 'أسرتان' : n <= 10 ? `${AR(n)} أسر` : `${AR(n)} أسرة`;
  const akBeni = v => String(v).replace(/^بنو /, 'بني ');
  const akGen = v => String(v).replace(/^(أبو|ابو) /, 'أبي ');
  const akSIn = (w, s) => (w.cs && w.cs.has(s.c)) || (w.ks && (w.ks.has(key(s.b, s.c)) || w.ks.has(key(s.p, s.c))));
  const akTm = (tm, s) => !tm || (tm === 'now' ? s.k === 'معاصر' : s.k !== 'معاصر');
  function akAnc(e, f) { return (e.v && f.c === e.v) || (e.pid && PEO[e.pid] && famIdsOf(PEO[e.pid]).includes(f.id)); }
  function akFilter(P) {
    return D.fams.filter(f => {
      if (P.t.length && !P.t.some(e => f.t === e.v)) return false;
      if (P.b.length && !P.b.some(e => f.b === e.v)) return false;
      if (P.a.length && !P.a.some(e => akAnc(e, f))) return false;
      if ((P.w.length || P.tm) && !f.s.some(s => akTm(P.tm, s) && (!P.w.length || P.w.some(w => akSIn(w, s))))) return false;
      return true;
    });
  }
  function akRecs(P) {
    if (!P.w.length || P.tm === 'now') return [];
    const hn = new Set(P.w.flatMap(w => [...w.hn]));
    if (!hn.size) return [];
    return D.pts.filter(r => (r.l === 'L1' || r.l === 'L4' || r.l === 'L5') && r.k !== 'fam' && hn.has(akBase(r.pp || r.p))).filter(r => {
      const p = PEO[r.id];
      if (P.t.length && !(p && P.t.some(e => p.tribe === e.v))) return false;
      if (P.b.length && !(p && P.b.some(e => p.belly === e.v || p.bc === e.v))) return false;
      return !P.a.length;
    });
  }
  /* توزيع الأسر: بالمدن داخل البلد أو المنطقة، وبالبلدان إذا لم يُسأل عن مكان */
  function akBreak(F, P) {
    const one = P.w.length === 1 && !P.w[0].cs && P.w[0].ks && P.w[0].ks.size === 1;
    if (one) return { by: '', rows: [] };
    const byCity = P.w.length > 0, m = new Map();
    F.forEach(f => {
      const seen = new Set();
      f.s.filter(s => akTm(P.tm || (byCity ? '' : 'now'), s) && (!byCity || P.w.some(w => akSIn(w, s)))).forEach(s => {
        const k = byCity ? key(s.b, s.c) : s.c; if (!k || seen.has(k)) return; seen.add(k);
        const r = m.get(k) || { k, l: byCity ? (s.b || s.p) : s.c, c: s.c, n: 0 }; r.n++; m.set(k, r);
      });
    });
    return { by: byCity ? 'city' : 'country', rows: [...m.values()].sort((a, b) => b.n - a.n || a.l.localeCompare(b.l, 'ar')) };
  }
  function akEv(F) {
    const n = { s: 0, br: 0, o: 0 };
    F.forEach(f => { const r = EVOf(f.bs).r; if (r <= 1) n.s++; else if (r === 3) n.br++; else n.o++; });
    const parts = [];
    if (n.s) parts.push(`بوثيقة أو كتاب: ${AR(n.s)}`);
    if (n.br) parts.push(`فرع من أسرة في الأطلس: ${AR(n.br)}`);
    if (n.o) parts.push(`بحسب رواية الأسرة: ${AR(n.o)}`);
    return parts.length ? 'دليل النسب · ' + parts.join(' · ') : '';
  }
  const AK_EX = ['وين ينتشر الخزرج في مصر؟', 'أسر بني النجار اليوم', 'ذرية سعد بن عبادة في اليمن', 'من الأنصار في الكوفة؟', 'كم أسرة من الأوس؟', 'ليش سُمّوا الأنصار؟'];
  const AK = { q: '', drop: new Set(), res: null, last: null, t: 0 };
  /* أسئلة عامة لها جواب ثابت مأخوذ من نص القصة المراجَع */
  function akTopic(nq, P) {
    const has = re => re.test(nq);
    const plain = !P.w.length && !P.b.length && !P.a.length;
    const C = new Set(D.fams.flatMap(f => f.s.filter(s => s.k === 'معاصر').map(s => s.c)));
    if (plain && has(/(ليش|لماذا|لم|سبب|ليه).*(سمو|سموا|تسمي|سميت|سماهم)|(تسميه|معنى|سبب تسميه) (ال)?انصار/))
      return { title: 'لماذا سُمّوا «الأنصار»؟', lead: 'لأنهم آووا النبي ﷺ والمهاجرين ونصروهم، فسمّاهم الله بهذا الاسم في كتابه: ﴿وَالسَّابِقُونَ الْأَوَّلُونَ مِنَ الْمُهَاجِرِينَ وَالْأَنصَارِ﴾ (التوبة: 100).', note: 'وسُئل أنس بن مالك: أكنتم تُسمَّون به أم سمّاكم الله؟ قال: «بل سمّانا الله» (صحيح البخاري).', acts: [['story:2', 'شاهد محطة «النصرة» على الخريطة']] };
    if (plain && !P.t.length && has(/(من|مين|منو|وش|ايش|ما) (هم )?(هم )?(ال)?انصار( |$)|^(ال)?انصار$/))
      return { title: 'من هم الأنصار؟', lead: 'الأنصار هم الأوس والخزرج، أهل يثرب (المدينة) من الأزد. بايعوا النبي ﷺ في العقبة، ثم آووه والمهاجرين ونصروهم، فسمّاهم الله «الأنصار».', note: `ويجمع الأطلس ${AKN(D.fams.length)} تنتسب إليهم، تسكن اليوم ${AR(C.size)} دولة.`, acts: [['story:0', 'شاهد قصتهم في 3 دقائق'], ['fams', 'أُسر الأنصار']] };
    if (plain && has(/(فرق|الفرق|بين) .*(اوس|خزرج)|(من|مين) (هم )?(ال)?(اوس|خزرج) (و|او) ?(ال)?(اوس|خزرج)/)) {
      const a = D.fams.filter(f => f.t === 'الأوس').length, k = D.fams.filter(f => f.t === 'الخزرج').length;
      return { title: 'الأوس والخزرج', lead: 'الأوس والخزرج أخوان، ابنا حارثة بن ثعلبة من الأزد، وأمّهما قَيلة، ولذلك يُقال لهم «بنو قيلة». نزلوا يثرب قبل الإسلام، وصاروا معًا «الأنصار».', note: `في الأطلس ${AKN(k)} من الخزرج، و${AKN(a)} من الأوس، والباقي لم تُحدَّد قبيلته في مصدره.`, acts: [['story:0', 'من أين جاؤوا؟ شاهد المحطة الأولى']] };
    }
    if (!P.w.some(w => w.label !== 'بدر') && !P.a.length && has(/(^| )(ب|ل|و)?بدر( |$)|بدري|بدريين|البدريون/)) {
      const B = Object.values(PEO).filter(p => p.cat === 'badr'), Bd = Object.values(PEO).filter(p => p.cat === 'badr_disputed');
      const kh = B.filter(p => p.tribe === 'الخزرج').length, aw = B.filter(p => p.tribe === 'الأوس').length;
      return { title: 'الأنصار في بدر', lead: `يسجّل الأطلس ${AR(B.length)} من الأنصار شهدوا بدرًا سنة 2هـ، منهم ${AR(kh)} من الخزرج و${AR(aw)} من الأوس${Bd.length ? `، و${AR(Bd.length)} آخرين اختُلف في شهودهم` : ''}.`, note: 'الأسماء من قوائم ابن إسحاق وابن هشام وغيرهما، ولكل اسم إحالته. ومن الصحابة من لم يشهدها وشهدها أبوه، مثل جابر بن عبد الله والنعمان بن بشير.', acts: [['preset:prophet', 'اعرضهم على الخريطة']] };
    }
    if (plain && has(/عقبه|بيعه|بايعو|بايعوا/))
      return { title: 'بيعة العقبة', lead: 'في موسم الحج لقي ستة من الخزرج النبيَّ ﷺ عند العقبة فآمنوا. وفي العام التالي بايعه اثنا عشر رجلًا (العقبة الأولى)، ثم ثلاثة وسبعون رجلًا وامرأتان (العقبة الثانية) على النصرة.', note: `بحسب سيرة ابن إسحاق. ويسمّي الأطلس ${AR(AQ1_8.size)} من أهل العقبة الأولى، و${AR(AQ2_8.size)} من أهل الثانية.`, acts: [['story:1', 'شاهد محطة «البيعة»']] };
    if (plain && has(/حره/)) {
      const n = D.fams.filter(f => (D.moves[f.id] || []).some(m => /الحرّة|الحره/.test(norm(m.c)) || /الحرّة/.test(m.c))).length;
      return { title: 'وقعة الحرّة (63هـ)', lead: 'في ذي الحجة سنة 63هـ دخل جيش يزيد المدينة. قاد عبد الله بن حنظلة الأنصار، فقدّم أبناءه واحدًا بعد واحد حتى قُتلوا، ثم قُتل. وعدّ خليفة بن خياط من قتلى الأنصار مئة وثلاثة وسبعين رجلًا.', note: n ? `ويصنّف الأطلس خروج ${AKN(n)} من المدينة ضمن «حركة الحرّة».` : '', acts: [['story:4', 'شاهد محطة «الحرّة»']] };
    }
    if (plain && !P.t.length && has(/(كيف|وش|ايش|ما) .*(عرفتم|تعرفون|تثبتون|تتحققون|دليل|الادله|اثبات)|(ما|وش) (هو )?(ال)?دليل/)) {
      const m = new Map(); D.fams.forEach(f => { const v = EVF(f), l = v.l; m.set(l, (m.get(l) || 0) + 1); });
      return { title: 'كيف نعرف نسب الأسرة؟', lead: 'لكل أسرة في الأطلس دليل نسب، ونقول بوضوح نوعه: وثيقة أسرية مؤرخة، أو مصدر مدوّن، أو الاثنان معًا، أو رواية الأسرة نفسها.', bars: [...m].sort((a, b) => b[1] - a[1]).map(([l, n]) => ({ l, n })), acts: [['fams', 'ابحث عن أسرة وشف دليلها']] };
    }
    if (plain && !P.t.length && has(/(اضيف|اضافه|ضيف|اسجل|تسجيل|انضم).*(اسر|عايل|عائل)|(اسرتي|عايلتي|عائلتي|اسرتنا) (مو|ليست|غير|مب|ما هي) موجود/))
      return { title: 'أسرتي ليست في الأطلس', lead: 'يضم الأطلس الأسر التي لها دليل نسب مذكور: وثيقة، أو مصدر مدوّن، أو رواية أسرية منقولة في المصادر. وخاصية إرسال الوثائق إلى الأطلس قيد الإعداد.', acts: [['fams', 'ابحث في الأسر أولًا']] };
    if (plain && !P.t.length && has(/(وش|ايش|ما|ماهو|ما هو) (هو |هذا |هذي )?(ال)?(اطلس|موقع)/))
      return { title: 'ما هو أطلس الأنصار؟', lead: `أطلس يتتبّع أسر الأنصار من المدينة إلى اليوم: ${AKN(D.fams.length)} في ${AR(C.size)} دولة، ولكل أسرة رحلتها على الخريطة ودليل نسبها.`, acts: [['story:0', 'ابدأ بقصة الأنصار'], ['fams', 'أُسر الأنصار'], ['research', 'للباحثين']] };
    return null;
  }
  function akAnswer(q) {
    const R = akParse(q), nq = ' ' + AKW(q) + ' ';
    const orig = new Map(String(q).split(/\s+/).map(w => w.replace(/[؟?!.,،:«»"]/g, '')).filter(Boolean).map(w => [qn(w), w]));
    R.unk = R.unk.map(t => orig.get(t) || t);
    const ents = R.ents.filter(e => !AK.drop.has(e.id));
    const P = { t: ents.filter(e => e.ty === 'tribe'), b: ents.filter(e => e.ty === 'belly'), a: ents.filter(e => e.ty === 'anc'), w: ents.filter(e => e.ty === 'where'), fa: ents.filter(e => e.ty === 'fam'), tm: AK.drop.has('tm') ? '' : R.tm };
    const res = { q, ents, unk: R.unk, P, tm: P.tm };
    if (P.fa.length && !P.t.length && !P.b.length && !P.a.length && !P.w.length) {
      res.kind = 'fam'; res.F = P.fa.map(e => byId[e.fid]).filter(Boolean); return res;
    }
    const T = akTopic(nq.trim(), P);
    if (T) { res.kind = 'topic'; Object.assign(res, T); return res; }
    if (!P.t.length && !P.b.length && !P.a.length && !P.w.length && !P.tm) {
      res.kind = 'none';
      const raw = R.unk.join(' ');
      if (raw) {
        const old = FS.q, oldT = FS.t; FS.q = raw; FS.t = '';
        res.sug = fshSearch().slice(0, 5); FS.q = old; FS.t = oldT;
      } else res.sug = [];
      return res;
    }
    res.kind = 'list';
    res.F = akFilter(P); res.recs = akRecs(P); res.br = akBreak(res.F, P);
    if (!res.F.length && !res.recs.length) {
      res.alt = [];
      const tryP = (lab, Q) => { const n = akFilter(Q).length; if (n) res.alt.push({ lab: lab(n), drop: Q.dropIds }); };
      if (P.w.length && (P.t.length || P.b.length || P.a.length)) tryP(n => `${AKN(n)} ${akWho(P)} في أماكن أخرى`, Object.assign({}, P, { w: [], tm: '', dropIds: P.w.map(w => w.id) }));
      if (P.w.length && (P.t.length || P.b.length || P.a.length)) tryP(n => `${AKN(n)} في ${P.w.map(w => w.label).join(' و')} من قبائل وبطون أخرى`, Object.assign({}, P, { t: [], b: [], a: [], dropIds: [...P.t, ...P.b, ...P.a].map(e => e.id) }));
      if (P.tm) tryP(n => `${AKN(n)} إذا لم نقيّد بالزمن`, Object.assign({}, P, { tm: '', dropIds: ['tm'] }));
    }
    return res;
  }
  /* الأسر التي تسكن المكان اليوم أولًا، ثم الأوثق دليلًا */
  function akOrder(F, P) {
    const here = f => P.w.length && f.s.some(s => s.k === 'معاصر' && P.w.some(w => akSIn(w, s))) ? 0 : 1;
    return famSort8(F).map((f, i) => [f, i]).sort((a, b) => here(a[0]) - here(b[0]) || EVOf(a[0].bs).r - EVOf(b[0].bs).r || a[1] - b[1]).map(x => x[0]);
  }
  function akWho(P) {
    const parts = [];
    if (P.b.length) parts.push('من ' + P.b.map(e => akBeni(e.v)).join(' و'));
    else if (P.t.length) parts.push('من ' + P.t.map(e => e.v).join(' و'));
    if (P.a.length) parts.push('من ذرية ' + P.a.map(e => akGen(e.label)).join(' و'));
    return parts.join(' ');
  }
  const akRow = f => {
    const now = placesTxt(nowPlaces(f));
    const line = [f.t, f.b, now ? `اليوم في ${now}` : ''].filter(Boolean).join(' · ');
    return `<button type="button" class="fr" data-akf="${esc(f.id)}"><span><b>${esc(f.n)}</b><small>${esc(line)}</small>${evBadge(f)}</span><span class="go" aria-hidden="true">دليلها ‹</span></button>`;
  };
  const akBars = (rows, attr) => {
    const mx = Math.max(1, ...rows.map(r => r.n));
    return `<div class="ak-bars">${rows.map(r => `<${attr ? 'button type="button"' : 'div'} class="akb"${attr ? ` ${attr}="${esc(r.k)}"` : ''}><span>${esc(r.l)}</span><i style="--w:${Math.max(6, Math.round(100 * r.n / mx))}%"></i><b>${AR(r.n)}</b></${attr ? 'button' : 'div'}>`).join('')}</div>`;
  };
  const akBtn = ([k, l], main) => `<button type="button" class="ak-btn${main ? ' main' : ''}" data-ak="${esc(k)}">${esc(l)}</button>`;
  function akRender() {
    const box = $('#askAns'), got = $('#askGot'), q = AK.q.trim();
    if (!q) {
      got.innerHTML = '';
      box.innerHTML = `<p class="ak-intro">اكتب سؤالك بكلامك، ويجيبك الأطلس من بياناته نفسها، ثم يفتح لك الخريطة على الجواب.</p><p class="ak-h">جرّب</p><div class="ak-ex">${AK_EX.map(x => `<button type="button" data-akq="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
      AK.res = null; return;
    }
    const r = akAnswer(q); AK.res = r;
    const chips = r.ents.map(e => `<button type="button" class="akc" data-drop="${esc(e.id)}" aria-label="احذف «${esc(e.label)}» من السؤال">${esc(e.ty === 'anc' ? 'ذرية ' + akGen(e.label) : e.ty === 'belly' ? akBeni(e.v) : e.label)}<span aria-hidden="true">✕</span></button>`);
    if (r.tm) chips.push(`<button type="button" class="akc" data-drop="tm" aria-label="احذف الزمن من السؤال">${r.tm === 'now' ? 'اليوم' : 'قديمًا'}<span aria-hidden="true">✕</span></button>`);
    const unk = r.unk.length && r.kind !== 'none' && r.kind !== 'topic' ? `<span class="akc unk">لم أتعرّف على: ${esc(r.unk.slice(0, 3).join('، '))}</span>` : '';
    got.innerHTML = chips.length || unk ? `<span class="ak-gl">فهمتُ سؤالك هكذا:</span>${chips.join('')}${unk}` : '';
    let h = '';
    if (r.kind === 'topic') {
      h = `<h4 class="ak-t">${esc(r.title)}</h4><p class="ak-lead">${esc(r.lead)}</p>${r.note ? `<p class="ak-note">${esc(r.note)}</p>` : ''}${r.bars ? akBars(r.bars.map(x => ({ k: x.l, l: x.l, n: x.n }))) : ''}<div class="ak-acts">${r.acts.map((a, i) => akBtn(a, i === 0)).join('')}</div>`;
    } else if (r.kind === 'fam') {
      const f = r.F[0];
      if (r.F.length === 1) {
        const now = nowPlaces(f), v = EVF(f);
        const lin = [f.t ? 'من ' + f.t : '', f.b ? akBeni(f.b) : '', f.c ? 'تنتسب إلى ' + akGen(f.c) : ''].filter(Boolean).join('، ');
        const sent = [lin ? lin + '.' : 'أسرة أنصارية لم يُسمَّ بطنها بعد.', now.length ? `تسكن اليوم ${placesTxt(now)}.` : ''].filter(Boolean).join(' ');
        h = `<h4 class="ak-t">${esc(f.n)}</h4><p class="ak-lead">${esc(sent)}</p><p class="ak-note">${evBadge(f)} ${esc(v.d)}</p><div class="ak-acts">${akBtn(['fam:' + f.id, 'رحلتها ودليل نسبها'], true)}${akBtn(['share', 'انسخ رابط الجواب'])}</div>`;
      } else h = `<p class="ak-lead">وجدتُ ${AKN(r.F.length)} بهذا الاسم:</p><div class="fsh-res">${r.F.map(akRow).join('')}</div>`;
    } else if (r.kind === 'none') {
      const un = r.unk.filter(w => w.length > 2).slice(0, 2).join(' ');
      h = `<p class="ak-lead">${un ? (r.sug.length ? `لم أجد اسمًا مطابقًا تمامًا لـ«${esc(un)}»، وهذا أقرب ما في الأطلس:` : `لا أجد في الأطلس أسرة أو مكانًا أو شخصًا باسم «${esc(un)}».`) : 'لم أفهم السؤال تمامًا.'}</p>` + (r.sug.length ? `<div class="fsh-res">${r.sug.map(akRow).join('')}</div>` : '') + `<p class="ak-note">اسأل عن قبيلة (الأوس، الخزرج)، أو بطن (بنو النجار)، أو صحابي (سعد بن عبادة)، أو بلد ومدينة، أو اسم أسرة.</p>` +
        `<p class="ak-h">أو جرّب</p><div class="ak-ex">${AK_EX.slice(0, 4).map(x => `<button type="button" data-akq="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
    } else {
      const P = r.P, F = r.F, who = akWho(P), wh = P.w.map(w => w.label).join(' و');
      const tmTxt = r.tm === 'now' ? '، بحسب مواطنها اليوم' : r.tm === 'old' ? '، بحسب محطاتها التاريخية' : '';
      const per = P.a.length === 1 && P.a[0].pid ? PEO[P.a[0].pid] : null;
      if (per) {
        const tags = [per.tribe, per.belly ? akBeni(per.belly) : '', CATL[per.cat] || '', bkOf(per)].filter(Boolean);
        h += `<div class="ak-per"><b>${esc(akBase(per.name))}</b><small>${esc(tags.join(' · '))}</small></div>`;
      }
      const notes = P.w.map(w => w.note).filter(Boolean);
      if (P.t.length === 1 && !P.b.length && !P.a.length && !P.w.length) notes.push('الأوس والخزرج أخوان، ابنا حارثة بن ثعلبة من الأزد، وكلاهما من الأنصار.');
      if (F.length) {
        h += `<p class="ak-lead">في الأطلس <b>${AKN(F.length)}</b> ${esc(who)}${wh ? ' في ' + esc(wh) : ''}${esc(tmTxt)}.</p>`;
        if (P.w.length && !r.tm) {
          const nowN = F.filter(f => f.s.some(s => s.k === 'معاصر' && P.w.some(w => akSIn(w, s)))).length;
          if (nowN && nowN < F.length) h += `<p class="ak-note">منها ${AR(nowN)} تسكنها اليوم، و${AR(F.length - nowN)} مرّت بها في تاريخها.</p>`;
          else if (!nowN) h += `<p class="ak-note">كلها مرّت بها في تاريخها، ولا تسكنها اليوم بحسب الأطلس.</p>`;
        }
        notes.forEach(n => { h += `<p class="ak-note">${esc(n)}</p>`; });
        if (r.br.rows.length > 1) h += `<p class="ak-h">${r.br.by === 'city' ? 'أين تسكن؟' : 'في أيّ البلدان؟'}</p>` + akBars(r.br.rows.slice(0, 8), 'data-akp');
        const ev = akEv(F); if (ev) h += `<p class="ak-ev">${esc(ev)}</p>`;
        const acts = [['map', 'اعرضها على الخريطة']];
        if (per && (spreadSet(P.a[0].pid).fids.size)) acts.push(['spread:' + P.a[0].pid, 'انتشار ذريته على الخريطة']);
        if (per) acts.push(['per:' + P.a[0].pid, 'ترجمته وأدلّته']);
        acts.push(['share', 'انسخ رابط الجواب']);
        h += `<div class="ak-acts">${acts.map((a, i) => akBtn(a, i === 0)).join('')}</div>`;
        const n = AK.n || 6;
        h += `<p class="ak-h">${F.length === 1 ? 'الأسرة' : 'الأسر'}</p><div class="fsh-res">${akOrder(F, P).slice(0, n).map(akRow).join('')}</div>`;
        if (F.length > n) h += `<button type="button" class="fsh-more" data-ak="more">اعرض ${AKN(Math.min(30, F.length - n))} أخرى</button>`;
      } else if (!r.recs.length) {
        h += `<p class="ak-lead">لا يسجّل الأطلس أسرة ${esc(who)}${wh ? ' في ' + esc(wh) : ''}${esc(tmTxt)}.</p>`;
        notes.forEach(n => { h += `<p class="ak-note">${esc(n)}</p>`; });
        if (r.alt && r.alt.length) h += `<p class="ak-h">لكن</p><div class="ak-ex">${r.alt.map(a => `<button type="button" data-akd="${esc(a.drop.join('|'))}">${esc(a.lab)}</button>`).join('')}</div>`;
      } else notes.forEach(n => { h += `<p class="ak-note">${esc(n)}</p>`; });
      if (r.recs.length) {
        const names = r.recs.slice(0, 8);
        h += `<p class="ak-h">في السجل التاريخي</p><p class="ak-note">ذكرت المصادر ${AR(r.recs.length)} ${r.recs.length > 10 ? 'اسمًا' : r.recs.length > 2 ? 'أسماء' : r.recs.length === 2 ? 'اسمين' : 'اسمًا'} من الأنصار ${esc(who)} ارتبطت بـ${esc(wh)}:</p><div class="ak-recs">${names.map(x => `<button type="button" data-akr="${esc(x.id)}"><b>${esc(akBase(x.n))}</b><small>${esc([akBase(x.pp || x.p), x.srcs && x.srcs[0] ? x.srcs[0].b : ''].filter(Boolean).join(' · '))}</small></button>`).join('')}</div>`;
        if (!F.length) h += `<div class="ak-acts">${akBtn(['recs', 'اعرضها على الخريطة'], true)}${P.w[0] && P.w[0].st != null ? akBtn(['story:' + P.w[0].st, 'شاهد المحطة في القصة']) : ''}${akBtn(['share', 'انسخ رابط الجواب'])}</div>`;
      }
    }
    box.innerHTML = `<article class="ak">${h}</article>`;
    try { history.replaceState(null, '', location.pathname + location.search + '#ask=' + encodeURIComponent(q)); } catch (e) { /* بيئة مقيّدة */ }
  }
  function askRun(q, keepDrop) {
    AK.q = q; AK.n = 6; if (!keepDrop) AK.drop = new Set();
    const i = $('#askQ'); if (i.value !== q) i.value = q;
    akRender(); $('#askBody').scrollTop = 0;
  }
  function askOpen(q) {
    markSeen();
    const box = $('#ask');
    if (box.hidden) { AK.last = document.activeElement; box.hidden = false; document.documentElement.style.overflow = 'hidden'; }
    askRun(q || '');
    if (!q) setTimeout(() => focusQuiet($('#askQ')), 60);
    else setTimeout(() => focusQuiet($('#askT')), 60);
  }
  function askClose(back) {
    const box = $('#ask'); if (box.hidden) return;
    box.hidden = true; document.documentElement.style.overflow = '';
    try { if (/^#ask/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* بيئة مقيّدة */ }
    if (back !== false) focusQuiet(AK.last);
  }
  function akMap(place) {
    const r = AK.res; if (!r || !r.F) return;
    const P = r.P, lab = esc(AK.q.replace(/[؟?]+$/, ''));
    askClose(false);
    if (place && placeBy[place]) { selectPlace(place); setList(r.F.filter(f => f.s.some(s => key(s.b, s.c) === place)), lab); }
    else {
      const w = P.w.length === 1 ? P.w[0] : null;
      if (w && w.cs && w.cs.size === 1) selectCountry([...w.cs][0]);
      else if (w && w.ks && w.ks.size === 1) selectPlace([...w.ks][0]);
      setList(r.F, lab);
    }
    openMap();
  }
  function akRecMap() {
    const r = AK.res; if (!r || !r.recs) return;
    const L = r.recs.filter(x => x.pl && x.x != null);
    askClose(false);
    openMap('layers');
    presetApply('all');
    if (L.length) zoomTo6(L.reduce((s, p) => s + p.x, 0) / L.length, L.reduce((s, p) => s + p.y2, 0) / L.length, 3);
  }
  function akShare(btn) {
    const url = location.origin + location.pathname + '#ask=' + encodeURIComponent(AK.q);
    const ok = () => { const t = btn.textContent; btn.textContent = 'تم نسخ الرابط'; setTimeout(() => { btn.textContent = t; }, 2000); };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: 'أطلس الأنصار', text: AK.q, url }).catch(() => { /* أُلغيت المشاركة */ });
    else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, () => { btn.textContent = url; });
    else btn.textContent = url;
  }
  $('#askF').addEventListener('submit', e => { e.preventDefault(); clearTimeout(AK.t); askRun($('#askQ').value.trim()); });
  $('#askQ').addEventListener('input', e => { clearTimeout(AK.t); const v = e.target.value; AK.t = setTimeout(() => askRun(v.trim()), 280); });
  $('#ask').addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-ax]')) { askClose(); return; }
    const x = t.closest('[data-akq]'); if (x) { askRun(x.dataset.akq); return; }
    const d = t.closest('[data-drop]'); if (d) { AK.drop.add(d.dataset.drop); askRun(AK.q, true); return; }
    const dd = t.closest('[data-akd]'); if (dd) { dd.dataset.akd.split('|').forEach(id => AK.drop.add(id)); askRun(AK.q, true); return; }
    const f = t.closest('[data-akf]'); if (f) { askClose(false); fshOpen(f.dataset.akf); return; }
    const rr = t.closest('[data-akr]'); if (rr) { askClose(false); showRecById(rr.dataset.akr); return; }
    const p = t.closest('[data-akp]'); if (p) { const k = p.dataset.akp; if (placeBy[k]) akMap(k); else if (AK.res) { const w = AK.res.P.w; if (!w.length) { askRun(AK.q + ' في ' + k, true); } } return; }
    const b = t.closest('[data-ak]'); if (!b) return;
    const [k, v] = b.dataset.ak.split(/:(.*)/);
    if (k === 'map') akMap();
    else if (k === 'recs') akRecMap();
    else if (k === 'share') akShare(b);
    else if (k === 'more') { AK.n = (AK.n || 6) + 30; akRender(); }
    else if (k === 'story') { askClose(false); storyOpen(+v); }
    else if (k === 'fams') { askClose(false); fshOpen(); }
    else if (k === 'research') { askClose(false); researchOpen(); }
    else if (k === 'fam') { askClose(false); fshOpen(v); }
    else if (k === 'per') { askClose(false); openPerson(v); }
    else if (k === 'spread') { askClose(false); setSpread(v); const m = $('#lmore'); if (m) m.open = true; }
    else if (k === 'preset') { askClose(false); openMap('layers'); presetApply(v); }
  });
  $('#ask').addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); askClose(); return; }
    if (e.key !== 'Tab') return;
    const F = [...$('#askPanel').querySelectorAll('button:not([disabled]), input, [href]')].filter(x => x.offsetParent !== null);
    if (!F.length) return;
    if (e.shiftKey && document.activeElement === F[0]) { e.preventDefault(); F[F.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === F[F.length - 1]) { e.preventDefault(); F[0].focus(); }
  });
  /* المداخل: سطر تحت الأبواب، والبحث في الشريط العلوي (Enter، أو صف «اسأل الأطلس» في النتائج) */
  (function askEntries() {
    const hf = $('#askH');
    if (hf) {
      hf.addEventListener('submit', e => { e.preventDefault(); askOpen($('#askHQ').value.trim()); $('#askHQ').value = ''; });
      hf.addEventListener('click', e => { const x = e.target.closest('[data-akq]'); if (x) askOpen(x.dataset.akq); });
    }
    const qi = $('#q'), res = $('#results'), wrap = qi.closest('.search');
    qi.addEventListener('keydown', e => { if (e.key === 'Enter' && qi.value.trim()) { e.preventDefault(); res.hidden = true; askOpen(qi.value.trim()); qi.value = ''; } });
    qi.addEventListener('input', () => {
      const v = qi.value.trim(); if (akToks(v).length < 2) return;
      res.insertAdjacentHTML('afterbegin', `<button type="button" class="ask-row" data-t="ask"><span>اسأل الأطلس: «${esc(v)}»</span><small>جواب</small></button>`);
      res.querySelectorAll('.muted').forEach(m => m.remove());
      res.hidden = false;
    });
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-t="ask"]'); if (!b) return;
      e.stopPropagation(); res.hidden = true; const v = qi.value.trim(); qi.value = ''; askOpen(v);
    }, true);
  })();

  /* البداية: فجرٌ يتسلل من المدينة، ثم تمتد الهجرات إلى كل قُطر تسكنه أسر الأنصار اليوم */
  function heroLightInit() {
    const cv = $('#hlCv'); if (!cv || !cv.getContext) return;
    const host = cv.parentElement, tip = $('#hlTip'), ctx = cv.getContext('2d');
    const origin = opPoint('place', 'المدينة المنورة');
    if (!origin || typeof Path2D === 'undefined') return;
    const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const DAWN = 5.2;
    // أماكن الأسر الحديثة: كل مكان فيه أسرة، والبعيد جدًا (جاكرتا) خارج الإطار
    const PL = D.places.filter(q => q.x != null && q.y != null && q.f && q.f.length && q.x < 700);
    const best = {};
    PL.forEach(q => { if (q.p === 'المدينة المنورة') return; const k = q.c || q.p; if (!best[k] || best[k].f.length < q.f.length) best[k] = q; });
    const dests = Object.values(best).sort((u, v) => Math.hypot(u.x - origin.x, u.y - origin.y) - Math.hypot(v.x - origin.x, v.y - origin.y));
    const BX0 = Math.min(...PL.map(q => q.x)) - 26, BX1 = Math.max(...PL.map(q => q.x)) + 26;
    const BY0 = Math.min(...PL.map(q => q.y)) - 26, BY1 = Math.max(...PL.map(q => q.y)) + 26;
    const BW = BX1 - BX0, BH = BY1 - BY0;
    const LAND = new Path2D(D.land);
    let T0 = performance.now();
    let W = 1, H = 1, dpr = 1, S = 1, OX = 0, OY = 0, dots = [], maxD = 1, ox0 = 0, oy0 = 0, arcs = [], PLC = [], END = DAWN + 4, vis = true, raf = 0;
    /* ACC: النقاط التي لا يتغير ضوؤها، تُرسم مرة واحدة ثم تُنسخ كما هي في كل لقطة. وdi عدد ما استقر منها */
    const ACC = document.createElement('canvas'), ax = ACC.getContext('2d'); let di = 0;
    const toC = q => [OX + (q.x - BX0) * S, OY + (q.y - BY0) * S];
    const tNow = now => (now - T0) / 1000;
    const ease = u => 1 - Math.pow(1 - u, 3);

    function bez(p0, p1) {
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], d = Math.hypot(dx, dy);
      const mx = (p0[0] + p1[0]) / 2 - dy * 0.22, my = (p0[1] + p1[1]) / 2 + dx * 0.22 - d * 0.12;
      return u => { const v = 1 - u; return [v * v * p0[0] + 2 * v * u * mx + u * u * p1[0], v * v * p0[1] + 2 * v * u * my + u * u * p1[1]]; };
    }

    function layout() {
      const r = host.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      if (W >= 720) { S = Math.min((W * 0.94) / BW, (H * (HS.on ? 0.6 : 0.46)) / BH); OX = (W - BW * S) / 2; OY = H - BH * S - H * 0.03; }
      else { S = Math.min((W * 0.96) / BW, (H * 0.42) / BH); OX = (W - BW * S) / 2; OY = HS.on ? 96 : H * 0.5; }
      [ox0, oy0] = toC(origin);
      host.style.setProperty('--hs-mb', Math.round(OY + BH * S) + 'px');
      const mask = landMask(LAND, [S, 0, 0, S, OX - BX0 * S, OY - BY0 * S], Math.ceil(W), Math.ceil(H));
      dots = [];
      const g = W >= 720 ? 4 : 3;
      for (let y = 0; y < H; y += g) for (let x = 0; x < W; x += g) {
        const jx = x + (Math.random() - 0.5) * 1.2, jy = y + (Math.random() - 0.5) * 1.2;
        if (landHas(mask, jx, jy, 1)) dots.push({ x: jx, y: jy, d: Math.hypot(jx - ox0, jy - oy0), a: 0.35 + Math.random() * 0.65 });
      }
      dots.sort((p, q) => p.d - q.d); maxD = dots.length ? Math.max(1, dots[dots.length - 1].d) : 1;
      ACC.width = cv.width; ACC.height = cv.height; ax.setTransform(dpr, 0, 0, dpr, 0, 0); ax.fillStyle = '#9fd8c6'; di = 0;
      for (const q of dots) { ax.globalAlpha = 0.1 * q.a; ax.fillRect(q.x, q.y, 1.5, 1.5); }
      PLC = PL.map(q => { const xy = toC(q); return { k: q.p, c: q.c, xy, d: Math.hypot(xy[0] - ox0, xy[1] - oy0) }; });
      const topN = new Set([...dests].sort((u, v) => v.f.length - u.f.length).slice(0, 8));
      arcs = dests.map((q, i) => { const to = toC(q); return { k: q.p, c: q.c, to, big: topN.has(q), at: DAWN * 0.5 + i * 0.2, f: bez([ox0, oy0], to) }; });
      END = Math.max(DAWN, ...arcs.map(a => a.at + 2.4)) + 0.8;
    }

    function halo(txt, x, y) {
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(6,16,13,.9)'; ctx.lineJoin = 'round';
      ctx.strokeText(txt, x, y); ctx.fillText(txt, x, y);
    }

    function strokeCurve(f, u0, u1, color, alpha, width) {
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const u = u0 + (u1 - u0) * (i / 48), [x, y] = f(u);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
    }

    function draw(now) {
      const t = RM ? END : tNow(now);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const front = maxD * ease(Math.min(1, t / DAWN));
      /* فوق الضوء الخافت الثابت يُضاف الفرق وحده، فالنتيجة هي نفسها */
      const over = (a, q) => (a - 0.1 * q.a) / (1 - 0.1 * q.a);
      for (; di < dots.length && front - dots[di].d >= 40; di++) { const q = dots[di]; ax.globalAlpha = over(0.3 * q.a, q); ax.fillRect(q.x, q.y, 1.5, 1.5); }
      ctx.globalAlpha = 1; ctx.drawImage(ACC, 0, 0, W, H);
      ctx.fillStyle = '#9fd8c6';
      for (let n = di; n < dots.length && dots[n].d < front + 40; n++) {
        const q = dots[n], lit = Math.max(0, Math.min(1, (front - q.d) / 36));
        const wave = t < DAWN + 1 ? Math.exp(-Math.pow((q.d - front) / 10, 2)) : 0;
        ctx.globalAlpha = over(Math.min(1, (0.1 + 0.2 * lit + 0.7 * wave) * q.a), q);
        ctx.fillRect(q.x, q.y, 1.5, 1.5);
      }
      ctx.fillStyle = '#e4bb62';
      for (const q of PLC) {
        const l = Math.max(0, Math.min(1, (front - q.d) / 30));
        if (!l) continue;
        ctx.globalAlpha = 0.3 + 0.55 * l;
        ctx.beginPath(); ctx.arc(q.xy[0], q.xy[1], 1.9, 0, 6.2832); ctx.fill();
      }
      // اسم المدينة المنورة محجوز أولًا، وكل اسم بعده يأخذ موضعًا لا يمسّ ما قبله
      ctx.font = '700 14px ThmDisplay, Reem Kufi, Amiri, sans-serif';
      const mw = ctx.measureText('المدينة المنورة').width + 8;
      const labs = [W >= 720 ? [ox0 - 12 - mw, oy0 - 10, mw + 24, 20] : [ox0 - mw / 2, oy0 - 10, mw, 42]];
      ctx.font = '600 12.5px ThmDisplay, Reem Kufi, Amiri, sans-serif';
      for (const a of arcs) {
        const u = Math.max(0, Math.min(1, (t - a.at) / 2.4));
        if (u <= 0) continue;
        strokeCurve(a.f, 0, 1, '#5fd3b8', 0.16, 1);
        strokeCurve(a.f, Math.max(0, u - 0.42), u, '#8fe9d2', 0.95, 1.6);
        const [hx, hy] = a.f(u);
        const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, 14);
        hg.addColorStop(0, 'rgba(143,233,210,.95)'); hg.addColorStop(1, 'rgba(143,233,210,0)');
        ctx.globalAlpha = 1; ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, 14, 0, 6.2832); ctx.fill();
        if (u >= 1) {
          const la = Math.max(0, Math.min(1, (t - a.at - 2.4) / 0.6));
          if (!a.big || HS.on) { ctx.globalAlpha = 1; ctx.fillStyle = '#e4bb62'; ctx.beginPath(); ctx.arc(a.to[0], a.to[1], 3.4, 0, 6.2832); ctx.fill(); continue; }
          ctx.globalAlpha = la; ctx.fillStyle = '#e4bb62';
          ctx.beginPath(); ctx.arc(a.to[0], a.to[1], 3.4, 0, 6.2832); ctx.fill();
          storyLabel(a.k, a.to[0], a.to[1], labs, '#eef6f2');
        }
      }
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
      const og = ctx.createRadialGradient(ox0, oy0, 0, ox0, oy0, 26 + 8 * pulse);
      og.addColorStop(0, 'rgba(228,187,98,.85)'); og.addColorStop(1, 'rgba(228,187,98,0)');
      ctx.globalAlpha = Math.min(1, t / 0.8); ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(ox0, oy0, 26 + 8 * pulse, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#fff6df'; ctx.beginPath(); ctx.arc(ox0, oy0, 3.4, 0, 6.2832); ctx.fill();
      ctx.font = '700 14px ThmDisplay, Reem Kufi, Amiri, sans-serif'; ctx.fillStyle = '#e4bb62';
      if (HS.on) { drawStory(now); ctx.globalAlpha = 1; return; }
      if (W >= 720) { ctx.textAlign = 'right'; halo('المدينة المنورة', ox0 - 12, oy0 + 5); }
      else { ctx.textAlign = 'center'; halo('المدينة المنورة', ox0, oy0 + 26); }
      ctx.globalAlpha = 1;
    }

    /* القصة: تخفت الخريطة، وتضيء المحطة وحدها: من أين جاؤوا، وإلى أين خرجوا */
    const geoC = g => toC({ x: (g[0] + 20) * 8.5, y: (48 - g[1]) * 10 });
    function storyLabel(txt, x, y, placed, col) {
      const w = ctx.measureText(txt).width + 6, h = 16;
      const cand = x < ox0 ? [[x - 8, y + 4, 'right'], [x, y - 10, 'center'], [x, y + 18, 'center'], [x + 8, y + 4, 'left']] : [[x + 8, y + 4, 'left'], [x, y - 10, 'center'], [x, y + 18, 'center'], [x - 8, y + 4, 'right']];
      for (const [lx, ly, al] of cand) {
        const x0 = al === 'right' ? lx - w : al === 'center' ? lx - w / 2 : lx, y0 = ly - 12;
        if (x0 < 4 || x0 + w > W - 4) continue;
        if (placed.some(r => x0 < r[0] + r[2] && x0 + w > r[0] && y0 < r[1] + r[3] && y0 + h > r[1])) continue;
        placed.push([x0, y0, w, h]); ctx.textAlign = al; ctx.fillStyle = col; halo(txt, lx, ly); return;
      }
    }
    function glowAt(x, y, col, r, a) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a * 0.55; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    }
    function drawStory(now) {
      const s = STORY7[HS.i]; if (!s) return;
      const el = RM ? 99 : (now - HS.t0) / 1000, u = Math.min(1, el / 1.5), e = ease(u);
      const placed = [];
      if (s.go !== 'today') { ctx.globalAlpha = 0.72; ctx.fillStyle = '#06100d'; ctx.fillRect(0, 0, W, H); }
      ctx.font = '700 13px ThmDisplay, Reem Kufi, Amiri, sans-serif';
      const M = [ox0, oy0], P = (s.pts || []).map(g => ({ xy: geoC(g), k: g[2] }));
      if (s.go === 'today') {
        ctx.fillStyle = '#e4bb62';
        PLC.forEach((q, j) => { const g = 0.5 + 0.5 * Math.sin(el * 2 + j * 0.7); ctx.globalAlpha = 0.25 + 0.35 * g * e; ctx.beginPath(); ctx.arc(q.xy[0], q.xy[1], 2.4 + 2.2 * g * e, 0, 6.2832); ctx.fill(); });
      }
      if (s.go === 'scatter') {
        for (let j = 0; j < 14; j++) {
          const a = j * 0.4488 + 0.2, L = (34 + (j * 37) % 40) * Math.max(0.6, S * 1.4), r0 = 10;
          const x0 = ox0 + Math.cos(a) * r0, y0 = oy0 + Math.sin(a) * r0, x1 = ox0 + Math.cos(a) * (r0 + L * e), y1 = oy0 + Math.sin(a) * (r0 + L * e);
          const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(240,160,120,.9)'); g.addColorStop(1, 'rgba(240,160,120,0)');
          ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }
      }
      P.forEach((p, j) => {
        const f = s.go === 'in' || s.go === 'link' ? bez(p.xy, M) : bez(M, p.xy);
        if (s.go === 'link') { ctx.setLineDash([4, 5]); strokeCurve(f, 0, e, s.col, 0.85, 1.6); ctx.setLineDash([]); }
        else {
          strokeCurve(f, 0, e, s.col, 0.95, 2);
          if (u >= 1 && !RM) { const v = ((el - 1.5) / 2.4 + j * 0.17) % 1; const [hx, hy] = f(v); glowAt(hx, hy, '#fff6df', 1.8, 0.9); }
        }
        if (e > 0.6) glowAt(p.xy[0], p.xy[1], s.col, 3.4, Math.min(1, (e - 0.6) / 0.4));
      });
      if (s.ring) { const g = (el % 2.2) / 2.2; ctx.globalAlpha = (1 - g) * 0.8; ctx.strokeStyle = s.col; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(ox0, oy0, 8 + 34 * g, 0, 6.2832); ctx.stroke(); }
      glowAt(ox0, oy0, s.go === 'scatter' ? '#f0a078' : '#fff6df', 4, 1);
      /* لا يُكتب اسم محطة فوق نقطة محطة أخرى */
      P.forEach(p => placed.push([p.xy[0] - 4, p.xy[1] - 4, 8, 8]));
      ctx.globalAlpha = 1; ctx.font = '700 14px ThmDisplay, Reem Kufi, Amiri, sans-serif';
      storyLabel(s.med || 'المدينة', ox0, oy0, placed, '#e4bb62');
      ctx.font = '700 13px ThmDisplay, Reem Kufi, Amiri, sans-serif';
      if (e > 0.6) { ctx.globalAlpha = Math.min(1, (e - 0.6) / 0.4); P.forEach(p => storyLabel(p.k, p.xy[0], p.xy[1], placed, '#eef6f2')); }
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      raf = 0;
      // لا رسم خلف نافذة الخريطة المفتوحة: تبقى قدرة الجهاز لحركة الخريطة
      if (!vis || !document.getElementById('sheet').hidden) return;
      draw(now);
      if (!RM && (tNow(now) < END || HS.on)) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && vis && !RM) raf = requestAnimationFrame(frame); }
    addEventListener('atlas:mapclose', kick);
    function refresh() { layout(); draw(performance.now()); kick(); }

    host.addEventListener('pointermove', e => {
      if (HS.on) { tip.hidden = true; return; }
      const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = tNow(performance.now());
      let best = null, bd = 16;
      for (const a of arcs) {
        if (now < a.at + 2.4) continue;
        const d = Math.hypot(a.to[0] - x, a.to[1] - y);
        if (d < bd) { bd = d; best = { t: a.k, sub: 'مقصد هجرة', at: a.to }; }
      }
      for (const q of PLC) {
        const d = Math.hypot(q.xy[0] - x, q.xy[1] - y);
        if (d < bd) { bd = d; best = { t: q.k, sub: q.c || '', at: q.xy }; }
      }
      if (!best) { tip.hidden = true; return; }
      tip.hidden = false;
      tip.textContent = best.sub ? best.t + ' · ' + best.sub : best.t;
      tip.style.left = best.at[0] + 'px'; tip.style.top = best.at[1] + 'px';
    });
    host.addEventListener('pointerleave', () => { tip.hidden = true; });
    /* واجهة للقصة: تبدأ من صورة الخريطة كاملة، ويُعاد الرسم عند كل محطة */
    HL.refresh = () => { if (HS.on && tNow(performance.now()) < END) T0 = performance.now() - END * 1000; refresh(); };
    HL.kick = () => { draw(performance.now()); kick(); };
    HL.vis = () => vis;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) kick(); }).observe(host);
    if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(host);
    else window.addEventListener('resize', refresh);
    refresh();
  }

  /* شجرة الأنساب: الجذر في المدينة، والقبيلتان فرعان، وكل بطن غصن، وكل أسرة ورقة، والضوء يسري من الجذر */
  function rootLitInit() {
    const cv = $('#rlCv'); if (!cv || !cv.getContext) return;
    const host = cv.parentElement, tip = $('#rlTip'), ctx = cv.getContext('2d');
    const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const BB = D.bellies.bellies;
    const cnt = name => D.fams.filter(f => f.b === name).length;
    const maxN = Math.max(1, ...BB.map(b => cnt(b.name)));
    const T0 = performance.now();
    let W = 1, H = 1, dpr = 1, root = [0, 0], br = [], vis = true, raf = 0;
    const tNow = now => (now - T0) / 1000;
    const ease = u => 1 - Math.pow(1 - u, 3);
    const TRIBES = [{ t: 'الأوس', c: -128, s: 70, col: '#e4bb62' }, { t: 'الخزرج', c: -52, s: 70, col: '#5fd3b8' }];

    function layout() {
      const r = host.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      root = [W / 2, H * 0.92];
      const reach = W >= 720 ? Math.min(H * 0.62, W * 0.42) : Math.min(H * 0.8, W * 0.85);
      br = [];
      TRIBES.forEach((T, ti) => {
        const list = BB.filter(b => b.tribe === T.t).map(b => ({ name: b.name, n: cnt(b.name) })).sort((u, v) => v.n - u.n);
        const L = list.length;
        list.forEach((b, i) => {
          const ang = (T.c + (L > 1 ? (i - (L - 1) / 2) * (T.s / (L - 1)) : 0)) * Math.PI / 180;
          const len = reach * (0.5 + 0.5 * (b.n / maxN));
          const e = [root[0] + len * Math.cos(ang), root[1] + len * Math.sin(ang)];
          const bend = (ti === 0 ? -1 : 1) * 0.22;
          const cA = ang + bend, cp = [root[0] + len * 0.55 * Math.cos(cA), root[1] + len * 0.55 * Math.sin(cA)];
          const f = u => { const v = 1 - u; return [v * v * root[0] + 2 * v * u * cp[0] + u * u * e[0], v * v * root[1] + 2 * v * u * cp[1] + u * u * e[1]]; };
          const leaves = [];
          for (let k = 0; k < b.n; k++) {
            const ring = Math.floor(k / 7), j = k % 7, la = ang + (j - 3) * 0.3, rr = 10 + ring * 8;
            leaves.push([e[0] + rr * Math.cos(la), e[1] + rr * Math.sin(la)]);
          }
          br.push({ name: b.name, n: b.n, tribe: T.t, col: T.col, f, e, leaves, delay: 0.25 + i * 0.12 + ti * 0.5, period: 3.2 + (i % 3) * 0.5, lx: e[0] + (Math.cos(ang) >= 0 ? 12 : -12), ly: e[1] + 4, right: Math.cos(ang) >= 0 });
        });
      });
      labels();
    }
    const RL_FONT = '600 12.5px ThmDisplay, Reem Kufi, Amiri, sans-serif';
    function labels() {
      ctx.font = RL_FONT;
      const L = br.filter(b => b.n >= 2).sort((a, b) => b.n - a.n).map(b => {
        // حدود الورق حول الطرف، فيقف الاسم خارجها يمينًا أو يسارًا أو فوقها
        const xs = b.leaves.map(q => q[0]).concat(b.e[0]), ys = b.leaves.map(q => q[1]).concat(b.e[1]);
        const h = ctx.measureText(b.name).width / 2 + 10, r = Math.max(...xs) + h, l = Math.min(...xs) - h, y = b.e[1] + 4;
        const side = b.right ? [r, l] : [l, r], opts = [];
        [0, -16, 16, -32, 32].forEach(dy => side.forEach(x => opts.push([x, y + dy])));
        opts.push([b.e[0], Math.min(...ys) - 12]);
        return { b, t: b.name, opts: opts.filter(o => o[0] - h > 0 && o[0] + h < W) };
      });
      placeLabels8(ctx, L, W, H);
      L.forEach(it => { it.b.lab = it.at; });
    }
    onFonts8(() => labels());

    function curve(f, u0, u1) {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = u0 + (u1 - u0) * (i / 40), [x, y] = f(u);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    }

    function draw(now) {
      const t = RM ? 12 : tNow(now);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // الجذر
      const rg = ctx.createRadialGradient(root[0], root[1], 0, root[0], root[1], 46);
      rg.addColorStop(0, 'rgba(228,187,98,.7)'); rg.addColorStop(1, 'rgba(228,187,98,0)');
      ctx.globalAlpha = Math.min(1, t / 0.8); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(root[0], root[1], 46, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#fff6df'; ctx.beginPath(); ctx.arc(root[0], root[1], 4, 0, 6.2832); ctx.fill();
      ctx.font = '700 14px ThmDisplay, Reem Kufi, Amiri, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('الأنصار', root[0], root[1] + 24);
      ctx.font = RL_FONT;
      for (const b of br) {
        const g = ease(Math.max(0, Math.min(1, (t - b.delay) / 1.6)));
        if (g <= 0) continue;
        ctx.lineCap = 'round';
        curve(b.f, 0, g); ctx.globalAlpha = 0.5; ctx.strokeStyle = b.col; ctx.lineWidth = 1.4; ctx.stroke();
        if (g < 1) continue;
        // نبض يسري من الجذر إلى البطن
        const p = ((t - b.delay - 1.6) % b.period) / b.period;
        if (p > 0 && p < 1) {
          const tail = Math.max(0, p - 0.25);
          curve(b.f, tail, p); ctx.globalAlpha = 0.95; ctx.strokeStyle = b.col; ctx.lineWidth = 2.2; ctx.stroke();
          const [hx, hy] = b.f(p), hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, 12);
          hg.addColorStop(0, b.col); hg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = 1; ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, 12, 0, 6.2832); ctx.fill();
        }
        // البطن والأسر
        const la = Math.max(0, Math.min(1, (t - b.delay - 1.6) / 0.8));
        ctx.globalAlpha = la; ctx.fillStyle = b.col;
        ctx.beginPath(); ctx.arc(b.e[0], b.e[1], 4.5, 0, 6.2832); ctx.fill();
        ctx.fillStyle = '#e4bb62';
        for (const [x, y] of b.leaves) { ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 6.2832); ctx.fill(); }
      }
      // الأسماء بعد كل الأغصان والأوراق، فلا تغطيها أوراق غصن مجاور
      ctx.textAlign = 'center';
      for (const b of br) {
        const la = Math.max(0, Math.min(1, (t - b.delay - 1.6) / 0.8));
        if (!b.lab || la <= 0) continue;
        ctx.globalAlpha = la; ctx.fillStyle = '#eef6f2'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(6,16,13,.9)'; ctx.lineJoin = 'round';
        ctx.strokeText(b.name, b.lab[0], b.lab[1]); ctx.fillText(b.name, b.lab[0], b.lab[1]);
      }
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      raf = 0;
      // لا رسم خلف نافذة الخريطة المفتوحة: تبقى قدرة الجهاز لحركة الخريطة
      if (!vis || !document.getElementById('sheet').hidden) return;
      draw(now);
      if (!RM) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && vis && !RM) raf = requestAnimationFrame(frame); }
    addEventListener('atlas:mapclose', kick);
    function refresh() { layout(); draw(performance.now()); kick(); }

    host.addEventListener('pointermove', e => {
      const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = 20;
      for (const b of br) {
        const d = Math.hypot(b.e[0] - x, b.e[1] - y);
        if (d < bd) { bd = d; best = b; }
      }
      if (!best) { tip.hidden = true; host.style.cursor = ''; return; }
      tip.hidden = false; host.style.cursor = 'pointer';
      tip.textContent = best.name + ' · ' + best.n + ' أسرة';
      tip.style.left = best.e[0] + 'px'; tip.style.top = best.e[1] + 'px';
    });
    host.addEventListener('pointerleave', () => { tip.hidden = true; });
    host.addEventListener('click', e => {
      const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      for (const b of br) {
        if (Math.hypot(b.e[0] - x, b.e[1] - y) < 20) { openEntry('texts'); $('#wbel').value = b.name; bellyShow(); return; }
      }
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) kick(); }).observe(host);
    if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(host);
    else window.addEventListener('resize', refresh);
    refresh();
  }
  /* خريطة البداية أول ما يُبنى */
  if (HASH0.length > 1) heroLightInit(); else LZ.unshift(heroLightInit);
  lz(rootLitInit);
  $('#entAbout').addEventListener('toggle', () => {});

  /* مكدّس الأوراق: كل فتح داخل النافذة يدفع الورقة الحالية، والرجوع أو المسار يعيدانها */
  const LAYERS = { stack: [], cur: null };
  /* موضع آخر نقرة: منه تتسع النافذة */
  let WIN_ORIGIN = null;
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('button, .ec, .fc, summary, [data-pp], [data-fam]');
    if (!t) return;
    const r = t.getBoundingClientRect();
    if (r.width) WIN_ORIGIN = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, true);
  function winPlay(sel) {
    const root = document.querySelector(sel); if (!root || !WIN_ORIGIN) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const p = root.querySelector('.panel'); if (!p) return;
    const pr = p.getBoundingClientRect();
    p.style.setProperty('--ox', (WIN_ORIGIN.x - (pr.left + pr.width / 2)) + 'px');
    p.style.setProperty('--oy', (WIN_ORIGIN.y - (pr.top + pr.height / 2)) + 'px');
    root.classList.remove('win'); void root.offsetWidth; root.classList.add('win');
    p.addEventListener('animationend', () => root.classList.remove('win'), { once: true });
  }
  const isDlgOpen = () => !$('#pdlg').hidden;
  const snapLayer = () => ({ title: $('#pdTitle').textContent, html: $('#pdBody').innerHTML, scroll: $('#pdBody').scrollTop, rebind: LAYERS.cur ? LAYERS.cur.rebind : null });
  function beginLayer(title, opts = {}) {
    if (isDlgOpen() && !opts.replace) LAYERS.stack.push(snapLayer());
    LAYERS.cur = { rebind: opts.rebind || null };
    $('#pdTitle').textContent = title;
  }
  function showLayer(scroll = 0) {
    saveHash();
    const body = $('#pdBody');
    body.scrollTop = scroll;
    body.classList.remove('lyin'); void body.offsetWidth; body.classList.add('lyin');
    if (LAYERS.cur && LAYERS.cur.rebind) LAYERS.cur.rebind();
    const wasHidden = $('#pdlg').hidden;
    $('#pdlg').hidden = false;
    if (wasHidden) winPlay('#pdlg');
    $('#pdlg').dataset.depth = String(Math.min(LAYERS.stack.length, 2));
    renderTrail();
    $('#pdlg .close').focus();
  }
  function restoreLayer(l) {
    $('#pdTitle').textContent = l.title;
    $('#pdBody').innerHTML = l.html;
    LAYERS.cur = { rebind: l.rebind };
    showLayer(l.scroll || 0);
  }
  function renderTrail() {
    const tr = $('#pdTrail');
    const st = LAYERS.stack;
    const short = t => (t.length > 34 ? t.slice(0, 33) + '…' : t);
    tr.hidden = st.length === 0;
    $('#pdBack').hidden = st.length === 0;
    tr.innerHTML = '';
    if (st.length) tr.innerHTML = st.map((l, i) => `<button type="button" data-lv="${i}">${esc(short(l.title))}</button><span class="sep">›</span>`).join('') + `<b>${esc(short($('#pdTitle').textContent))}</b>`;
  }
  function popLayer() {
    const l = LAYERS.stack.pop();
    if (l) restoreLayer(l); else closeDialog();
  }
  function goLayer(i) {
    const t = LAYERS.stack[i];
    if (!t) return;
    LAYERS.stack = LAYERS.stack.slice(0, i);
    restoreLayer(t);
  }
  function closeDialog() {
    LAYERS.stack = []; LAYERS.cur = null;
    saveHash();
    $('#pdlg').hidden = true;
    $('#pdlg').dataset.depth = '0';
  }
  function openDialog(title, html, opts = {}) {
    beginLayer(title, opts);
    $('#pdBody').innerHTML = html;
    showLayer();
  }
  $('#pdBack').addEventListener('click', popLayer);
  $('#pdTrail').addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (b) goLayer(+b.dataset.lv); });
  function showSource6(name) {
    const L = ALLR.filter(r => (r.srcs || []).some(x => x.b === name));
    openDialog(name, `<div class="pd-sec"><small>يستشهد به في ${CNT(L.length, 'سجل', true)}</small></div><div class="pd-sec"><div class="li">${L.slice(0, 200).map(r => `<button type="button" data-rid="${esc(r.id)}">${esc(r.n)}</button>`).join('')}</div></div>`);
  }
  function revealNode6(pid) {
    const find = (n, path) => { if (n.kind === 'person' && n.pid === pid) return [n, path]; for (const k of n.kids) { const f = find(k, [...path, n]); if (f) return f; } return null; };
    if (!TG.tree) TG.tree = buildFullTree();
    const hit = find(TG.tree, []); if (!hit) return;
    hit[1].forEach(a => TG.open.add(a.id));
    TG.open.add(hit[0].id);
    TG.sel = hit[0].id;
    drawGraph4(); layout4();
    const n = findNode4(TG.tree, hit[0].id);
    if (n && n._x != null) { TG.vb.x = n._x - TG.vb.w * .7; TG.vb.y = n._y - TG.vb.h / 2; gSet4(); }
  }
  $('#pdBody').addEventListener('click', e => {
    const tm = e.target.closest('#tmap'); if (tm) { closePerson(); openFam(tm.dataset.tmap); openMap(); setMapMode('city'); return; }
    const tp = e.target.closest('[data-tp]'); if (tp) { const id = tp.dataset.tp; closePerson(); showTreeMode('graph'); revealNode6(id); VW.show($('#treeview')).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); return; }
    const gk = e.target.closest('[data-gk2]'); if (gk) { closePerson(); setGF(gk.dataset.gk2); VW.show($('#tree')).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); return; }
    const sr = e.target.closest('[data-src]'); if (sr) { showSource6(sr.dataset.src); return; }
  });
  $('#encbody').addEventListener('click', e => {
    const sr = e.target.closest('[data-src]'); if (sr) { showSource6(sr.dataset.src); }
  });
  $('#theme').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    document.documentElement.setAttribute('data-theme', cur === 'dark' ? 'light' : 'dark');
  });
  /* البند الثاني للخريطة: عجلة وسحب، وتلميح عند المرور، وأسماء العناقيد، وإخفاء فروع الطبقة */
  const LS8 = { br: new Set(), drag: null, moved: false, lastVB: null, baseVB: null };
  function clusterName8(list, at = 1) {
    const p = list[0][0], raw = nz(p.pp) || (p.l === 'L2' ? 'يثرب' : nz(p.p) || p.n);
    let t = raw.split(/\s*[(·،؛:]/)[0].trim() || raw;
    if (t.length > 22) t = t.slice(0, 21) + '…';
    return at > 3 && t.length < 15 ? t + ' وما حولها' : t;
  }
  let PSORT8 = 'root', PLACE8 = null;
  function topCities8() {
    const m = {};
    D.pts.forEach(p => {
      if (!p.pp || !(p.l === 'L6' || p.l === 'L4' || p.l === 'L5') || !LS.lay.has(p.l) || p.pp.includes('على مستوى الدولة')) return;
      (m[p.pp] = m[p.pp] || []).push(p);
    });
    return Object.entries(m).filter(([, l]) => l.length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 12);
  }
  function placeRecs8(name) {
    return D.pts.filter(p => p.pp === name && (p.l === 'L6' || p.l === 'L4' || p.l === 'L5'));
  }
  function drawTopCities8() {
    const top = topCities8();
    $('#topcities').innerHTML = top.length
      ? '<div class="note" style="width:100%">مدن متعددة الفروع (تاريخيًا)</div>' + top.map(([name, l]) => {
        const clans = new Set(l.map(p => p.root && p.root.clan).filter(Boolean));
        return `<button type="button" class="chipb" data-tc="${esc(name)}">${esc(name)} <small>${l.length}${clans.size ? ' · ' + esc([...clans].join('/')) : ''}</small></button>`;
      }).join('')
      : '';
  }
  function openPlace8(name) {
    PLACE8 = name;
    const L = placeRecs8(name);
    const keyOf = p => PSORT8 === 'layer' ? ((D.layers.find(l => l.key === p.l) || {}).short || p.l)
      : PSORT8 === 'root' ? ((p.root && p.root.clan) || 'غير مذكور') : 'كل السجلات';
    const groups = {};
    L.slice().sort((a, b) => String(a.n).localeCompare(String(b.n), 'ar')).forEach(p => { const k = keyOf(p); (groups[k] = groups[k] || []).push(p); });
    const seg = [['root', 'حسب الجذر'], ['layer', 'حسب الطبقة'], ['name', 'بالاسم']]
      .map(([k, l]) => `<button type="button" data-ps="${k}" class="${PSORT8 === k ? 'on' : ''}">${l}</button>`).join('');
    $('#ptcard').innerHTML = `<div class="pc"><div class="pch"><b>${esc(name)}</b> <small>${CNT(L.length, 'سجل')}</small></div>`
      + `<div class="pc-sec"><div class="mseg" id="psort">${seg}</div></div>`
      + Object.keys(groups).map(g => `<div class="pc-sec"><h4>${esc(g)} <small>${groups[g].length}</small></h4><div class="li">${groups[g].map(p => `<button type="button" data-rid="${esc(p.id)}">${esc(p.n)}</button>`).join('')}</div></div>`).join('')
      + '</div>';
    $('#ptcard').scrollTop = 0;
  }
  $('#topcities').addEventListener('click', e => {
    const b = e.target.closest('[data-tc]'); if (!b) return;
    const L = placeRecs8(b.dataset.tc);
    const cx = L.reduce((s, p) => s + p.x, 0) / L.length, cy = L.reduce((s, p) => s + p.y2, 0) / L.length;
    LS5.clus = false; $$('#clmode button').forEach(x => x.classList.toggle('on', x.dataset.k === 'off'));
    zoomTo6(cx, cy, 3); openPlace8(b.dataset.tc);
    $('#ptcard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  $('#ptcard').addEventListener('click', e => {
    const s = e.target.closest('[data-ps]'); if (!s || !PLACE8) return;
    PSORT8 = s.dataset.ps; openPlace8(PLACE8);
  });
  function drawBranchChips8() {
    const byL = {};
    D.pts.forEach(p => { if (!p.b) return; (byL[p.l] = byL[p.l] || {})[p.b] = ((byL[p.l] || {})[p.b] || 0) + 1; });
    $('#branchchips').innerHTML = D.layers.filter(l => byL[l.key]).map(l => {
      const bs = Object.entries(byL[l.key]).sort((a, b) => b[1] - a[1]);
      return `<details><summary><i style="background:${esc(l.color)}"></i>${esc(l.short)} <small>${CNT(bs.length, 'فرع')}</small></summary><div class="li">${bs.map(([b, n]) => {
        const key = l.key + '|' + b;
        return `<button type="button" class="chipb" data-lb="${esc(key)}" aria-pressed="${!LS8.br.has(key)}">${esc(b)} <small>${n}</small></button>`;
      }).join('')}</div></details>`;
    }).join('');
  }
  $('#branchchips').addEventListener('click', e => {
    const b = e.target.closest('[data-lb]'); if (!b) return;
    const k = b.dataset.lb;
    LS8.br.has(k) ? LS8.br.delete(k) : LS8.br.add(k);
    b.setAttribute('aria-pressed', String(!LS8.br.has(k)));
    drawMaps();
  });
  const mapSvg = $('#bigSvg'), mapTip = $('#mtip');
  function hideTip8() { mapTip.hidden = true; }
  const pinTxt8 = k => { const p = placeBy[k]; return p ? `${p.p}${p.c && p.c !== p.p ? '، ' + p.c : ''} · ${CNT(p.f.length, 'أسرة')}` : ''; };
  /* عند اختيار مدينة يظهر اسمها فوق نقطتها بعد أن تستقر الخريطة، فإن تجاورت المدن نُبّه إلى أن الضغط ثانية ينتقل بينها */
  function pinTip8(k, keys, x, y) {
    const t = pinTxt8(k); if (!t) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if ($('#sheet').hidden || st.place !== k) return;
      const pin = mapSvg.querySelector(`[data-k="${CSS.escape(k)}"]`), r = pin && pin.getBoundingClientRect();
      if (r && r.width) { x = r.left + r.width / 2; y = r.top + r.height / 2; }
      mapTip.innerHTML = `<b>${esc(t)}</b>${keys.length > 1 ? `<small>بجوارها ${CNT(keys.length - 1, 'موضع')}، اضغط ثانية لتنتقل إليها</small>` : ''}`;
      mapTip.hidden = false;
      const pr = $('.sheet .panel').getBoundingClientRect(), mr = mapSvg.parentElement.getBoundingClientRect(), w = mapTip.offsetWidth, h = mapTip.offsetHeight;
      mapTip.style.left = Math.max(8, Math.min(x - pr.left - w / 2, pr.width - w - 8)) + 'px';
      mapTip.style.top = (y - h - 14 > mr.top ? y - pr.top - h - 14 : y - pr.top + 18) + $('.sheet .panel').scrollTop + 'px';
    }));
  }
  function hover8(e) {
    if (e.pointerType === 'touch') return;
    const t = e.target.closest(LS.mode === 'layers' ? '[data-pi],[data-cl]' : '[data-k]');
    if (!t) { hideTip8(); return; }
    let txt;
    if (t.dataset.k) txt = pinTxt8(t.dataset.k);
    else if (t.dataset.pi != null && t.dataset.pi !== '') {
      const p = D.pts[+t.dataset.pi];
      txt = `${p.n} · ${LNAME[p.l] || ''}${nz(p.pp) ? ' · ' + p.pp : ''}`;
    } else {
      const n = (CLUSTERS[+t.dataset.cl] || []).length;
      txt = `${n} نقطة في هذا الموضع · انقر لعرضها`;
    }
    mapTip.textContent = txt;
    const pr = $('.sheet .panel').getBoundingClientRect();
    mapTip.style.left = Math.min(e.clientX - pr.left + 12, pr.width - 280) + 'px';
    mapTip.style.top = (e.clientY - pr.top + 14) + 'px';
    mapTip.hidden = false;
  }
  /* محرك الحركة: السحب والقرص والعجلة والنقر المزدوج تغيّر نافذة العرض مباشرة في كل إطار،
     ولا يُعاد رسم النقاط والأسماء إلا حين تهدأ اليد، فتبقى الحركة سلسة على الجوال */
  const CAM = { pend: null, raf: 0, anim: 0, timer: 0, idle: 0, lastFull: 0, fullW: 0, R: null };
  // مربع الخريطة من الحاوية لا من الرسم نفسه، لأن الرسم يتحرك بتحويل أثناء الإيماءة
  const mapRect = () => mapSvg.parentElement.getBoundingClientRect();
  function normVB(vb) {
    const W = mapSvg.clientWidth, H = mapSvg.clientHeight; if (!vb || !W || !H) return vb;
    const sc = Math.max(vb[2] / W, vb[3] / H), w = W * sc, h = H * sc;
    if (Math.abs(w - vb[2]) < 1e-6 && Math.abs(h - vb[3]) < 1e-6) return vb;
    return [vb[0] + vb[2] / 2 - w / 2, vb[1] + vb[3] / 2 - h / 2, w, h];
  }
  const G = { pts: new Map(), mode: null, base: null, p0: null, d0: 1, m0: null, moved: false, v: [0, 0], lp: null, lt: 0, tap: null, ptype: 'mouse' };
  const camVB = () => normVB(LS.mode === 'layers' ? LS8.lastVB : MV.lastVB);
  function camClamp(vb) {
    const base = LS.mode === 'layers' ? LS8.baseVB : null;
    const maxW = Math.max(1500, base ? base[2] * 1.6 : 0), minW = 18;
    const asp = vb[3] / vb[2], w = Math.min(maxW, Math.max(minW, vb[2])), h = w * asp;
    const cx = Math.min(1460, Math.max(-120, vb[0] + vb[2] / 2)), cy = Math.min(760, Math.max(-160, vb[1] + vb[3] / 2));
    return [cx - w / 2, cy - h / 2, w, h];
  }
  // يحفظ النافذة في حالة الوضع الحالي، فيرسمها drawMaps كما هي
  function camStore(vb) {
    if (LS.mode === 'layers') {
      const base = LS8.baseVB || vb;
      LS6.box = null; LS6.z = base[2] / vb[2]; LS6.fx = vb[0] + vb[2] / 2; LS6.fy = vb[1] + vb[3] / 2; LS8.lastVB = vb;
    } else { MV.on = true; MV.w = vb[2]; MV.cx = vb[0] + vb[2] / 2; MV.cy = vb[1] + vb[3] / 2; MV.lastVB = vb; }
  }
  const camAttr = vb => mapSvg.setAttribute('viewBox', vb.map(v => v.toFixed(2)).join(' '));
  /* أثناء الحركة يُنقل الرسم المرسوم كطبقة واحدة بالتحويل (تتكفل به بطاقة الرسوميات)،
     ثم تُثبَّت النافذة الجديدة حين تتوقف اليد فيعود الرسم حادًّا */
  function camShow(vb) {
    if (!CAM.R) { CAM.R = normVB((mapSvg.getAttribute('viewBox') || '').split(' ').map(Number)); mapSvg.classList.add('moving'); }
    const R = CAM.R, W = mapSvg.clientWidth, H = mapSvg.clientHeight;
    const k = R[2] / vb[2], tx = (R[0] - vb[0]) * W / vb[2], ty = (R[1] - vb[1]) * H / vb[3];
    mapSvg.style.transform = `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${k.toFixed(5)})`;
  }
  function camRelease() { mapSvg.style.transform = ''; mapSvg.classList.remove('moving'); CAM.R = null; }
  function camCommit() { clearTimeout(CAM.idle); if (!CAM.R) return; const v = camVB(); camRelease(); if (v) camAttr(v); }
  function camFull() {
    clearTimeout(CAM.timer); CAM.timer = 0; clearTimeout(CAM.idle); camRelease();
    CAM.lastFull = performance.now(); drawMaps();
    const vb = camVB(); CAM.fullW = vb ? vb[2] : 0;
  }
  function camLater(ms) { clearTimeout(CAM.timer); CAM.timer = setTimeout(camFull, ms); }
  // تطبيق النافذة في الإطار التالي؛ وإن تغيّر التكبير كثيرًا أثناء حركة طويلة يُعاد الرسم مرة واحدة
  function camLive(vb) {
    hideTip8();
    vb = camClamp(vb); camStore(vb); CAM.pend = vb;
    if (CAM.raf) return;
    CAM.raf = requestAnimationFrame(() => {
      CAM.raf = 0; const v = CAM.pend; if (!v) return;
      camShow(v);
      const now = performance.now();
      if (CAM.fullW && Math.abs(Math.log(v[2] / CAM.fullW)) > 0.6 && now - CAM.lastFull > 450) { camFull(); return; }
      // توقفت اليد لحظة: ثبّت النافذة ليعود الرسم حادًّا
      clearTimeout(CAM.idle); CAM.idle = setTimeout(camCommit, 160);
    });
  }
  function camStop() { if (CAM.anim) { cancelAnimationFrame(CAM.anim); CAM.anim = 0; camCommit(); } }
  const ease = t => 1 - Math.pow(1 - t, 3);
  // انتقال ناعم بين نافذتين؛ العرض يُستوفى لوغاريتميًّا فيبدو التكبير متساويًا
  function camAnimate(from, to, ms, store, done) {
    camStop();
    const t0 = performance.now(), lw0 = Math.log(from[2]), lw1 = Math.log(to[2]);
    const c0 = [from[0] + from[2] / 2, from[1] + from[3] / 2], c1 = [to[0] + to[2] / 2, to[1] + to[3] / 2], asp = to[3] / to[2];
    const step = now => {
      const t = Math.min(1, (now - t0) / ms), e = ease(t);
      const w = Math.exp(lw0 + (lw1 - lw0) * e), h = w * asp, cx = c0[0] + (c1[0] - c0[0]) * e, cy = c0[1] + (c1[1] - c0[1]) * e;
      const vb = [cx - w / 2, cy - h / 2, w, h];
      if (store) camStore(vb);
      camShow(vb);
      if (t < 1) CAM.anim = requestAnimationFrame(step); else { CAM.anim = 0; done && done(); }
    };
    CAM.anim = requestAnimationFrame(step);
  }
  const svgPt = (vb, r, x, y) => [vb[0] + (x - r.left) / r.width * vb[2], vb[1] + (y - r.top) / r.height * vb[3]];
  // تكبير حول نقطة على الشاشة: النقطة التي تحت الإصبع أو المؤشر تبقى مكانها
  function zoomedAt(vb, r, x, y, f) {
    const c = camClamp([0, 0, vb[2] / f, vb[3] / f]), w = c[2], h = c[3];
    const [ax, ay] = svgPt(vb, r, x, y);
    return [ax - (x - r.left) / r.width * w, ay - (y - r.top) / r.height * h, w, h];
  }
  function camZoomAt(x, y, f, animate) {
    const vb = camVB(); if (!vb) return;
    const to = camClamp(zoomedAt(vb, mapRect(), x, y, f));
    if (!animate) { camLive(to); camLater(170); return; }
    camAnimate(vb.slice(), to, 260, true, camFull);
  }
  // العودة إلى العرض الكامل: يُرسم العرض الجديد ثم تنتقل النافذة إليه بنعومة
  function camFit() {
    camStop(); hideTip8();
    const from = camVB() ? camVB().slice() : null;
    if (LS.mode === 'layers') resetView6(); else MV.on = false;
    camFull();
    const to = camVB(); if (!from || !to) return;
    camAnimate(from, to.slice(), 300, false, camRelease);
  }
  function camInertia() {
    let [vx, vy] = G.v, last = performance.now();
    if (Math.hypot(vx, vy) < 0.25) { camFull(); return; }
    const step = now => {
      const dt = Math.min(40, now - last); last = now;
      const vb = camVB(), s = vb[2] / Math.max(1, mapSvg.clientWidth);
      const nv = camClamp([vb[0] - vx * dt * s, vb[1] - vy * dt * s, vb[2], vb[3]]);
      camStore(nv); camShow(nv);
      const k = Math.pow(0.93, dt / 16); vx *= k; vy *= k;
      if (Math.hypot(vx, vy) > 0.03) CAM.anim = requestAnimationFrame(step); else { CAM.anim = 0; camFull(); }
    };
    CAM.anim = requestAnimationFrame(step);
  }
  function gStartPinch() {
    const [a, b] = [...G.pts.values()];
    G.mode = 'pinch'; G.base = camVB().slice(); G.d0 = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
    G.m0 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; G.moved = true; LS8.moved = true;
  }
  function gStartPan(x, y) { G.mode = 'pan'; G.base = camVB().slice(); G.p0 = [x, y]; G.lp = [x, y]; G.lt = performance.now(); G.v = [0, 0]; }
  mapSvg.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!camVB()) return;
    camStop(); G.ptype = e.pointerType;
    G.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (G.pts.size === 1) { G.moved = false; LS8.moved = false; gStartPan(e.clientX, e.clientY); }
    else if (G.pts.size === 2) { gStartPinch(); hideTip8(); try { mapSvg.setPointerCapture(e.pointerId); } catch (_) {} }
  });
  mapSvg.addEventListener('pointermove', e => {
    if (!G.pts.has(e.pointerId)) { if (!G.pts.size) hover8(e); return; }
    G.pts.set(e.pointerId, [e.clientX, e.clientY]);
    const r = mapRect();
    if (G.mode === 'pinch' && G.pts.size >= 2) {
      const [a, b] = [...G.pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const f = d / G.d0, w = camClamp([0, 0, G.base[2] / f, G.base[3] / f]);
      const [ax, ay] = svgPt(G.base, r, G.m0[0], G.m0[1]);
      camLive([ax - (m[0] - r.left) / r.width * w[2], ay - (m[1] - r.top) / r.height * w[3], w[2], w[3]]);
      return;
    }
    if (G.mode !== 'pan') return;
    const dx = e.clientX - G.p0[0], dy = e.clientY - G.p0[1];
    if (!G.moved) {
      if (Math.hypot(dx, dy) <= 5) return;
      // يبدأ السحب بعد خمس نقاط، فلا تضيع النقرة على مدينة أو نقطة
      G.moved = true; LS8.moved = true; hideTip8();
      try { mapSvg.setPointerCapture(e.pointerId); } catch (_) {}
    }
    const s = G.base[2] / Math.max(1, r.width);
    camLive([G.base[0] - dx * s, G.base[1] - dy * s, G.base[2], G.base[3]]);
    const now = performance.now(), dt = Math.max(1, now - G.lt);
    const ivx = (e.clientX - G.lp[0]) / dt, ivy = (e.clientY - G.lp[1]) / dt;
    G.v = [G.v[0] * 0.6 + ivx * 0.4, G.v[1] * 0.6 + ivy * 0.4]; G.lp = [e.clientX, e.clientY]; G.lt = now;
  });
  function gEnd(e) {
    if (!G.pts.has(e.pointerId)) return;
    G.pts.delete(e.pointerId);
    if (G.mode === 'pinch') {
      // رفع إصبع واحد يكمل السحب بالإصبع الباقي دون قفزة
      if (G.pts.size === 1) { const [p] = [...G.pts.values()]; gStartPan(p[0], p[1]); G.moved = true; }
      else if (!G.pts.size) { G.mode = null; camFull(); }
      return;
    }
    if (G.pts.size) return;
    const wasPan = G.mode === 'pan' && G.moved; G.mode = null;
    if (wasPan) {
      // سرعة آخر حركة فقط: إن توقفت اليد قبل الرفع فلا انزلاق
      if (performance.now() - G.lt > 90) G.v = [0, 0];
      camInertia(); return;
    }
    // نقرتان سريعتان باللمس: تكبير حول موضع النقر
    if (e.type === 'pointerup' && e.pointerType !== 'mouse') {
      const now = performance.now();
      if (G.tap && now - G.tap.t < 320 && Math.hypot(e.clientX - G.tap.x, e.clientY - G.tap.y) < 30) { G.tap = null; camZoomAt(e.clientX, e.clientY, 2, true); }
      else G.tap = { t: now, x: e.clientX, y: e.clientY };
    }
  }
  ['pointerup', 'pointercancel'].forEach(t => mapSvg.addEventListener(t, gEnd));
  mapSvg.addEventListener('pointerleave', e => { if (!G.pts.size) hideTip8(); if (e.pointerType === 'mouse') gEnd(e); });
  mapSvg.addEventListener('dblclick', e => { if (G.ptype === 'mouse') { e.preventDefault(); camZoomAt(e.clientX, e.clientY, e.shiftKey ? 0.5 : 2, true); } });
  // بعد السحب أو القرص لا يُعدّ النقر اختيارًا لنقطة
  mapSvg.addEventListener('click', e => {
    if (LS8.moved) { LS8.moved = false; e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  // العجلة ولوحة اللمس: تكبير متدرّج حول المؤشر، وقرص لوحة اللمس يصل بمفتاح ctrl
  mapSvg.addEventListener('wheel', e => {
    if (!camVB()) return;
    e.preventDefault(); camStop(); hideTip8();
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 300 : 1;
    const dy = Math.max(-120, Math.min(120, e.deltaY * unit));
    camZoomAt(e.clientX, e.clientY, Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.0025)), false);
  }, { passive: false });
  // لوحة المفاتيح: الأسهم للتحريك، و+ و− للتكبير، و0 للعرض الكامل
  mapSvg.setAttribute('tabindex', '0');
  mapSvg.addEventListener('keydown', e => {
    const vb = camVB(); if (!vb) return;
    const r = mapRect(), s = vb[2] * 0.15;
    const mv = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    if (mv) { e.preventDefault(); camAnimate(vb.slice(), camClamp([vb[0] + mv[0], vb[1] + mv[1], vb[2], vb[3]]), 180, true, camFull); return; }
    if (e.key === '+' || e.key === '=') { e.preventDefault(); camZoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.6, true); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); camZoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / 1.6, true); }
    else if (e.key === '0') { e.preventDefault(); camFit(); }
  });
  function spiderSVG8(k) {
    if (!SPIDER6 || !SPIDER6.on || LS5.clus) return '';
    return '<g id="spider">' + SPIDER6.list.map(i => `<line x1="${SPIDER6.x}" y1="${SPIDER6.y}" x2="${D.pts[i].rx ?? D.pts[i].x}" y2="${D.pts[i].ry ?? D.pts[i].y2}" stroke="var(--muted)" stroke-width="${.7 * k}" opacity=".6"/>`).join('') + '</g>';
  }
  function markHot8() {
    HOTF = new Set();
    for (let x = curFam(); x; x = x.par ? byId[x.par] : null) HOTF.add(x.id);
  }
  addEventListener('resize', () => { layout(); layoutRing(); });

  /* start: the country with most places, at its capital */
  lz(drawRing, drawLayerChips, drawEraChips, drawTree, renderEnc, drawRegions6, drawBranchChips8, drawTopCities8, renderDeck8, renderThemes8, renderBTree8, renderGrades8, renderBring8, azInit8, opInit, fjInit, bubbleSync);
  const fromHash = applyHash();
  lz(() => {
    if (!fromHash) selectCountry(countries[0]);
    CS8.ready = true;
    if (fromHash && st.country) CS8.open.add(st.country);
    LS.picked = !!fromHash;
    drawStrip();
  });

  /* تنقل الأقسام: شريط مثبّت، وتمييز القسم الحالي أثناء التمرير، وظهور تدريجي، وإمالة خفيفة للبطاقات */
  (function uxNav() {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wrap = document.querySelector('.wrap');
    const bar = document.querySelector('.bar');
    const secs = [...document.querySelectorAll('.wrap > section')].filter(s => s.querySelector('h2[id]') && !s.classList.contains('fold'));
    if (!wrap || !bar || !secs.length) return;
    const nav = document.createElement('nav');
    nav.className = 'secnav';
    nav.setAttribute('aria-label', 'أقسام الصفحة');
    nav.innerHTML = '<div class="secnav-in"></div>';
    const inner = nav.firstElementChild;
    const setBar = () => document.documentElement.style.setProperty('--barh', bar.offsetHeight + 'px');
    setBar(); addEventListener('resize', setBar);
    inner.innerHTML = [['story', 'القصة'], ['fams', 'الأسر'], ['research', 'للباحثين']].map(([k, t]) => `<button type="button" data-go="${k}">${t}</button>`).join('');
    inner.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) VW.go(b.dataset.go); });
    wrap.insertBefore(nav, secs[0]);
    if (VW.sync) VW.sync();
    if ('IntersectionObserver' in window) {
      if (!reduce) {
        document.documentElement.classList.add('js');
        const shown = new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); } }),
          { rootMargin: "0px 0px -6% 0px", threshold: 0 });
        secs.forEach(s => { s.classList.add('reveal'); shown.observe(s); });
      }
    }
    if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduce) {
      document.querySelectorAll('.entry').forEach(el => {
        el.addEventListener('pointermove', e => {
          const r = el.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
          el.style.setProperty('--ry', (x * 7).toFixed(2) + 'deg');
          el.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg');
        });
        el.addEventListener('pointerleave', () => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); });
      });
    }
  })();

  /* رابط الأسرة: #fam-معرّفها، وعند فتح الرابط تُفتح بطاقتها مباشرة */
  const famHashKey8 = id => 'fam-' + id.replace(/_/g, '-');
  /* رابط المشاركة: صفحة الأسرة الخفيفة /fam/معرّفها/ (يقرؤها البحث والواتساب)، وفيها زر يفتحها في الأطلس */
  function famPageURL(id) { return location.origin + '/fam/' + id.replace(/_/g, '-') + '/'; }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-share]'); if (!b) return;
    const id = b.dataset.share;
    const url = famPageURL(id);
    const done = () => { b.dataset.copied = '1'; b.textContent = 'تم نسخ الرابط'; setTimeout(() => { b.dataset.copied = ''; b.textContent = 'انسخ رابط هذه الأسرة'; }, 2000); };
    const fallback = () => { b.textContent = url; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, fallback); else fallback();
  });
  function openFamFromHash(delay) {
    const m = location.hash.match(/^#fam-(.+)$/); if (!m) return;
    const f = D.fams.find(x => famHashKey8(x.id) === location.hash.slice(1)); if (!f) return;
    setTimeout(() => fshOpen(f.id), delay);
  }
  openFamFromHash(350);
  /* رابط أسرة يُفتح والصفحة مفتوحة أصلًا: يتغير الرابط فقط، فتُفتح البطاقة هنا */
  window.addEventListener('hashchange', () => openFamFromHash(0));


  /* السردية: الخط الزمني يتبع القراءة، وأزرار كل فصل تفتح ما يقابله في الأطلس */
  function bindNarr8() {
    const body = $('#pdBody'), tl = body.querySelector('.nr-tl');
    if (!tl) return;
    body.querySelectorAll('[data-nrgo^="place:"]').forEach(b => { if (!placeKey8(b.dataset.nrgo.slice(6))) b.remove(); });
    body.querySelectorAll('[data-nrgo^="fam:"]').forEach(b => { if (!byId[b.dataset.nrgo.slice(4)]) b.remove(); });
    const btns = [...tl.querySelectorAll('button[data-nrch]')];
    const setOn = i => btns.forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('past', k < i); if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    const secs = [...body.querySelectorAll('.nr-ch')];
    const onScroll = () => {
      if ($('#pdlg').hidden || !body.contains(tl)) return;
      const br = body.getBoundingClientRect().top, line = body.scrollTop + tl.offsetHeight + 40;
      let cur = -1;
      secs.forEach((sc, k) => { if (sc.getBoundingClientRect().top - br + body.scrollTop <= line) cur = k; });
      setOn(cur);
    };
    if (body._nr8) body.removeEventListener('scroll', body._nr8);
    body._nr8 = onScroll;
    body.addEventListener('scroll', onScroll, { passive: true });
    setOn(-1);
    setTimeout(onScroll, 450);
  }
  $('#pdBody').addEventListener('click', e => {
    const t = e.target.closest('.nr-tl button[data-nrch]');
    if (t) {
      const sc = $('#nr-ch' + t.dataset.nrch), body = $('#pdBody'), tl = body.querySelector('.nr-tl');
      if (sc) body.scrollTo({ top: sc.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - (tl ? tl.offsetHeight : 0) - 6, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    const g = e.target.closest('[data-nrgo]'); if (!g) return;
    const v = g.dataset.nrgo, i = v.indexOf(':'), kind = i < 0 ? v : v.slice(0, i), arg = i < 0 ? '' : v.slice(i + 1);
    if (kind === 'fam') { openFamLayer(arg); return; }
    if (kind === 'texts') { openEntry('texts'); return; }
    closeDialog();
    if (kind === 'az') { cmScrollTo($('#azCanvas')); return; }
    if (kind === 'sky') { cmScrollTo($('#sky')); return; }
    if (kind === 'place') { const k = placeKey8(arg); if (k) cmGoPlace(k); return; }
    if (kind === 'tribes') { cmScrollTo($('#h-places').closest('section')); const b = document.querySelector('[data-gl="tribes"]'); if (b) b.click(); }
  });


  /* رحلة الملح: آلاف الحبيبات تتشكّل في كل فصل شكلًا من السردية، والتمرير ينقلها من شكل إلى شكل */
  function saltInit() {
    const cv = $('#saltCv'), sec = $('#h-open');
    if (!cv || !cv.getContext || !sec || typeof Path2D === 'undefined' || typeof DOMMatrix === 'undefined') return;
    const ctx = cv.getContext('2d'), host = cv.parentElement;
    const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const COL = [[228, 187, 98], [95, 211, 184], [247, 241, 228], [104, 138, 127], [240, 160, 120]];
    const LAND = new Path2D(D.land);
    const FONT = (getComputedStyle(document.documentElement).getPropertyValue('--f-display') || 'serif').trim();
    let W = 1, H = 1, dpr = 1, N = 0, SZ = 1.8, V = { x: 0, y: 0, w: 1, h: 1 }, ST = [], DLY = null, SW = null, MED = null;
    let ready = false, vis = false, raf = 0, lastW = 0, lastH = 0, VIG = null;
    const T0 = performance.now();
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
    const sm = v => v * v * (3 - 2 * v);
    const pt = name => {
      const q = D.places.find(z => z.p === name && z.x != null); if (q) return { x: q.x, y: q.y };
      const r = D.pts.filter(z => z.pp && (z.pp === name || z.pp.startsWith(name + ' ')) && z.x != null && z.y2 != null);
      if (r.length) return { x: r.reduce((t, z) => t + z.x, 0) / r.length, y: r.reduce((t, z) => t + z.y2, 0) / r.length };
      const g = D.geo.find(z => z.name === name); return g ? { x: g.x, y: g.y } : null;
    };
    MED = pt('المدينة المنورة');
    if (!MED) return;
    const perm = () => { const a = new Uint32Array(N); for (let i = 0; i < N; i++) a[i] = i; for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    const mk = () => ({ tx: new Float32Array(N), ty: new Float32Array(N), al: new Float32Array(N), ph: new Float32Array(N), col: new Uint8Array(N), kind: new Uint8Array(N), arc: new Uint8Array(N), arcs: [], labs: [], pulse: [] });
    const put = (s, p, x, y, c, a) => { s.tx[p] = x; s.ty[p] = y; s.col[p] = c; s.al[p] = a; s.kind[p] = 0; };
    const bez = (a, b, bend) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
      const mx = (a[0] + b[0]) / 2 - dy * bend, my = (a[1] + b[1]) / 2 + dx * bend - d * 0.1;
      return u => { const v = 1 - u; return [v * v * a[0] + 2 * v * u * mx + u * u * b[0], v * v * a[1] + 2 * v * u * my + u * u * b[1]]; };
    };
    function frame(x0, y0, x1, y1) {
      const S = Math.min(V.w / (x1 - x0), V.h / (y1 - y0));
      const ox = V.x + (V.w - (x1 - x0) * S) / 2 - x0 * S, oy = V.y + (V.h - (y1 - y0) * S) / 2 - y0 * S;
      return { S, ox, oy, to: q => [ox + q.x * S, oy + q.y * S] };
    }
    function landPts(F, g) {
      const mask = landMask(LAND, [F.S, 0, 0, F.S, F.ox, F.oy], Math.ceil(W), Math.ceil(H));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const out = [];
      for (let y = 0; y < H; y += g) for (let x = 0; x < W; x += g) {
        const jx = x + (rnd() - .5) * g * .7, jy = y + (rnd() - .5) * g * .7;
        if (landHas(mask, jx, jy, 1)) out.push([jx, jy]);
      }
      return out;
    }
    function textPts(str, bw, bh, cx, cy, g) {
      const oc = document.createElement('canvas'), w = Math.max(10, Math.ceil(bw)), h = Math.max(10, Math.ceil(bh));
      oc.width = w; oc.height = h;
      const o = oc.getContext('2d');
      let fs = h * 0.78;
      o.font = `700 ${fs}px ${FONT}`;
      const mw = o.measureText(str).width; if (mw > w * 0.96) fs *= (w * 0.96) / mw;
      o.font = `700 ${fs}px ${FONT}`; o.textAlign = 'center'; o.textBaseline = 'middle'; o.direction = 'rtl'; o.fillStyle = '#fff';
      o.fillText(str, w / 2, h / 2);
      const im = o.getImageData(0, 0, w, h).data, out = [];
      for (let y = 0; y < h; y += g) for (let x = 0; x < w; x += g) if (im[(y * w + x) * 4 + 3] > 140) out.push([cx - w / 2 + x, cy - h / 2 + y]);
      return out.length ? out : [[cx, cy]];
    }
    /* الفصل الأول: واحة فيها أبراج، وكل برج أُطُم */
    function oasis() {
      const s = mk(), o = perm(); let k = 0;
      const cx = V.x + V.w / 2, cy = V.y + V.h / 2, R = Math.min(V.w / 2.5, V.h / 1.7), rx = R * 1.2, ry = R * 0.82;
      const T = []; let guard = 0;
      while (T.length < 13 && guard++ < 4000) {
        const t = rnd() * 6.2832, r = Math.sqrt(rnd()) * 0.8, x = cx + Math.cos(t) * r * rx, y = cy + Math.sin(t) * r * ry;
        if (T.every(q => Math.hypot(q[0] - x, q[1] - y) > R * 0.3)) T.push([x, y, T.length % 2]);
      }
      const tw = Math.max(9, R * 0.085), th = tw * 1.7, gx = 6, gy = 10;
      T.forEach(([x, y, c]) => {
        for (let a = 0; a < gx; a++) for (let b = 0; b < gy; b++) {
          if (k >= N) return;
          const edge = a === 0 || a === gx - 1 || b === 0 || b === gy - 1;
          put(s, o[k++], x - tw / 2 + a * tw / (gx - 1), y - th + b * th / (gy - 1), c, edge ? 0.95 : 0.4);
        }
      });
      while (k < N) {
        const t = rnd() * 6.2832, r = Math.pow(rnd(), 0.6), x = cx + Math.cos(t) * r * rx, y = cy + Math.sin(t) * r * ry;
        put(s, o[k++], x, y, rnd() < .5 ? 0 : 1, 0.1 + rnd() * 0.2);
      }
      return s;
    }
    /* الفصل الثالث: حبيبات الحيّين تصير اسمًا واحدًا */
    function name() {
      const s = mk(), o = perm();
      const P = textPts('الأنصار', V.w * 0.94, Math.min(V.h * 0.62, V.w * 0.44), V.x + V.w / 2, V.y + V.h / 2, W >= 720 ? 3 : 2);
      for (let k = 0; k < N; k++) { const q = P[Math.floor(rnd() * P.length)]; put(s, o[k], q[0] + (rnd() - .5) * 1.2, q[1] + (rnd() - .5) * 1.2, 2, 0.5 + rnd() * 0.5); }
      return s;
    }
    /* خريطة: أرض خافتة، وخيوط تجري من المدينة إلى المواضع، وعند كل موضع حبيبات تستقر */
    const BG = new Map();
    function landBg(F, key) {
      if (BG.has(key)) return BG.get(key);
      const pts = landPts(F, W >= 720 ? 4 : 3.2);
      const oc = document.createElement('canvas'); oc.width = Math.round(W * dpr); oc.height = Math.round(H * dpr);
      const o = oc.getContext('2d'); o.setTransform(dpr, 0, 0, dpr, 0, 0);
      pts.forEach(([x, y]) => { const sh = 0.45 + rnd() * 0.55; o.fillStyle = `rgba(${Math.round(70 + 40 * sh)},${Math.round(110 + 50 * sh)},${Math.round(98 + 40 * sh)},${(0.22 + 0.3 * sh).toFixed(2)})`; o.fillRect(x - 0.7, y - 0.7, 1.4, 1.4); });
      /* حواف الأرض تذوب في العتمة، فلا يظهر للخريطة إطار */
      
      const v = { cv: oc, pts }; BG.set(key, v); return v;
    }
    function map(F, gap, landShare, dests, colr, key) {
      const s = mk(), o = perm(); let k = 0;
      const bg = landBg(F, key); s.bg = bg.cv;
      const land = bg.pts, med = F.to(MED);
      const nLand = land.length ? Math.round(N * landShare) : 0;
      for (let i = 0; i < nLand; i++) { const q = land[Math.floor(rnd() * land.length)]; put(s, o[k++], q[0], q[1], 3, 0.18 + rnd() * 0.22); }
      const core = Math.round(N * 0.035);
      for (let i = 0; i < core; i++) { const r = Math.sqrt(rnd()) * 6, t = rnd() * 6.2832; put(s, o[k++], med[0] + Math.cos(t) * r, med[1] + Math.sin(t) * r, 2, 0.9); }
      const D2 = dests.filter(d => d.q);
      D2.forEach(d => { const to = F.to(d.q); d.to = to; s.arcs.push({ f: bez(med, to, 0.2), sp: 0.045 + rnd() * 0.03 }); s.labs.push({ t: d.lab, x: to[0], y: to[1], dy: d.dy || 0 }); });
      const tw = D2.reduce((t, d) => t + d.w, 0), rest = N - k;
      let ai = 0, acc = D2.length ? D2[0].w / tw * rest : rest;
      for (let i = 0; k < N; i++) {
        while (i > acc && ai < D2.length - 1) { ai++; acc += D2[ai].w / tw * rest; }
        const p = o[k++], c = colr != null ? colr : (rnd() < .5 ? 0 : 1);
        if (!D2.length) { put(s, p, med[0], med[1], 2, 0.6); continue; }
        if (rnd() < 0.24) { const to = D2[ai].to, r = Math.sqrt(rnd()) * 5, t = rnd() * 6.2832; put(s, p, to[0] + Math.cos(t) * r, to[1] + Math.sin(t) * r, c, 0.85); continue; }
        s.kind[p] = 1; s.arc[p] = ai; s.ph[p] = rnd(); s.tx[p] = (rnd() - .5) * 3.2; s.ty[p] = (rnd() - .5) * 3.2; s.col[p] = c; s.al[p] = 0.8;
      }
      s.labs.push({ t: 'المدينة المنورة', x: med[0], y: med[1], o: true, dy: 14 });
      return s;
    }
    /* الفصل الخامس: العدد الذي ذكره خليفة، وحوله غبار يتساقط */
    function harra() {
      const s = mk(), o = perm(); let k = 0;
      const bh = Math.min(V.h * 0.6, V.w * 0.48), cy = V.y + V.h * 0.45;
      const P = textPts('173', V.w * 0.72, bh, V.x + V.w / 2, cy, W >= 720 ? 3 : 2);
      const nNum = Math.round(N * 0.7);
      for (; k < nNum; k++) { const q = P[Math.floor(rnd() * P.length)]; put(s, o[k], q[0], q[1], 2, 0.55 + rnd() * 0.45); }
      for (; k < N; k++) { const p = o[k]; s.kind[p] = 2; s.tx[p] = V.x + rnd() * V.w; s.ty[p] = V.y + rnd() * V.h; s.ph[p] = 5 + rnd() * 9; s.col[p] = 4; s.al[p] = 0.08 + rnd() * 0.16; }
      s.labs.push({ t: 'من الأنصار، عند خليفة بن خياط', x: V.x + V.w / 2, y: cy + bh * 0.46, c: true });
      return s;
    }
    /* الفصل السابع: كل حبة سجلّ في الأطلس، والمضيئة في المدينة أسرها اليوم */
    function today(F, gap, key) {
      const s = mk(), o = perm(); let k = 0;
      const bg = landBg(F, key); s.bg = bg.cv;
      const recs = D.pts.filter(z => (z.l === 'L6' || z.l === 'L4' || z.l === 'L5') && z.x != null && z.y2 != null);
      const per = Math.max(1, Math.min(3, Math.floor(N * 0.55 / Math.max(1, recs.length))));
      recs.forEach(z => {
        const [x, y] = F.to({ x: z.x, y: z.y2 }), cl = z.root && z.root.clan, c = cl === 'الأوس' ? 0 : cl === 'الخزرج' ? 1 : 2;
        for (let j = 0; j < per && k < N; j++) { const r = Math.sqrt(rnd()) * 3.4, t = rnd() * 6.2832; put(s, o[k++], x + Math.cos(t) * r, y + Math.sin(t) * r, c, 0.8); }
      });
      const med = F.to(MED);
      const nMed = D.fams.filter(f => (f.s || []).some(x => x.k === 'معاصر' && x.b === 'المدينة المنورة')).length;
      for (let j = 0; j < nMed && k < N; j++) { const t = j / nMed * 6.2832 - 1.57, p = o[k++]; put(s, p, med[0] + Math.cos(t) * 9, med[1] + Math.sin(t) * 9, 2, 1); s.pulse.push(p); }
      const land = bg.pts;
      while (k < N) { const q = land.length ? land[Math.floor(rnd() * land.length)] : [med[0], med[1]]; put(s, o[k++], q[0], q[1], 3, 0.1 + rnd() * 0.14); }
      s.labs.push({ t: `المدينة المنورة · ${NUM(nMed)} أسر`, x: med[0], y: med[1], o: true, dy: 26 });
      return s;
    }
    function layout() {
      const r = host.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(W < 720 ? 1.5 : 2, window.devicePixelRatio || 1);
      lastW = W; lastH = H;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const wide = W >= 900;
      if (wide) {
        const inset = Math.max(32, W / 2 - 560), hud = Math.min(440, W * 0.36);
        V = { x: 40, y: 150, w: Math.max(200, W - inset - hud - 110), h: Math.max(200, H - 200) };
      } else V = { x: 14, y: 200, w: W - 28, h: Math.max(145, H * 0.56 - 200) };
      N = wide ? 2600 : 1500; SZ = wide ? 1.9 : 1.6;
      seed = 11; BG.clear();
      DLY = new Float32Array(N); SW = new Float32Array(N);
      for (let i = 0; i < N; i++) { DLY[i] = rnd(); SW[i] = (rnd() < .5 ? -1 : 1) * (0.25 + rnd() * 0.75); }
      const gap = wide ? 5 : 4;
      const FA = frame(392, 52, 640, 290), FB = frame(92, 60, 650, 350), FD = frame(455, 205, 565, 290);
      ST = [
        oasis(),
        map(FD, gap, 0.6, [{ q: { x: 509.1, y: 265.9 }, lab: 'العقبة، منى', w: 1 }], null, 'D'),
        name(),
        map(FA, gap, 0.5, [
          { q: pt('حمص'), lab: 'حمص', w: 1 }, { q: pt('دمشق'), lab: 'دمشق', w: 1 }, { q: pt('الشام (حوران)'), lab: 'حوران', w: 0.7, dy: 10 },
          { q: pt('فلسطين'), lab: 'فلسطين', w: 1 }, { q: pt('الكوفة'), lab: 'الكوفة', w: 1 }, { q: pt('مصر'), lab: 'مصر', w: 1 }, { q: pt('إسطنبول'), lab: 'القسطنطينية', w: 1 }], null, 'A'),
        harra(),
        map(FB, gap, 0.42, [
          { q: pt('قرطبة'), lab: 'الأندلس', w: 3.2, dy: -14 }, { q: pt('إشبيلية'), lab: 'إشبيلية', w: 1.6, dy: 12 }, { q: pt('المغرب'), lab: 'المغرب', w: 1.4 },
          { q: pt('مصر'), lab: 'مصر', w: 1 }, { q: pt('دمشق'), lab: 'الشام', w: 1 }, { q: pt('العراق'), lab: 'العراق', w: 1 },
          { q: pt('الأحساء'), lab: 'الأحساء', w: .5 }, { q: pt('مسيد ود عيسى'), lab: 'كترانج', w: .5 }, { q: pt('المحلة'), lab: 'المخلاف السليماني', w: .5 }], null, 'B'),
        today(FB, gap, 'B'),
      ];
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.75);
      g.addColorStop(0, 'rgba(4,10,8,0)'); g.addColorStop(1, 'rgba(4,10,8,.85)');
      VIG = g;
      ready = true; kick();
    }
    const CS = {};
    const colStr = (a, b, m) => {
      const q = a === b ? 0 : Math.round(m * 8), key = a * 100 + b * 10 + q;
      let v = CS[key];
      if (!v) { const A = COL[a], B = COL[b], t = q / 8; v = CS[key] = `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`; }
      return v;
    };
    let QX = 0, QY = 0, QA = 0;
    function posAt(s, p, time) {
      const kd = s.kind[p];
      if (kd === 1) { const A = s.arcs[s.arc[p]], u = (s.ph[p] + time * A.sp) % 1, q = A.f(u); QX = q[0] + s.tx[p]; QY = q[1] + s.ty[p]; QA = s.al[p] * (0.2 + 0.8 * Math.sin(Math.PI * u)); return; }
      if (kd === 2) { QX = s.tx[p] + Math.sin(time * 0.6 + p) * 6; QY = V.y + ((s.ty[p] - V.y + time * s.ph[p]) % V.h); QA = s.al[p]; return; }
      QX = s.tx[p] + (RM ? 0 : Math.sin(time * 0.9 + p * 1.7) * 0.45); QY = s.ty[p] + (RM ? 0 : Math.cos(time * 0.7 + p * 2.3) * 0.45); QA = s.al[p];
    }
    function labs(s, a) {
      if (a < 0.03 || !s.labs.length) return;
      ctx.globalCompositeOperation = 'source-over'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      s.labs.forEach(L => {
        const fs = L.c ? Math.max(14, Math.min(19, V.w / 36)) : (W >= 720 ? 13.5 : 12);
        ctx.font = `600 ${fs}px ${FONT}`;
        if (!L.at) {
          const w = ctx.measureText(L.t).width, dy = L.dy || 0, box = (x, y, al) => { const x0 = al === 'left' ? x : al === 'right' ? x - w : x - w / 2; return [x0 - 3, y - fs * .7, x0 + w + 3, y + fs * .7]; };
          const near = L.x < V.x + V.w * 0.22, sides = near ? ['left', 'right'] : ['right', 'left'], c = [];
          if (L.c) c.push([L.x, L.y + dy, 'center']); else [dy, 0, 14, -14, 26, -26].forEach(d => sides.forEach(al => c.push([al === 'left' ? L.x + 9 : L.x - 9, L.y + d, al])));
          const used = s.labs.filter(q => q.at && q !== L).map(q => q.box), pts = s.labs.filter(q => !q.c && q !== L).map(q => [q.x - 4, q.y - 4, q.x + 4, q.y + 4]);
          L.at = c.find(([x, y, al]) => { const b = box(x, y, al); return b[0] > 2 && b[2] < W - 2 && !hit8(b, used) && !hit8(b, pts); }) || c[0];
          L.box = box(...L.at);
        }
        ctx.textAlign = L.at[2];
        const x = L.at[0], y = L.at[1];
        ctx.globalAlpha = a;
        ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(4,10,8,.88)'; ctx.strokeText(L.t, x, y);
        ctx.fillStyle = L.o ? '#f1d48c' : L.c ? 'rgba(247,241,228,.8)' : '#e8f2ee'; ctx.fillText(L.t, x, y);
      });
    }
    function draw(now) {
      if (!ready) return;
      const time = RM ? 0 : (now - T0) / 1000, NS = ST.length, x = OP.x || 0;
      const kk = x - 0.5;
      let i0, f;
      if (kk <= 0) { i0 = 0; f = 0; } else if (kk >= NS - 1) { i0 = NS - 1; f = 0; } else { i0 = Math.floor(kk); f = kk - i0; }
      const i1 = Math.min(NS - 1, i0 + 1), A = ST[i0], B = ST[i1];
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      { ctx.fillStyle = '#040a08'; ctx.fillRect(0, 0, W, H); }
      const mb = RM ? (f > 0.5 ? 1 : 0) : sm(clamp((f - 0.2) / 0.6));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (A.bg && A.bg === B.bg) { ctx.globalAlpha = 1; ctx.drawImage(A.bg, 0, 0); }
      else { if (A.bg) { ctx.globalAlpha = 1 - mb; ctx.drawImage(A.bg, 0, 0); } if (B.bg && B !== A) { ctx.globalAlpha = mb; ctx.drawImage(B.bg, 0, 0); } }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      let last = '';
      for (let p = 0; p < N; p++) {
        let m = RM ? (f > 0.5 ? 1 : 0) : clamp((f - 0.2 - DLY[p] * 0.32) / 0.28);
        m = sm(m);
        posAt(A, p, time);
        let px = QX, py = QY, al = QA, ca = A.col[p], cb = ca;
        if (m > 0 && B !== A) {
          const ax = QX, ay = QY, aa = QA;
          posAt(B, p, time);
          const bx = QX, by = QY, dx = bx - ax, dy = by - ay;
          const mx = (ax + bx) / 2 - dy * 0.28 * SW[p], my = (ay + by) / 2 + dx * 0.28 * SW[p], v = 1 - m;
          px = v * v * ax + 2 * v * m * mx + m * m * bx; py = v * v * ay + 2 * v * m * my + m * m * by;
          al = Math.min(1, aa + (QA - aa) * m + Math.sin(Math.PI * m) * 0.3);
          cb = B.col[p];
        }
        const c = colStr(ca, cb, m);
        if (c !== last) { ctx.fillStyle = c; last = c; }
        ctx.globalAlpha = al;
        ctx.fillRect(px - SZ / 2, py - SZ / 2, SZ, SZ);
      }
      const mm = RM ? (f > 0.5 ? 1 : 0) : sm(clamp((f - 0.25) / 0.5));
      [[A, 1 - mm], [B, B === A ? 0 : mm]].forEach(([S, w]) => {
        if (w < 0.03 || !S.pulse.length) return;
        S.pulse.forEach((p, j) => {
          const g = 0.55 + 0.45 * Math.sin(time * 2.2 + j * 0.8);
          ctx.globalAlpha = w * 0.22 * g; ctx.fillStyle = '#f7f1e4';
          ctx.beginPath(); ctx.arc(S.tx[p], S.ty[p], 7, 0, 6.2832); ctx.fill();
          ctx.globalAlpha = w * (0.7 + 0.3 * g);
          ctx.beginPath(); ctx.arc(S.tx[p], S.ty[p], 2.4, 0, 6.2832); ctx.fill();
        });
      });
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      
      labs(A, 1 - mm); if (B !== A) labs(B, mm);
      ctx.globalAlpha = 1;
      const pr = $('#saltProg'); if (pr) pr.style.transform = `scaleX(${Math.min(1, x / NS).toFixed(4)})`;
      const hn = $('#saltHint'); if (hn) hn.classList.toggle('off', x > 0.25);
    }
    let lastDraw = 0;
    function tick(now) {
      raf = 0;
      /* على الهواتف: 30 إطارًا في الثانية تكفي للحركة، وتخفف الحمل على المعالج والبطارية */
      if (W >= 720 || now - lastDraw >= 33) { lastDraw = now; draw(now); }
      if (vis && !RM && !document.hidden) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && ready && vis) raf = requestAnimationFrame(tick); }
    addEventListener('atlas:mapclose', kick);
    OP.onPaint = kick;
    new IntersectionObserver(es => { vis = es.some(e => e.isIntersecting); if (vis) kick(); }, { threshold: 0 }).observe(sec);
    new IntersectionObserver(es => { document.body.classList.toggle('in-salt', es.some(e => e.isIntersecting)); }, { threshold: 0.35 }).observe(host);
    document.addEventListener('visibilitychange', kick);
    let rt = 0;
    new ResizeObserver(() => {
      const r = host.getBoundingClientRect();
      if (ready && Math.abs(r.width - lastW) < 2 && Math.abs(r.height - lastH) < 90) return;
      clearTimeout(rt); rt = setTimeout(layout, 160);
    }).observe(host);
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(layout, layout);
  }
  if (!$('#h-open') || !$('#h-open').classList.contains('fold')) { saltReady = true; saltInit(); }

  /* الأطلس جاهز: تُنفَّذ النقرة التي سبقت اكتمال التحميل (انظر index.html) */
  /* نص الحقل على الشاشة الضيقة أقصر، فلا ينقطع في وسط كلمة */
  if (matchMedia('(max-width: 719px)').matches) { const a = $('#askHQ'); if (a) a.placeholder = 'اسأل: وين الخزرج في مصر؟'; }
  requestAnimationFrame(() => setTimeout(lzStep, 0));
  if (document.hidden) setTimeout(lzStep, 0);
  if (window.__atlasGo) window.__atlasGo();

  /* بعد الجاهزية: تُجلب البيانات المؤجَّلة، ثم تُرسم الحدود ويُعاد رسم ما يعرض النصوص إن كان ظاهرًا */
  function txRefresh() {
    if (D.border) document.querySelectorAll('path.border').forEach(el => el.setAttribute('d', D.border));
    if (window.GRADE_ROWS8 && $('#gcol')) drawGrades8();
    if ($('#wbel')) bellyShow();
    if ($('#wq') && $('#wq').value.trim()) wahySearch();
  }
  function txLoad(n) {
    /* الإعادة تتجاوز ما حفظه المتصفح، فقد يكون المحفوظ ردّ خادم لم تصله النسخة بعد */
    fetch(D.later, n ? { cache: 'reload' } : {}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(L => {
      const M = L.texts || {}, all = D.wahy.hadith.concat(...D.bellies.bellies.map(b => b.hadith));
      all.forEach(h => { const t = M[h.c + ':' + h.no]; h.text = t == null ? '' : t; });
      if (L.border) D.border = L.border;
      TX.ok = true; txRefresh();
    }).catch(() => {
      if (n < 7) setTimeout(() => txLoad(n + 1), Math.min(6000, 500 * 1.7 ** n));
      else { TX.fail = true; txRefresh(); }
    });
  }
  if (!TX.ok) setTimeout(() => txLoad(0), 400);
  if (!RC.ok) setTimeout(() => rcLoad(0), 1500);
})();
