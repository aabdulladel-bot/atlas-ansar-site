// خادم الأطلس: يقدّم الصفحات الثابتة، ويستقبل طلبات إضافة الوثائق، ويعرضها على المشرف.
// لا يغيّر بيانات الأطلس بنفسه: الاعتماد يرسل التغيير إلى GitHub، فيُنشر عبر البناء المعتاد.
import { analyzeSubmission, DEGREES, MODEL } from './analyze.js';
import INDEX from './fams-index.json';

const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const TYPES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const KINDS = ['strengthen', 'branch', 'family', 'place'];
const PER_IP_PER_DAY = 5;
const ALL_PER_DAY = 80;
const STALE_MS = 15 * 60 * 1000;
const REPO = 'aabdulladel-bot/atlas-ansar-site';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY, ref TEXT UNIQUE NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
    status TEXT NOT NULL, kind TEXT NOT NULL, family_id TEXT, family_name TEXT, lineage TEXT, source_desc TEXT,
    contact TEXT NOT NULL, ip_hash TEXT, upload_key TEXT, files TEXT NOT NULL,
    analysis TEXT, analysis_error TEXT, attempts INTEGER NOT NULL DEFAULT 0, analyzing_since INTEGER,
    decision TEXT, decided_at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS sub_status ON submissions(status, created_at)`,
  `CREATE INDEX IF NOT EXISTS sub_ip ON submissions(ip_hash, created_at)`,
];
let schemaReady = false;
async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch(SCHEMA.map(q => env.DB.prepare(q)));
  schemaReady = true;
}

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
});
const fail = (status, msg) => json({ error: msg }, status);
const now = () => Date.now();
const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

function randomId(len, alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') {
  const b = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(b, x => alphabet[x % alphabet.length]).join('');
}
async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, '0')).join('');
}
function sameSecret(a, b) {
  const x = new TextEncoder().encode(a || ''), y = new TextEncoder().encode(b || '');
  if (!x.length || x.length !== y.length) return false;
  return crypto.subtle.timingSafeEqual(x, y);
}
function sameOrigin(request) {
  const o = request.headers.get('origin');
  return !o || o === new URL(request.url).origin;
}

/* ---------------- public: submit a request with its documents ---------------- */

async function createSubmission(request, env) {
  if (!sameOrigin(request)) return fail(403, 'مصدر غير مسموح');
  let body;
  try { body = await request.json(); } catch { return fail(400, 'صيغة الطلب غير صحيحة'); }
  if (body.website) return json({ ok: true, ref: 'ANS-' + randomId(6) }); // honeypot: pretend success
  const kind = KINDS.includes(body.kind) ? body.kind : null;
  const family_id = clip(body.family_id, 80);
  const family_name = clip(body.family_name, 200);
  const lineage = clip(body.lineage, 2000);
  const source_desc = clip(body.source_desc, 2000);
  const contact = clip(body.contact, 200);
  if (!kind) return fail(400, 'اختر نوع الطلب');
  if (body.consent !== true) return fail(400, 'يلزم الإقرار والموافقة');
  if (!contact) return fail(400, 'اكتب وسيلة للتواصل');
  if (family_id && !INDEX.families.some(f => f.id === family_id)) return fail(400, 'الأسرة المختارة غير موجودة');
  if (kind !== 'family' && !family_id) return fail(400, 'اختر الأسرة من القائمة');
  if ((kind === 'family' || kind === 'branch') && !family_name) return fail(400, 'اكتب اسم الأسرة أو الفرع');
  const files = Array.isArray(body.files) ? body.files.slice(0, MAX_FILES + 1) : [];
  if (!files.length) return fail(400, 'أرفق مستندًا واحدًا على الأقل');
  if (files.length > MAX_FILES) return fail(400, `الحد ${MAX_FILES} ملفات`);
  const fileRows = [];
  for (let n = 0; n < files.length; n++) {
    const type = files[n] && files[n].type, size = Number(files[n] && files[n].size);
    if (!TYPES[type]) return fail(400, 'الملفات المقبولة: PDF أو JPG أو PNG أو WEBP');
    if (!(size > 0 && size <= MAX_FILE_BYTES)) return fail(400, 'حجم الملف الواحد حتى ١٠ ميغابايت');
    fileRows.push({ n, type, ext: TYPES[type], size, name: clip(files[n].name, 120), uploaded: false });
  }

  await ensureSchema(env);
  const ip = request.headers.get('cf-connecting-ip') || '';
  const day = new Date().toISOString().slice(0, 10);
  const ip_hash = await sha256(ip + '|' + day + '|atlas');
  const since = now() - 86400000;
  const counts = await env.DB.prepare(
    `SELECT SUM(CASE WHEN ip_hash = ?1 THEN 1 ELSE 0 END) AS mine, COUNT(*) AS everyone FROM submissions WHERE created_at > ?2`,
  ).bind(ip_hash, since).first();
  if ((counts.mine || 0) >= PER_IP_PER_DAY) return fail(429, 'بلغت حد الطلبات اليومي، حاول غدًا');
  if ((counts.everyone || 0) >= ALL_PER_DAY) return fail(429, 'الطلبات كثيرة اليوم، حاول غدًا');

  const id = crypto.randomUUID();
  const ref = 'ANS-' + randomId(6);
  const upload_key = randomId(32, 'abcdefghijklmnopqrstuvwxyz0123456789');
  fileRows.forEach(f => { f.key = `sub/${id}/${f.n}.${f.ext}`; });
  const t = now();
  await env.DB.prepare(
    `INSERT INTO submissions (id, ref, created_at, updated_at, status, kind, family_id, family_name, lineage, source_desc, contact, ip_hash, upload_key, files)
     VALUES (?1, ?2, ?3, ?3, 'uploading', ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)`,
  ).bind(id, ref, t, kind, family_id || null, family_name, lineage, source_desc, contact, ip_hash, upload_key, JSON.stringify(fileRows)).run();
  return json({ ok: true, id, ref, upload_key, files: fileRows.map(f => ({ n: f.n })) }, 201);
}

async function loadForUpload(env, id, key) {
  await ensureSchema(env);
  const row = await env.DB.prepare(`SELECT * FROM submissions WHERE id = ?1`).bind(id).first();
  if (!row || row.status !== 'uploading' || !row.upload_key || !sameSecret(key, row.upload_key)) return null;
  if (now() - row.created_at > 60 * 60 * 1000) return null;
  return row;
}

function magicOk(type, b) {
  if (type === 'application/pdf') return b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;
  if (type === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (type === 'image/png') return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (type === 'image/webp') return b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
  return false;
}

async function uploadFile(request, env, id, n) {
  if (!sameOrigin(request)) return fail(403, 'مصدر غير مسموح');
  const row = await loadForUpload(env, id, request.headers.get('x-upload-key'));
  if (!row) return fail(403, 'انتهت صلاحية الرفع، أعد إرسال الطلب');
  const files = JSON.parse(row.files);
  const f = files.find(x => x.n === n);
  if (!f) return fail(404, 'ملف غير معروف');
  const len = Number(request.headers.get('content-length'));
  if (!(len > 0 && len <= MAX_FILE_BYTES) || len !== f.size) return fail(400, 'حجم الملف لا يطابق المعلن');
  if ((request.headers.get('content-type') || '').split(';')[0] !== f.type) return fail(400, 'نوع الملف لا يطابق المعلن');
  await env.DOCS.put(f.key, request.body, { httpMetadata: { contentType: f.type } });
  const head = await env.DOCS.get(f.key, { range: { offset: 0, length: 12 } });
  const bytes = head ? new Uint8Array(await head.arrayBuffer()) : new Uint8Array();
  if (!magicOk(f.type, bytes)) {
    await env.DOCS.delete(f.key);
    return fail(400, 'محتوى الملف لا يطابق نوعه');
  }
  f.uploaded = true;
  await env.DB.prepare(`UPDATE submissions SET files = ?1, updated_at = ?2 WHERE id = ?3`).bind(JSON.stringify(files), now(), id).run();
  return json({ ok: true });
}

async function completeSubmission(request, env, ctx, id) {
  if (!sameOrigin(request)) return fail(403, 'مصدر غير مسموح');
  const row = await loadForUpload(env, id, request.headers.get('x-upload-key'));
  if (!row) return fail(403, 'انتهت صلاحية الرفع، أعد إرسال الطلب');
  const files = JSON.parse(row.files);
  if (files.some(f => !f.uploaded)) return fail(400, 'لم تكتمل الملفات');
  await env.DB.prepare(`UPDATE submissions SET status = 'queued', upload_key = NULL, updated_at = ?1 WHERE id = ?2`).bind(now(), id).run();
  if (env.ANTHROPIC_API_KEY) ctx.waitUntil(processOne(env, id).catch(() => {}));
  return json({ ok: true, ref: row.ref });
}

const PUBLIC_STATUS = {
  uploading: 'لم يكتمل الإرسال', queued: 'وصل، وينتظر القراءة', analyzing: 'قيد القراءة', review: 'عند المشرف للمراجعة',
  error: 'عند المشرف للمراجعة', approved: 'اعتُمد', rejected: 'لم يُعتمد', needs_info: 'نحتاج مستندًا إضافيًا، وسنتواصل معك',
};
async function publicStatus(env, ref) {
  await ensureSchema(env);
  const row = await env.DB.prepare(`SELECT status FROM submissions WHERE ref = ?1`).bind(clip(ref, 12).toUpperCase()).first();
  if (!row) return fail(404, 'لا يوجد طلب بهذا الرقم');
  return json({ status: PUBLIC_STATUS[row.status] || 'قيد المراجعة' });
}

/* ---------------- reading the documents ---------------- */

async function processOne(env, id) {
  await ensureSchema(env);
  const t = now();
  const claim = await env.DB.prepare(
    `UPDATE submissions SET status = 'analyzing', analyzing_since = ?1, attempts = attempts + 1, updated_at = ?1
     WHERE id = ?2 AND (status = 'queued' OR (status = 'analyzing' AND analyzing_since < ?3) OR status = 'error')`,
  ).bind(t, id, t - STALE_MS).run();
  if (!claim.meta.changes) return;
  const row = await env.DB.prepare(`SELECT * FROM submissions WHERE id = ?1`).bind(id).first();
  try {
    const result = env.MOCK_AI === '1' ? mockReport(row) : await analyzeSubmission(env, row, JSON.parse(row.files));
    await env.DB.prepare(`UPDATE submissions SET status = 'review', analysis = ?1, analysis_error = NULL, updated_at = ?2 WHERE id = ?3`)
      .bind(JSON.stringify({ ...result, at: now() }), now(), id).run();
  } catch (e) {
    await env.DB.prepare(`UPDATE submissions SET status = 'error', analysis_error = ?1, updated_at = ?2 WHERE id = ?3`)
      .bind(String(e && e.message || e).slice(0, 500), now(), id).run();
  }
}

function mockReport(row) {
  const fam = INDEX.families.find(f => f.id === row.family_id);
  return {
    model: 'mock', usage: null,
    report: {
      summary_ar: 'تقرير تجريبي: لم تُقرأ المستندات فعليًا.', documents: [], names_chain: [], ansari_mention: 'صريح',
      matched_family_id: row.family_id || '', match_confidence: fam ? 'عالية' : 'لا يوجد', claim_supported: 'يدعم',
      current_degree: fam ? fam.degree || '' : '', proposed_degree: 'وثيقة أسرية مؤرخة',
      proposed_action: row.kind === 'strengthen' ? 'update_family' : row.kind === 'branch' ? 'add_branch' : row.kind === 'place' ? 'add_place' : 'add_family',
      proposed_change: { family_id: row.kind === 'branch' ? '' : (row.family_id || ''), parent_id: row.kind === 'branch' ? (row.family_id || '') : '', name: row.family_name || '', tribe: fam ? fam.tribe || '' : '', belly: fam ? fam.belly || '' : '', companion: '', degree: 'وثيقة أسرية مؤرخة', grounds_ar: 'وثيقة مؤرخة مرفوعة (تجربة).', note_ar: '', places: [] },
      red_flags: ['هذا تقرير تجريبي'], injection_detected: false, recommendation: 'طلب مستند إضافي', reasoning_ar: 'وضع التجربة.',
    },
  };
}

async function runQueue(env) {
  await ensureSchema(env);
  const { results } = await env.DB.prepare(
    `SELECT id FROM submissions WHERE status = 'queued' OR (status = 'analyzing' AND analyzing_since < ?1) OR (status = 'error' AND attempts < 3)
     ORDER BY created_at LIMIT 3`,
  ).bind(now() - STALE_MS).all();
  if (env.ANTHROPIC_API_KEY || env.MOCK_AI === '1') for (const r of results) await processOne(env, r.id);
  // تنظيف: الطلبات التي لم يكتمل رفعها خلال يوم، ومستندات المرفوض بعد ٩٠ يومًا
  const old = await env.DB.prepare(
    `SELECT id, files, status FROM submissions WHERE (status = 'uploading' AND created_at < ?1) OR (status = 'rejected' AND decided_at < ?2 AND files != '[]') LIMIT 20`,
  ).bind(now() - 86400000, now() - 90 * 86400000).all();
  for (const r of old.results) {
    for (const f of JSON.parse(r.files)) await env.DOCS.delete(f.key);
    if (r.status === 'uploading') await env.DB.prepare(`DELETE FROM submissions WHERE id = ?1`).bind(r.id).run();
    else await env.DB.prepare(`UPDATE submissions SET files = '[]' WHERE id = ?1`).bind(r.id).run();
  }
}

/* ---------------- admin ---------------- */

function isAdmin(request, env) {
  const h = request.headers.get('authorization') || '';
  return !!env.ADMIN_PASSWORD && h.startsWith('Bearer ') && sameSecret(h.slice(7), env.ADMIN_PASSWORD);
}

const LIST_COLS = 'id, ref, created_at, updated_at, status, kind, family_id, family_name, decided_at';
async function adminList(env, url) {
  await ensureSchema(env);
  const st = url.searchParams.get('status');
  const q = st ? env.DB.prepare(`SELECT ${LIST_COLS}, analysis FROM submissions WHERE status = ?1 ORDER BY created_at DESC LIMIT 200`).bind(st)
    : env.DB.prepare(`SELECT ${LIST_COLS}, analysis FROM submissions WHERE status != 'uploading' ORDER BY created_at DESC LIMIT 200`);
  const { results } = await q.all();
  const counts = await env.DB.prepare(`SELECT status, COUNT(*) AS n FROM submissions GROUP BY status`).all();
  return json({
    items: results.map(r => {
      let rec = null;
      try { rec = r.analysis ? JSON.parse(r.analysis).report.recommendation : null; } catch { /* ignore */ }
      const { analysis, ...rest } = r;
      return { ...rest, recommendation: rec, family_label: (INDEX.families.find(f => f.id === r.family_id) || {}).name || null };
    }),
    counts: Object.fromEntries(counts.results.map(c => [c.status, c.n])),
    ai: !!env.ANTHROPIC_API_KEY, publish: !!env.GITHUB_TOKEN, model: MODEL,
  });
}

async function adminGet(env, id) {
  await ensureSchema(env);
  const row = await env.DB.prepare(`SELECT * FROM submissions WHERE id = ?1`).bind(id).first();
  if (!row) return fail(404, 'غير موجود');
  const { upload_key, ip_hash, ...rest } = row;
  const fam = INDEX.families.find(f => f.id === row.family_id) || null;
  return json({
    ...rest, files: JSON.parse(row.files), analysis: row.analysis ? JSON.parse(row.analysis) : null,
    decision: row.decision ? JSON.parse(row.decision) : null, family: fam,
  });
}

async function adminFile(env, id, n) {
  await ensureSchema(env);
  const row = await env.DB.prepare(`SELECT files FROM submissions WHERE id = ?1`).bind(id).first();
  const f = row && JSON.parse(row.files).find(x => x.n === n);
  const obj = f && await env.DOCS.get(f.key);
  if (!obj) return fail(404, 'الملف غير موجود');
  return new Response(obj.body, {
    headers: {
      'content-type': f.type, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox", 'content-disposition': `inline; filename="${n}.${f.ext}"`,
    },
  });
}

function cleanChange(c, action) {
  const s = (v, n = 300) => clip(v, n);
  const out = {
    family_id: s(c.family_id, 80), parent_id: s(c.parent_id, 80), name: s(c.name, 200), tribe: s(c.tribe, 60),
    belly: s(c.belly, 120), companion: s(c.companion, 200), degree: s(c.degree, 60), grounds_ar: s(c.grounds_ar, 400),
    note_ar: s(c.note_ar, 1200), places: (Array.isArray(c.places) ? c.places : []).map(p => s(p, 80)).filter(Boolean).slice(0, 12),
  };
  const known = id => INDEX.families.some(f => f.id === id);
  if (out.degree && !DEGREES.includes(out.degree)) throw new Error('درجة الإثبات غير معروفة');
  if ((action === 'update_family' || action === 'add_place') && !known(out.family_id)) throw new Error('اختر أسرة موجودة');
  if (action === 'add_branch' && !known(out.parent_id)) throw new Error('اختر الأسرة الأم من الأطلس');
  if ((action === 'add_branch' || action === 'add_family') && !out.name) throw new Error('اكتب اسم الفرع أو الأسرة');
  if (action === 'update_family' && !out.degree) throw new Error('اختر درجة الإثبات');
  if (action === 'add_place' && !out.places.length) throw new Error('اكتب موضعًا واحدًا على الأقل');
  return out;
}

async function adminDecide(request, env, id) {
  await ensureSchema(env);
  const row = await env.DB.prepare(`SELECT * FROM submissions WHERE id = ?1`).bind(id).first();
  if (!row) return fail(404, 'غير موجود');
  if (['approved', 'rejected'].includes(row.status)) return fail(409, 'سبق القرار في هذا الطلب');
  const body = await request.json().catch(() => ({}));
  const action = body.action;
  const note = clip(body.note, 1000);
  const t = now();
  if (action === 'reject' || action === 'needs_info') {
    const status = action === 'reject' ? 'rejected' : 'needs_info';
    await env.DB.prepare(`UPDATE submissions SET status = ?1, decision = ?2, decided_at = ?3, updated_at = ?3 WHERE id = ?4`)
      .bind(status, JSON.stringify({ action, note }), t, id).run();
    return json({ ok: true, status });
  }
  if (action !== 'approve') return fail(400, 'إجراء غير معروف');
  const kind = body.change_action;
  if (!['update_family', 'add_branch', 'add_family', 'add_place'].includes(kind)) return fail(400, 'نوع التغيير غير معروف');
  let change;
  try { change = cleanChange(body.change || {}, kind); } catch (e) { return fail(400, e.message); }
  if (!env.GITHUB_TOKEN) return fail(503, 'مفتاح النشر غير مضبوط بعد');
  const res = await fetch(`https://api.github.com/repos/${REPO}/dispatches`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28', 'user-agent': 'atlas-ansar-worker', 'content-type': 'application/json',
    },
    body: JSON.stringify({ event_type: 'apply-submission', client_payload: { ref: row.ref, action: kind, change, note } }),
  });
  if (!res.ok) return fail(502, `تعذّر الإرسال إلى GitHub (${res.status})`);
  await env.DB.prepare(`UPDATE submissions SET status = 'approved', decision = ?1, decided_at = ?2, updated_at = ?2 WHERE id = ?3`)
    .bind(JSON.stringify({ action: 'approve', change_action: kind, change, note }), t, id).run();
  return json({ ok: true, status: 'approved' });
}

async function adminAnalyze(env, id) {
  if (!env.ANTHROPIC_API_KEY && env.MOCK_AI !== '1') return fail(503, 'مفتاح القراءة غير مضبوط بعد');
  await ensureSchema(env);
  await env.DB.prepare(`UPDATE submissions SET status = 'queued', attempts = 0, updated_at = ?1 WHERE id = ?2 AND status IN ('review', 'error', 'queued', 'needs_info')`)
    .bind(now(), id).run();
  await processOne(env, id);
  return adminGet(env, id);
}

/* ---------------- router ---------------- */

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    const m = request.method;
    try {
      if (p === '/api/submissions' && m === 'POST') return await createSubmission(request, env);
      let r = p.match(/^\/api\/submissions\/([0-9a-f-]{36})\/files\/(\d)$/);
      if (r && m === 'PUT') return await uploadFile(request, env, r[1], Number(r[2]));
      r = p.match(/^\/api\/submissions\/([0-9a-f-]{36})\/complete$/);
      if (r && m === 'POST') return await completeSubmission(request, env, ctx, r[1]);
      if (p === '/api/submissions/status' && m === 'GET') return await publicStatus(env, url.searchParams.get('ref') || '');

      if (p.startsWith('/api/admin/')) {
        if (!isAdmin(request, env)) return fail(401, 'كلمة المرور غير صحيحة');
        if (p === '/api/admin/submissions' && m === 'GET') return await adminList(env, url);
        if (p === '/api/admin/families' && m === 'GET') return json({ families: INDEX.families.map(f => ({ id: f.id, name: f.name, tribe: f.tribe, belly: f.belly, degree: f.degree })), places: INDEX.mapped_places, degrees: DEGREES });
        r = p.match(/^\/api\/admin\/submissions\/([0-9a-f-]{36})$/);
        if (r && m === 'GET') return await adminGet(env, r[1]);
        r = p.match(/^\/api\/admin\/submissions\/([0-9a-f-]{36})\/files\/(\d)$/);
        if (r && m === 'GET') return await adminFile(env, r[1], Number(r[2]));
        r = p.match(/^\/api\/admin\/submissions\/([0-9a-f-]{36})\/decision$/);
        if (r && m === 'POST') return await adminDecide(request, env, r[1]);
        r = p.match(/^\/api\/admin\/submissions\/([0-9a-f-]{36})\/analyze$/);
        if (r && m === 'POST') return await adminAnalyze(env, r[1]);
        return fail(404, 'غير موجود');
      }
      if (p.startsWith('/api/')) return fail(404, 'غير موجود');
      return env.ASSETS.fetch(request);
    } catch (e) {
      return fail(500, 'حدث خطأ، حاول بعد قليل');
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runQueue(env));
  },
};
