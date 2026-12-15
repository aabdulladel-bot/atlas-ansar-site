/* أضف وثيقة: نموذج يرسل الطلب ومستنداته إلى الخادم، ثم يعطي الزائر رقمًا يسأل به عن حالته */
(() => {
  const $ = s => document.querySelector(s);
  const form = $('#addForm');
  if (!form) return;
  const MAX_FILES = 5, MAX_BYTES = 10 * 1024 * 1024;
  const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
  const ar = n => n.toLocaleString('ar-EG');
  const norm = t => (t || '').replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();

  let FAMS = null; // loaded on first need, from the page's own data
  function fams() {
    if (FAMS) return FAMS;
    try {
      const D = JSON.parse(document.getElementById('data').textContent);
      FAMS = D.fams.map(f => ({ id: f.id, n: f.n, t: f.t, b: f.b, bs: f.bs }));
    } catch { FAMS = []; }
    $('#addFamList').innerHTML = FAMS.map(f => `<option value="${f.n.replace(/"/g, '&quot;')}"></option>`).join('');
    return FAMS;
  }
  const famByName = name => { const k = norm(name); return fams().find(f => norm(f.n) === k) || null; };

  const kindOf = () => form.querySelector('input[name=kind]:checked').value;
  function syncKind() {
    const k = kindOf();
    $('#addFamWrap').hidden = k === 'family';
    $('#addFamWrap').querySelector('span').textContent = k === 'branch' ? 'الأسرة الأم في الأطلس' : 'الأسرة في الأطلس';
    $('#addNameWrap').hidden = !(k === 'branch' || k === 'family');
    $('#addNameLbl').textContent = k === 'branch' ? 'اسم الفرع' : 'اسم الأسرة';
    $('#addSource').placeholder = k === 'place'
      ? 'ما الذي يثبت وجود الأسرة في هذا الموضع؟ واكتب اسم الموضع'
      : 'صك من محكمة كذا برقم كذا وتاريخ كذا، أو كتاب كذا: الجزء والصفحة';
  }
  form.addEventListener('change', e => { if (e.target.name === 'kind') syncKind(); });
  $('#addFam').addEventListener('focus', fams, { once: true });
  $('#addFam').addEventListener('input', () => {
    const f = famByName($('#addFam').value);
    $('#addFamHint').textContent = f ? [f.t, f.b, f.bs ? 'الدرجة الحالية: ' + f.bs : ''].filter(Boolean).join(' · ') : '';
  });

  /* files */
  let files = [];
  const kb = b => b < 1024 * 1024 ? ar(Math.ceil(b / 1024)) + ' ك.ب' : ar(+(b / 1048576).toFixed(1)) + ' م.ب';
  function drawFiles() {
    $('#addList').innerHTML = files.map((f, i) =>
      `<li><span>${f.name.replace(/</g, '&lt;')}</span><small>${kb(f.size)}</small><button type="button" data-rm="${i}" aria-label="حذف الملف">×</button></li>`).join('');
  }
  $('#addFiles').addEventListener('change', e => {
    const err = [];
    for (const f of e.target.files) {
      if (files.length >= MAX_FILES) { err.push(`الحد ${ar(MAX_FILES)} ملفات`); break; }
      if (!TYPES.includes(f.type)) { err.push(`«${f.name}»: النوع غير مقبول`); continue; }
      if (f.size > MAX_BYTES) { err.push(`«${f.name}»: أكبر من ١٠ ميغابايت`); continue; }
      if (!files.some(x => x.name === f.name && x.size === f.size)) files.push(f);
    }
    e.target.value = '';
    drawFiles();
    $('#addErr').textContent = err.join('، ');
  });
  $('#addList').addEventListener('click', e => {
    const b = e.target.closest('[data-rm]');
    if (b && !form.dataset.busy) { files.splice(+b.dataset.rm, 1); drawFiles(); }
  });

  /* sending */
  const say = msg => { $('#addErr').textContent = msg; };
  async function api(url, opts) {
    const r = await fetch(url, opts);
    let data = {};
    try { data = await r.json(); } catch { /* not json */ }
    if (!r.ok) throw new Error(data.error || (r.status === 404 ? 'الخدمة غير متاحة الآن' : 'تعذّر الإرسال، حاول بعد قليل'));
    return data;
  }
  function put(url, key, file, bar) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('PUT', url);
      x.setRequestHeader('content-type', file.type);
      x.setRequestHeader('x-upload-key', key);
      x.upload.onprogress = e => { if (e.lengthComputable && bar) bar.style.width = (100 * e.loaded / e.total) + '%'; };
      x.onload = () => {
        if (x.status >= 200 && x.status < 300) return resolve();
        let m = 'تعذّر رفع الملف';
        try { m = JSON.parse(x.responseText).error || m; } catch { /* keep default */ }
        reject(new Error(m));
      };
      x.onerror = () => reject(new Error('انقطع الاتصال أثناء رفع الملف'));
      x.send(file);
    });
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (form.dataset.busy) return;
    const kind = kindOf();
    const fam = kind === 'family' ? null : famByName($('#addFam').value);
    const name = $('#addName').value.trim();
    if (kind !== 'family' && !fam) return say('اختر الأسرة من القائمة كما تظهر فيها');
    if ((kind === 'branch' || kind === 'family') && !name) return say(kind === 'branch' ? 'اكتب اسم الفرع' : 'اكتب اسم الأسرة');
    if (!files.length) return say('أرفق مستندًا واحدًا على الأقل');
    if (!$('#addContact').value.trim()) return say('اكتب وسيلة للتواصل');
    if (!$('#addConsent').checked) return say('يلزم الإقرار والموافقة قبل الإرسال');
    say('');
    form.dataset.busy = '1';
    const go = $('#addGo');
    go.disabled = true;
    go.textContent = 'جارٍ الإرسال…';
    try {
      const created = await api('/api/submissions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind, family_id: fam ? fam.id : '', family_name: name || (fam ? fam.n : ''),
          lineage: $('#addLineage').value, source_desc: $('#addSource').value, contact: $('#addContact').value,
          consent: true, website: $('#addWebsite').value,
          files: files.map(f => ({ name: f.name, type: f.type, size: f.size })),
        }),
      });
      if (!created.id) throw new Error('تعذّر الإرسال، حاول بعد قليل');
      const items = [...$('#addList').children];
      for (let n = 0; n < files.length; n++) {
        const li = items[n];
        let bar = li && li.querySelector('i');
        if (li && !bar) { bar = document.createElement('i'); li.appendChild(bar); }
        go.textContent = `جارٍ رفع الملف ${ar(n + 1)} من ${ar(files.length)}…`;
        await put(`/api/submissions/${created.id}/files/${n}`, created.upload_key, files[n], bar);
      }
      const done = await api(`/api/submissions/${created.id}/complete`, { method: 'POST', headers: { 'x-upload-key': created.upload_key } });
      $('#addRef').textContent = done.ref;
      form.hidden = true;
      $('#addDone').hidden = false;
      $('#addDone').focus();
    } catch (err) {
      say(err.message);
    } finally {
      delete form.dataset.busy;
      go.disabled = false;
      go.textContent = 'أرسل الطلب';
    }
  });

  $('#addAgain').addEventListener('click', () => {
    form.reset(); files = []; drawFiles(); syncKind(); $('#addFamHint').textContent = '';
    $('#addDone').hidden = true; form.hidden = false;
  });

  $('#addStatus').addEventListener('submit', async e => {
    e.preventDefault();
    const ref = $('#addStRef').value.trim().toUpperCase();
    const out = $('#addStOut');
    if (!/^ANS-[A-Z0-9]{6}$/.test(ref)) { out.textContent = 'اكتب الرقم كما وصلك، مثل ANS-7K2Q9M'; return; }
    out.textContent = '…';
    try { out.textContent = (await api('/api/submissions/status?ref=' + encodeURIComponent(ref))).status; }
    catch (err) { out.textContent = err.message; }
  });

  /* from a family card: «عندك وثيقة لهذه الأسرة؟» */
  window.atlasAddDoc = (fid, kind) => {
    const f = fid ? fams().find(x => x.id === fid) : null;
    const k = ['strengthen', 'branch', 'family', 'place'].includes(kind) ? kind : 'strengthen';
    form.querySelector(`input[value=${k}]`).checked = true;
    syncKind();
    if (f) { $('#addFam').value = f.n; $('#addFam').dispatchEvent(new Event('input')); }
    if (form.hidden) { $('#addDone').hidden = true; form.hidden = false; }
    document.getElementById('add').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => $(k === 'family' ? '#addName' : '#addLineage').focus({ preventScroll: true }), 600);
  };
  syncKind();
})();
