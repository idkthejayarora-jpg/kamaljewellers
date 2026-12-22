// Kamal Jewellers API Worker
// Bindings: KV (kv_namespace), DB (d1), PHOTOS (r2 — optional, added when R2 enabled)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
};

// no-store matters: without an explicit Cache-Control, browsers fall back to
// heuristic caching and can serve a stale /api/content for ages — which looks
// exactly like "Studio saves aren't showing up on the site".
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store, must-revalidate',
    },
  });

const fail = (msg, status = 400) => json({ error: msg }, status);

// ── Crypto ───────────────────────────────────────────────────────────────────
async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// base64url helpers — no +/=/ chars so tokens are always safe in HTTP headers
function b64url(u8) {
  return btoa(String.fromCharCode(...u8))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}
function b64dec(s) {
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  return atob(t + '='.repeat((4 - t.length % 4) % 4));
}

async function hmacSign(secret, msg) {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return b64url(new Uint8Array(sig));
}

async function makeToken(secret) {
  const enc = s => b64url(new TextEncoder().encode(s));
  const h = enc(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = enc(JSON.stringify({
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 86400,
  }));
  return `${h}.${p}.${await hmacSign(secret, `${h}.${p}`)}`;
}

async function verifyToken(token, secret) {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [h, p, sig] = parts;
  if (sig !== await hmacSign(secret, `${h}.${p}`)) return false;
  try {
    const payload = JSON.parse(b64dec(p));
    return payload.exp > Math.floor(Date.now() / 1000);
  } catch { return false; }
}

async function isAuthed(request, env) {
  const header = request.headers.get('Authorization') || '';
  const token = header.replace(/^Bearer\s+/, '');
  const secret = await env.KV.get('jwt_secret');
  return verifyToken(token, secret);
}

// ── Auth ─────────────────────────────────────────────────────────────────────
async function handleAuth(request, env) {
  let body;
  try { body = await request.json(); } catch { return fail('Invalid JSON'); }
  const { password } = body;
  if (!password) return fail('Password required');
  const [stored, salt] = await Promise.all([
    env.KV.get('password_hash'),
    env.KV.get('password_salt'),
  ]);
  if (!stored || !salt) return fail('Admin not configured', 500);
  const hash = await sha256(password + salt);
  if (hash !== stored) return fail('Invalid password', 401);
  const secret = await env.KV.get('jwt_secret');
  return json({ token: await makeToken(secret) });
}

async function handleChangePassword(request, env) {
  let body;
  try { body = await request.json(); } catch { return fail('Invalid JSON'); }
  const { newPassword } = body;
  if (!newPassword || newPassword.length < 6) return fail('Password must be at least 6 characters');
  const salt = await env.KV.get('password_salt');
  const hash = await sha256(newPassword + salt);
  await env.KV.put('password_hash', hash);
  return json({ ok: true });
}

// ── Content ───────────────────────────────────────────────────────────────────
// Stored in D1, not KV. KV is eventually consistent and its reads carry a
// 60-second minimum edge cache, so a Studio save could take up to a minute to
// appear on the site. D1 is strongly consistent — the next request sees it.
// KV is still written as a backup, and still read as a fallback, so this
// survives the table not existing yet and can be rolled back safely.
async function readContent(env) {
  try {
    const row = await env.DB.prepare(
      `SELECT json FROM site_content WHERE id='main'`
    ).first();
    if (row && row.json) return JSON.parse(row.json);
  } catch (e) {
    console.error('content read from D1 failed, falling back to KV', e);
  }
  return (await env.KV.get('site_content', 'json')) || null;
}

async function handleGetContent(env) {
  return json({ data: await readContent(env) });
}

// ── The homepage, with the lines saved in Studio already in it ───────────────
// brand.js puts the saved lines on the page too, but only once scripts run. Google can wait for that;
// WhatsApp, Instagram and Facebook never run scripts, so the title and description they show have to be
// in the HTML. Route: kamaljewellers.shop/ (the homepage only). Whatever goes wrong here, the page
// itself still goes out as it is.
const FIXED_LABELS = /^(title|meta|a|button|label|span|legend)$/;   // never blank: an empty field keeps the page's own words
function putLine(el, brand) {
  let v = brand, inList = false;
  for (const k of el.getAttribute('data-t').split('.')) { if (v == null) break; inList = inList || Array.isArray(v); v = v[k]; }
  if (v === undefined && inList) return void el.remove();            // a line taken off the list in Studio
  if (typeof v !== 'string' || (!v.trim() && FIXED_LABELS.test(el.tagName))) return;
  if (el.tagName === 'meta') el.setAttribute('content', v);
  else if (el.tagName === 'input') el.setAttribute('value', v);
  else el.setInnerContent(v);                                        // escaped: it is text, never markup
}
async function handleHome(request, env) {
  const headers = new Headers(request.headers);                      // the host only knows if the file changed, not if the words did
  headers.delete('if-none-match'); headers.delete('if-modified-since');
  const saved = Promise.race([readContent(env), new Promise(r => setTimeout(r, 800, null))]).catch(() => null);
  const page = await fetch(new Request(request, { headers }));
  if (page.status !== 200 || !/text\/html/.test(page.headers.get('content-type') || '')) return page;
  const brand = ((await saved) || {}).brand;
  if (!brand || typeof brand !== 'object') return page;
  const out = new Response(page.body, page);
  out.headers.delete('etag'); out.headers.delete('last-modified');
  out.headers.set('cache-control', 'public, max-age=0, must-revalidate');
  return new HTMLRewriter().on('[data-t]', { element: el => putLine(el, brand) }).transform(out);
}
async function handleSaveContent(request, env) {
  let body;
  try { body = await request.json(); } catch { return fail('Invalid JSON'); }
  const payload = JSON.stringify(body.data);

  let savedToD1 = false;
  try {
    await env.DB.prepare(
      `INSERT INTO site_content (id,json,updated_at) VALUES ('main',?,?)
       ON CONFLICT(id) DO UPDATE SET json=excluded.json, updated_at=excluded.updated_at`
    ).bind(payload, new Date().toISOString()).run();
    savedToD1 = true;
  } catch (e) {
    console.error('content write to D1 failed', e);
  }

  // Backup copy. If D1 failed outright this is the only copy, so surface that.
  try {
    await env.KV.put('site_content', payload);
  } catch (e) {
    if (!savedToD1) return fail('Could not save: ' + e.message, 500);
  }

  return json({ ok: true, store: savedToD1 ? 'd1' : 'kv' });
}

// ── Lead notifications (Karamkaro) ───────────────────────────────
// Kept in its own KV key, NOT in site_content — that blob is served publicly
// from GET /api/content, so an API key stored there would be world-readable.
async function handleGetNotify(env) {
  const cfg = await env.KV.get('notify_config', 'json');
  return json({ data: cfg || { enabled: false, url: '', apiKey: '' } });
}

async function handleSaveNotify(request, env) {
  let body;
  try { body = await request.json(); } catch { return fail('Invalid JSON'); }
  const { enabled, url, apiKey } = body.data || {};
  if (enabled) {
    try {
      const target = new URL(url);
      if (target.protocol !== 'https:' || target.username || target.password) return fail('Use an HTTPS receiving URL without embedded credentials');
    } catch { return fail('A valid Karamkaro receiving URL is required'); }
    if (!String(apiKey || '').trim()) return fail('A connection token is required');
  }
  await env.KV.put('notify_config', JSON.stringify({
    enabled: !!enabled,
    url: String(url || '').trim(),
    apiKey: String(apiKey || '').trim(),
  }));
  return json({ ok: true });
}

async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// The lead is stored before delivery; connection failures never discard it.
// Every request carries the bearer token as before, plus two headers Karamkaro may use:
//   Idempotency-Key     the lead ID: a repeat is the same lead, never a second card
//   X-Kamal-Signature   t=<unix seconds>,v1=<hex HMAC-SHA256(token, "<t>.<raw body>")>
//                       proves the body wasn't altered and lets the receiver refuse replays
// See ERP-INTEGRATION.md for the full contract.
async function sendKaramkaro(env, event, cfg) {
  try {
    cfg = cfg || await env.KV.get('notify_config', 'json');
    if (!cfg || !cfg.enabled) return { ok: false, reason: 'disabled' };
    if (!cfg.url || !cfg.apiKey) return { ok: false, reason: 'not configured' };
    const body = JSON.stringify({ source: 'kamal-jewellers', ...event });
    const t = Math.floor(Date.now() / 1000);
    const headers = {
      'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.apiKey,
      'X-Kamal-Signature': `t=${t},v1=${await hmacHex(cfg.apiKey, t + '.' + body)}`,
    };
    if (event.lead && event.lead.id) headers['Idempotency-Key'] = event.lead.id;
    const res = await fetch(cfg.url, {
      // 'manual', not 'error': Workers throw on 'error'. A redirect then fails res.ok below, which is what we want.
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), headers, body,
    });
    if (!res.ok) console.error('Karamkaro delivery failed', res.status);
    return { ok: res.ok, status: res.status };
  } catch {
    console.error('Karamkaro delivery failed');
    return { ok: false, reason: 'connection failed' };
  }
}

// Leads go out in the richer version-2 shape (kind, items, business, context, phone_e164).
// A Karamkaro that refuses unknown fields answers 400/422; the same lead then goes again in the
// exact version-1 shape it has always accepted, and for a day every lead goes as version 1.
// Nothing is lost while the app catches up.
const COMPAT_KEY = 'karamkaro_compat';
const V1_FIELDS = ['id', 'created_at', 'name', 'phone', 'email', 'interest', 'message', 'status', 'piece'];
function basicEvent(event) {
  if (!event.lead) return event;
  const lead = {};
  for (const k of V1_FIELDS) if (event.lead[k] !== undefined) lead[k] = event.lead[k];
  return { type: event.type, lead };
}

async function sendLead(env, event, cfg) {
  if (event.version !== 2) return sendKaramkaro(env, event, cfg);
  let compat = null;
  try { compat = await env.KV.get(COMPAT_KEY); } catch {}
  if (compat === 'v1') return { ...(await sendKaramkaro(env, basicEvent(event), cfg)), basic: true };
  const r = await sendKaramkaro(env, event, cfg);
  if (r.status !== 400 && r.status !== 422) return r;
  const r1 = await sendKaramkaro(env, basicEvent(event), cfg);
  if (r1.ok) { try { await env.KV.put(COMPAT_KEY, 'v1', { expirationTtl: 86400 }); } catch {} }
  return { ...r1, basic: true };
}

// A lead that doesn't reach Karamkaro waits in KV and is sent again every 10 minutes for a week.
// Same lead ID, so the receiver never makes a second card. It survives a restart on either side.
const UNSENT = 'karamkaro_unsent:';
const UNSENT_TTL = 7 * 86400;
const WONT_ACCEPT = new Set([400, 409, 413]);   // sending the same thing again can't help

function erpStatus(r) {
  if (r.ok) return 'sent';
  if (r.reason === 'disabled' || r.reason === 'not configured') return 'off';
  if (WONT_ACCEPT.has(r.status)) return 'refused';
  return 'waiting';
}
const erpError = r => (r.ok ? null : r.reason || ('HTTP ' + r.status));

async function deliverLead(env, event) {
  const r = await sendLead(env, event);
  const status = erpStatus(r);
  await setErpStatus(env, event.lead.id, status, erpError(r));
  if (status !== 'waiting') return r;
  // The lead is already safe in the database; a failed queue write must not fail the visitor's form.
  try { await env.KV.put(UNSENT + event.lead.id, JSON.stringify(event), { expirationTtl: UNSENT_TTL }); }
  catch { console.error('Karamkaro retry could not be queued'); }
  return r;
}

async function retryUnsent(env) {
  const { keys } = await env.KV.list({ prefix: UNSENT, limit: 50 });
  for (const { name } of keys) {
    const event = await env.KV.get(name, 'json');
    if (!event) continue;
    const r = await sendLead(env, event);
    if (r.ok || WONT_ACCEPT.has(r.status)) {
      await env.KV.delete(name);
      if (event.lead) await setErpStatus(env, event.lead.id, erpStatus(r), erpError(r));
    }
  }
}

// ── Lead details: kind, reference, items, context and Karamkaro delivery status ──
// A side table keyed by the enquiry ID, so the original enquiries table (and the old admin that
// reads it) is untouched. It is created on first use if schema.sql hasn't been run; every write
// here is best effort, so a missing table can never cost a lead.
const DETAILS_DDL = `CREATE TABLE IF NOT EXISTS lead_details (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, ref TEXT, json TEXT,
  erp_status TEXT, erp_attempts INTEGER NOT NULL DEFAULT 0, erp_error TEXT, erp_at TEXT)`;

async function ensureDetails(env) {
  try { await env.DB.prepare(DETAILS_DDL).run(); return true; } catch (e) { console.error('lead_details', e); return false; }
}

async function saveDetails(env, id, kind, ref, extra) {
  const write = () => env.DB.prepare(
    'INSERT OR REPLACE INTO lead_details (id,kind,ref,json) VALUES (?,?,?,?)'
  ).bind(id, kind, ref, JSON.stringify(extra)).run();
  try { await write(); }
  catch { if (await ensureDetails(env)) { try { await write(); } catch (e) { console.error('lead_details write', e); } } }
}

async function setErpStatus(env, id, status, error) {
  try {
    await env.DB.prepare(
      'UPDATE lead_details SET erp_status=?, erp_error=?, erp_at=?, erp_attempts=erp_attempts+1 WHERE id=?'
    ).bind(status, error || null, new Date().toISOString(), id).run();
  } catch (e) { console.error('lead_details status', e); }
}

// ── Latest designs from Karamkaro ───────────────────────────────
// The homepage's "Latest designs" and "Our ranges" come from the app (Karamkaro → Settings →
// Shop & tax → Website: latest designs), read with the same URL and token as the leads, server to
// server. Marketing only: a variety, a public reference and a photo; never a price.
// The last good copy is kept in KV, so the section keeps showing when the app is slow or down;
// it is refreshed at most every 10 minutes, in the background after it is served.
const FEED_KEY = 'karamkaro_feed';
const FEED_FRESH_MS = 10 * 60 * 1000;

function appLinks(cfg) {
  try {
    const u = new URL(cfg.url);
    if (!/\/api\/public\/website-leads\/[A-Za-z0-9_-]+$/.test(u.pathname)) return null;
    return { origin: u.origin, feed: u.origin + u.pathname.replace('/website-leads/', '/website-feed/') };
  } catch { return null; }
}

async function refreshFeed(env) {
  const cfg = await env.KV.get('notify_config', 'json');
  const links = cfg && cfg.enabled && cfg.apiKey ? appLinks(cfg) : null;
  if (!links) return null;
  const res = await fetch(links.feed, {
    redirect: 'manual', signal: AbortSignal.timeout(10000),
    headers: { Authorization: 'Bearer ' + cfg.apiKey, Accept: 'application/json' },
  });
  if (!res.ok) { console.error('Karamkaro feed failed', res.status); return null; }
  const data = await res.json();
  // Photos go through this Worker (/api/feed/photo/…), so the edge caches them and the app is asked once a week.
  for (const s of data.sections || []) for (const it of s.items || []) {
    const m = /^\/api\/public\/product-photo\/([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\/photo\.jpg$/.exec(it.photo || '');
    it.photo = m ? '/api/feed/photo/' + m[1] : '';
  }
  const kept = { at: Date.now(), data };
  await env.KV.put(FEED_KEY, JSON.stringify(kept));
  return kept;
}

async function handleGetFeed(env, ctx) {
  const cached = await env.KV.get(FEED_KEY, 'json');
  if (!cached) {
    const fresh = await refreshFeed(env).catch(() => null);
    return json(fresh ? fresh.data : { enabled: false });
  }
  if (Date.now() - cached.at > FEED_FRESH_MS && ctx && ctx.waitUntil) ctx.waitUntil(refreshFeed(env).catch(() => null));
  return json(cached.data);
}

async function handleFeedPhoto(ticket, request, env, ctx) {
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(ticket) || ticket.length > 600) return fail('Not found', 404);
  const cache = caches.default;
  const key = new Request(new URL('/api/feed/photo/' + ticket, request.url).toString(), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  const cfg = await env.KV.get('notify_config', 'json');
  const links = cfg ? appLinks(cfg) : null;
  if (!links) return fail('Not found', 404);
  const res = await fetch(`${links.origin}/api/public/product-photo/${ticket}/photo.jpg`, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
  if (!res.ok || !/^image\//.test(res.headers.get('Content-Type') || '')) return fail('Not found', 404);
  const out = new Response(res.body, { headers: {
    'Content-Type': res.headers.get('Content-Type'), 'Cache-Control': 'public, max-age=604800, immutable',
    'X-Content-Type-Options': 'nosniff', ...CORS } });
  if (ctx && ctx.waitUntil) ctx.waitUntil(cache.put(key, out.clone()));
  return out;
}

async function handleTestNotify(env) {
  const r = await sendKaramkaro(env, { type: 'connection.test' });
  return r.ok ? json({ ok: true }) : fail('Could not send: ' + (r.reason || ('HTTP ' + r.status)), 400);
}

// ── Analytics ─────────────────────────────────────────────────────────────────
// Location comes from request.cf, which Cloudflare fills in on every request at
// no cost — so there's no permission prompt, no lat/long, and no gap in the
// data from people who decline. City-level is all this needs to answer
// "where are my customers?".
async function handleTrack(request, env, ctx) {
  let body;
  try { body = await request.json(); } catch { return json({ ok: true }); } // never argue with a beacon
  const { type, label, path, session, device } = body || {};
  if (type !== 'view' && type !== 'tap') return json({ ok: true });

  const cf = request.cf || {};
  const row = env.DB.prepare(
    `INSERT INTO events (id,created_at,type,label,path,session,city,region,country,device)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  ).bind(
    crypto.randomUUID(),
    new Date().toISOString(),
    type,
    String(label || '').slice(0, 120) || null,
    String(path || '').slice(0, 120) || null,
    String(session || '').slice(0, 40) || null,
    cf.city || null,
    cf.region || null,
    cf.country || null,
    device === 'mobile' ? 'mobile' : 'desktop'
  ).run();

  // Don't make the visitor's browser wait on our bookkeeping
  if (ctx && ctx.waitUntil) ctx.waitUntil(row.catch(e => console.error('track', e)));
  else await row.catch(e => console.error('track', e));

  return json({ ok: true });
}

// ── Taste: what people like in the catalogue (Studio → Taste) ─────────────────
// catalogue.js notes, without a name or number: which samples a visit was shown (shown:<variety>:<ids>), which
// it liked (like:/unlike:<variety>:<id>), its three answers (taste:<question>=<answer>) and where it went on to
// (exit:<place>:<variety>). Counted per visit, so ten taps by one person are one opinion.
const TASTE = `(label LIKE 'shown:%' OR label LIKE 'like:%' OR label LIKE 'unlike:%' OR label LIKE 'taste:%' OR label LIKE 'exit:%')`;
function tasteReport(rows) {
  const visits = new Map(), designs = new Map(), types = new Map(), answers = { who: {}, occasion: {}, when: {} }, cities = new Map();
  const people = { came: 0, saw: 0, liked: 0, answered: 0, whatsapp: 0, instagram: 0, wholesale: 0, number: 0 };
  for (const e of rows) {
    if (!visits.has(e.session)) visits.set(e.session, { shown: new Set(), liked: new Set(), said: {}, out: new Set(), city: e.city });
    const v = visits.get(e.session), [kind, a = '', b = ''] = String(e.label || '').split(':');
    if (kind === 'shown') b.split(',').filter(Boolean).forEach(id => v.shown.add(a + ':' + id));
    else if (kind === 'like') { v.liked.add(a + ':' + b); v.shown.add(a + ':' + b); }
    else if (kind === 'unlike') v.liked.delete(a + ':' + b);
    else if (kind === 'taste') { const [q, s] = a.split('='); if (answers[q] && s) v.said[q] = s; }
    else if (kind === 'exit') v.out.add(a);
  }
  const bump = (m, k, f) => { const o = m.get(k) || { shown: 0, liked: 0 }; o[f]++; m.set(k, o); };
  for (const v of visits.values()) {
    people.came++; if (v.shown.size) people.saw++; if (v.liked.size) people.liked++; if (Object.keys(v.said).length) people.answered++;
    for (const k of ['whatsapp', 'instagram', 'wholesale', 'number']) if (v.out.has(k)) people[k]++;
    v.shown.forEach(k => bump(designs, k, 'shown')); v.liked.forEach(k => bump(designs, k, 'liked'));
    const of = s => new Set([...s].map(k => k.slice(0, k.indexOf(':'))));
    of(v.shown).forEach(t => bump(types, t, 'shown')); of(v.liked).forEach(t => { bump(types, t, 'liked'); if (v.city) cities.set(v.city + '|' + t, (cities.get(v.city + '|' + t) || 0) + 1); });
    for (const q in v.said) answers[q][v.said[q]] = (answers[q][v.said[q]] || 0) + 1;
  }
  const list = m => [...m].map(([k, o]) => { const i = k.indexOf(':'); return i < 0 ? { type: k, ...o } : { type: k.slice(0, i), id: k.slice(i + 1), ...o }; }).sort((x, y) => y.liked - x.liked || y.shown - x.shown);
  return { people, designs: list(designs).slice(0, 300), types: list(types), answers, cities: [...cities].map(([k, n]) => ({ city: k.split('|')[0], type: k.split('|')[1], n })).sort((x, y) => y.n - x.n).slice(0, 12) };
}
async function handleTaste(request, env) {
  const days = Math.min(365, Math.max(1, parseInt(new URL(request.url).searchParams.get('days') || '30', 10) || 30));
  const { results } = await env.DB.prepare(
    `SELECT session, label, city FROM events WHERE created_at >= ? AND ((type='tap' AND ${TASTE}) OR (type='view' AND path LIKE '/catalogue%')) ORDER BY created_at LIMIT 50000`
  ).bind(new Date(Date.now() - days * 864e5).toISOString()).all();
  return json({ days, ...tasteReport(results || []) });
}

async function handleStats(request, env) {
  const url = new URL(request.url);
  const days = Math.min(365, Math.max(1, parseInt(url.searchParams.get('days') || '30', 10)));
  const since = new Date(Date.now() - days * 864e5).toISOString();

  const q = (sql, ...binds) => env.DB.prepare(sql).bind(...binds).all();

  const [totals, daily, taps, collections, cities, devices] = await Promise.all([
    q(`SELECT COUNT(*) AS views, COUNT(DISTINCT session) AS visitors
        FROM events WHERE type='view' AND created_at >= ?`, since),
    q(`SELECT substr(created_at,1,10) AS day,
              COUNT(*) AS views,
              COUNT(DISTINCT session) AS visitors
        FROM events WHERE type='view' AND created_at >= ?
        GROUP BY day ORDER BY day`, since),
    q(`SELECT label, COUNT(*) AS n FROM events
        WHERE type='tap' AND label IS NOT NULL AND NOT ${TASTE} AND created_at >= ?
        GROUP BY label ORDER BY n DESC LIMIT 12`, since),
    q(`SELECT label, COUNT(*) AS n FROM events
        WHERE type='tap' AND label LIKE 'collection:%' AND created_at >= ?
        GROUP BY label ORDER BY n DESC LIMIT 12`, since),
    q(`SELECT COALESCE(city,'Unknown') AS city, COALESCE(region,'') AS region,
              COUNT(DISTINCT session) AS n
        FROM events WHERE created_at >= ?
        GROUP BY city, region ORDER BY n DESC LIMIT 12`, since),
    q(`SELECT COALESCE(device,'desktop') AS device, COUNT(DISTINCT session) AS n
        FROM events WHERE created_at >= ? GROUP BY device`, since),
  ]);

  return json({
    days,
    totals: totals.results[0] || { views: 0, visitors: 0 },
    daily: daily.results,
    taps: taps.results,
    collections: collections.results,
    cities: cities.results,
    devices: devices.results,
  });
}

// ── Enquiries ─────────────────────────────────────────────────────────────────
// What a lead is, so Karamkaro can file it: a general enquiry, the welcome popup, a question about
// one latest design, a reservation of sale pieces, a wholesale (shop) buyer, or someone who joined the
// launch list for the online shop.
const KINDS = new Set(['enquiry', 'popup', 'piece', 'reservation', 'wholesale', 'waitlist']);

// The online shop stays behind a "launching soon" cover until Studio says otherwise
// (site content: launch.shopOpen). Until then the pages don't offer the bag, and this refuses
// reservations too, so an old open tab can't send one.
const shopIsOpen = content => !!(content && content.launch && content.launch.shopOpen === true);
const MAX_LINES = 20, MAX_QTY = 50;
const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// One customer, one number: Karamkaro can match repeat buyers however they typed it.
// Indian mobiles (10 digits from 6–9, with or without 0 / 91 in front) get +91; anything written
// with + or 00 keeps its own country code; anything else is left for a person to read.
function phoneE164(phone) {
  const s = String(phone || '').trim(), d = s.replace(/\D/g, '');
  if (s.startsWith('+')) return d.length >= 8 && d.length <= 15 ? '+' + d : null;
  if (d.startsWith('00')) return d.length >= 10 && d.length <= 17 ? '+' + d.slice(2) : null;
  if (d.length === 10 && /^[6-9]/.test(d)) return '+91' + d;
  if (d.length === 11 && /^0[6-9]/.test(d)) return '+91' + d.slice(1);
  if (d.length === 12 && /^91[6-9]/.test(d)) return '+' + d;
  return null;
}

// Where the lead came from. Only travels with a form the visitor chose to send; the referrer is
// cut to its host, the city is the one Cloudflare already attaches (no IP is kept).
function leadContext(raw, request) {
  const c = {};
  if (raw && typeof raw === 'object') {
    for (const k of ['page', 'landing']) { const v = clip(raw[k], 200); if (v.startsWith('/')) c[k] = v; }
    try { const r = clip(raw.referrer, 400); if (r) c.referrer = new URL(r).hostname; } catch {}
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) { const v = clip(raw[k], 100); if (v) c[k] = v; }
    if (raw.device === 'mobile' || raw.device === 'desktop') c.device = raw.device;
  }
  const cf = request.cf || {};
  for (const k of ['city', 'region', 'country']) if (cf[k]) c[k] = String(cf[k]);
  return Object.keys(c).length ? c : null;
}

// Prices come from the saved sale items, never from the visitor's browser: a reservation that
// reaches Karamkaro says what the shop is actually charging. Hidden or sold-out pieces drop out;
// quantities are capped at what's in stock.
function priceLines(content, wanted) {
  const byId = new Map(((content && content.saleItems) || []).filter(i => i && i.id).map(i => [String(i.id), i]));
  const qtyById = new Map();
  for (const w of wanted) {
    if (!w || typeof w !== 'object') continue;
    const id = String(w.id || '').slice(0, 80), q = Math.max(1, Math.min(MAX_QTY, parseInt(w.qty, 10) || 1));
    if (id) qtyById.set(id, (qtyById.get(id) || 0) + q);
  }
  const lines = [], dropped = [];
  for (const [id, want] of qtyById) {
    const it = byId.get(id), stock = Math.floor(Number(it && it.stock) || 0);
    if (!it || it.active === false || stock <= 0) { dropped.push(id); continue; }
    const mrp = Math.round(Number(it.originalPrice) || 0);
    const price = Math.round(mrp * (1 - (Number(it.discountPct) || 0) / 100));
    const qty = Math.min(want, stock);
    lines.push({ id, sku: it.sku || null, name: it.name || 'Sale piece', qty, unit_price: price, mrp, line_total: price * qty });
  }
  return {
    lines, dropped,
    count: lines.reduce((s, l) => s + l.qty, 0),
    total: lines.reduce((s, l) => s + l.line_total, 0),
  };
}

function leadEvent(row, kind, ref, extra) {
  const lead = {
    id: row.id, created_at: row.created_at, name: row.name, phone: row.phone, email: row.email || null,
    interest: row.interest || null, message: row.message, status: 'new',
    ...(extra.piece ? { piece: extra.piece } : {}),
    kind, ref, phone_e164: phoneE164(row.phone),
    ...(extra.order ? { items: extra.order.lines, total: extra.order.total, currency: 'INR', preference: extra.order.preference } : {}),
    ...(extra.business ? { business: extra.business } : {}),
    ...(extra.context ? { context: extra.context } : {}),
  };
  return { type: 'lead.created', version: 2, lead };
}

async function handleSubmitEnquiry(request, env, ctx) {
  let body;
  try { body = await request.json(); } catch { return fail('Invalid JSON'); }
  body = body && typeof body === 'object' ? body : {};
  const name = clip(body.name, 120);
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  let message = clip(body.message, 4000), interest = clip(body.interest, 200);
  // From "Ask about this design": the piece's public reference, so the app shows which piece.
  const pieceRef = typeof body.piece?.ref === 'string' && /^KJ-[0-9A-F]{6}$/.test(body.piece.ref) ? body.piece.ref : '';
  const kind = KINDS.has(body.kind) ? body.kind
    : pieceRef ? 'piece' : /^Welcome popup/.test(interest) ? 'popup' : 'enquiry';
  const composed = kind === 'reservation' || kind === 'wholesale';   // the message is written here
  if (kind === 'waitlist') {   // name and number are the whole point; no message needed
    interest = interest || 'Launch list';
    message = message || 'Wants to hear when the online shop opens';
  }
  // The pages send the customer's own words as `note` and a readable summary as `message`, so a Worker
  // older than this one still stores a complete lead. This one rebuilds the summary from saved prices.
  if (composed && typeof body.note === 'string') message = clip(body.note, 4000);
  if (!name || !phone || (!message && !composed)) return fail('Name, phone and message are required');
  if (phone.length > 40 || !/^\+?[0-9 ().-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, ''))) {
    return fail('Enter a valid phone number with 7 to 15 digits');
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const ref = (kind === 'reservation' ? 'R-' : 'L-') + id.replace(/-/g, '').slice(0, 6).toUpperCase();
  const extra = { context: leadContext(body.context, request) };
  if (pieceRef) extra.piece = { ref: pieceRef };

  if (kind === 'reservation') {
    const wanted = Array.isArray(body.items) ? body.items.slice(0, MAX_LINES) : [];
    if (!wanted.length) return fail('Choose at least one piece to reserve');
    const content = await readContent(env);
    if (!shopIsOpen(content)) return json({ error: 'The online shop opens soon', closed: true }, 403);
    const order = priceLines(content, wanted);
    if (!order.lines.length) return json({ error: 'These pieces are no longer available', dropped: order.dropped }, 409);
    order.preference = body.preference === 'delivery' ? 'delivery' : 'collect';
    extra.order = order;
    message = [
      `Reservation ${ref}`,
      ...order.lines.map(l => `${l.qty} × ${l.name}${l.sku ? ` [${l.sku}]` : ''} @ ${inr(l.unit_price)} = ${inr(l.line_total)}`),
      `Total ${inr(order.total)} · ${order.count} piece${order.count === 1 ? '' : 's'}`,
      order.preference === 'delivery' ? 'Wants to ask about delivery' : 'Will collect from the shop',
      ...(order.dropped.length ? [`${order.dropped.length} piece(s) in their bag were no longer available`] : []),
      ...(message ? ['Note: ' + message] : []),
    ].join('\n');
    interest = `Reservation · ${order.count} piece${order.count === 1 ? '' : 's'}`;
  }

  if (kind === 'wholesale') {
    const b = body.business && typeof body.business === 'object' ? body.business : {};
    const gst = clip(b.gst, 20).toUpperCase().replace(/\s/g, '');
    const business = { name: clip(b.name, 120) || null, city: clip(b.city, 80) || null,
      gst: GSTIN.test(gst) ? gst : null, volume: clip(b.volume, 160) || null };
    extra.business = business;
    message = [
      'Wholesale enquiry',
      business.name && `Business: ${business.name}`,
      business.city && `City: ${business.city}`,
      business.gst && `GSTIN: ${business.gst}`,
      business.volume && `Quantity: ${business.volume}`,
      message && `Message: ${message}`,
    ].filter(Boolean).join('\n');
    interest = interest || ('Wholesale' + (business.name ? ' · ' + business.name : ''));
  }

  await env.DB.prepare(
    'INSERT INTO enquiries (id,created_at,name,phone,email,interest,message) VALUES (?,?,?,?,?,?,?)'
  ).bind(id, now, name, phone, null, interest || null, message).run();
  await saveDetails(env, id, kind, ref, {
    ...(extra.order ? { items: extra.order.lines, total: extra.order.total, preference: extra.order.preference } : {}),
    ...(extra.business ? { business: extra.business } : {}),
    ...(extra.piece ? { piece: extra.piece } : {}),
    ...(extra.context ? { context: extra.context } : {}),
  });

  // Alert after the row is safely stored, and outside the response path so the
  // visitor's form never waits on (or fails because of) the notification.
  const event = leadEvent({ id, created_at: now, name, phone, email: null, interest, message }, kind, ref, extra);
  if (ctx && ctx.waitUntil) ctx.waitUntil(deliverLead(env, event));
  else await deliverLead(env, event);

  return json({ ok: true, id, ref,
    ...(extra.order ? { items: extra.order.lines, total: extra.order.total, dropped: extra.order.dropped } : {}) });
}

function withDetails(r) {
  let details = null;
  try { details = r.details ? JSON.parse(r.details) : null; } catch {}
  return { ...r, details };
}

async function handleListEnquiries(env) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT e.*, d.kind, d.ref, d.json AS details, d.erp_status, d.erp_error, d.erp_at
         FROM enquiries e LEFT JOIN lead_details d ON d.id = e.id
        ORDER BY e.created_at DESC`
    ).all();
    return json({ data: results.map(withDetails) });
  } catch (e) {
    // lead_details not created yet: the plain list, exactly as before.
    const { results } = await env.DB.prepare('SELECT * FROM enquiries ORDER BY created_at DESC').all();
    return json({ data: results });
  }
}

// Studio → Settings → "Send older leads to Karamkaro". Sends, newest first, every lead from the
// last `days` days that Karamkaro hasn't confirmed, 15 per call (the Worker may make 50 outside
// requests per call; a lead can take two). Same lead IDs, so anything Karamkaro already has is
// recognised, not duplicated. Studio calls again with `before` until `next` comes back null.
const BACKFILL_BATCH = 15;
async function handleBackfill(request, env) {
  let body = {};
  try { body = await request.json(); } catch {}
  const cfg = await env.KV.get('notify_config', 'json');
  if (!cfg || !cfg.enabled || !cfg.url || !cfg.apiKey) return fail('Turn on the Karamkaro connection first');
  const days = Math.min(365, Math.max(1, parseInt(body.days, 10) || 90));
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const before = typeof body.before === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(body.before) ? body.before : '9999';
  await ensureDetails(env);
  const { results } = await env.DB.prepare(
    `SELECT e.*, d.kind, d.ref, d.json AS details, d.erp_status
       FROM enquiries e LEFT JOIN lead_details d ON d.id = e.id
      WHERE e.created_at >= ? AND e.created_at < ? AND COALESCE(d.erp_status,'') != 'sent'
      ORDER BY e.created_at DESC LIMIT ?`
  ).bind(since, before, BACKFILL_BATCH).all();

  const tally = { sent: 0, waiting: 0, refused: 0 };
  for (const raw of results) {
    const r = withDetails(raw), d = r.details || {};
    const kind = KINDS.has(r.kind) ? r.kind : /^Welcome popup/.test(r.interest || '') ? 'popup' : 'enquiry';
    const ref = r.ref || ('L-' + String(r.id).replace(/-/g, '').slice(0, 6).toUpperCase());
    if (!r.kind) await saveDetails(env, r.id, kind, ref, {});
    const extra = { piece: d.piece, business: d.business, context: d.context,
      order: d.items ? { lines: d.items, total: d.total, preference: d.preference } : null };
    const event = leadEvent(r, kind, ref, extra);
    if (r.status && r.status !== 'new') event.lead.website_status = r.status;   // e.g. already handled in Studio
    const res = await sendLead(env, event, cfg);
    const status = erpStatus(res);
    await setErpStatus(env, r.id, status, erpError(res));
    tally[status] = (tally[status] || 0) + 1;
  }
  const next = results.length === BACKFILL_BATCH ? results[results.length - 1].created_at : null;
  return json({ ok: true, processed: results.length, ...tally, next });
}

async function handleUpdateEnquiry(id, request, env) {
  let body;
  try { body = await request.json(); } catch { return fail('Invalid JSON'); }
  const { status } = body;
  await env.DB.prepare('UPDATE enquiries SET status=? WHERE id=?').bind(status, id).run();
  return json({ ok: true });
}

async function handleDeleteEnquiry(id, env) {
  await env.DB.prepare('DELETE FROM enquiries WHERE id=?').bind(id).run();
  try { await env.DB.prepare('DELETE FROM lead_details WHERE id=?').bind(id).run(); } catch {}
  return json({ ok: true });
}

// ── Photos (R2) ───────────────────────────────────────────────────────────────
async function handleUploadPhoto(request, env) {
  if (!env.PHOTOS) return fail('Photo storage not yet enabled — enable R2 in Cloudflare dashboard', 503);
  let form;
  try { form = await request.formData(); } catch { return fail('Invalid form data'); }
  const file = form.get('file');
  const collection = (form.get('collection') || 'general').replace(/[^a-z0-9-]/gi, '');
  if (!file) return fail('No file provided');
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const key = `${collection}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  await env.PHOTOS.put(key, file.stream(), {
    httpMetadata: { contentType: file.type || 'image/jpeg' },
  });
  return json({ ok: true, key, url: `/photos/${key}` });
}

async function handleDeletePhoto(key, env) {
  if (!env.PHOTOS) return fail('Photo storage not yet enabled', 503);
  await env.PHOTOS.delete(decodeURIComponent(key));
  return json({ ok: true });
}

async function handleServePhoto(key, request, env) {
  if (!env.PHOTOS) return new Response('Photo storage not yet enabled', { status: 503 });
  key = decodeURIComponent(key);
  const head = request.method === 'HEAD';
  // R2 handles the byte read. Resolve a single HTTP range against the object size
  // first so we can return the correct Content-Range and reject an invalid offset.
  const match = !head && !request.headers.has('If-Range')
    && /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('Range') || '');
  let range;
  if (match && (match[1] || match[2])) {
    const meta = await env.PHOTOS.head(key);
    if (!meta) return new Response('Not found', { status: 404 });
    const start = match[1] ? Number(match[1]) : Math.max(0, meta.size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(Number(match[2]), meta.size - 1) : meta.size - 1;
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + meta.size } });
    range = { offset: start, length: end - start + 1 };
  }
  const obj = head ? await env.PHOTOS.head(key) : await env.PHOTOS.get(key, range ? { range } : undefined);
  if (!obj) return new Response('Not found', { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Length', String(range?.length ?? obj.size));
  if (range) headers.set('Content-Range', 'bytes ' + range.offset + '-' + (range.offset + range.length - 1) + '/' + obj.size);
  return new Response(head ? null : obj.body, { headers, status: range ? 206 : 200 });
}

// ── Router ────────────────────────────────────────────────────────────────────
export default {
  scheduled(_event, env, ctx) { ctx.waitUntil(retryUnsent(env)); ctx.waitUntil(refreshFeed(env).catch(() => null)); },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === 'OPTIONS') return new Response(null, { headers: CORS });

    if (path === '/') {
      if (method !== 'GET') return fetch(request);
      if (ctx.passThroughOnException) ctx.passThroughOnException();
      try { return await handleHome(request, env); } catch (e) { console.error('homepage lines failed', e); return fetch(request); }
    }

    // Photo serving (public, bypasses auth)
    if (path.startsWith('/photos/')) {
      return handleServePhoto(path.slice('/photos/'.length), request, env);
    }

    try {
      // Public endpoints
      if (path === '/api/auth'    && method === 'POST') return handleAuth(request, env);
      if (path === '/api/content' && method === 'GET')  return handleGetContent(env);
      if (path === '/api/enquiries' && method === 'POST') return handleSubmitEnquiry(request, env, ctx);
      if (path === '/api/track'     && method === 'POST') return handleTrack(request, env, ctx);
      if (path === '/api/feed'      && method === 'GET')  return handleGetFeed(env, ctx);
      if (path.startsWith('/api/feed/photo/') && method === 'GET') return handleFeedPhoto(path.slice('/api/feed/photo/'.length), request, env, ctx);

      // Protected endpoints
      if (!await isAuthed(request, env)) return fail('Unauthorized', 401);

      if (path === '/api/content'  && method === 'POST') return handleSaveContent(request, env);
      if (path === '/api/password' && method === 'POST') return handleChangePassword(request, env);
      if (path === '/api/enquiries' && method === 'GET')  return handleListEnquiries(env);
      if (path === '/api/photos'   && method === 'POST')  return handleUploadPhoto(request, env);
      if (path === '/api/notify'   && method === 'GET')   return handleGetNotify(env);
      if (path === '/api/notify'   && method === 'POST')  return handleSaveNotify(request, env);
      if (path === '/api/notify/test' && method === 'POST') return handleTestNotify(env);
      if (path === '/api/notify/backfill' && method === 'POST') return handleBackfill(request, env);
      if (path === '/api/stats'    && method === 'GET')   return handleStats(request, env);
      if (path === '/api/taste'    && method === 'GET')   return handleTaste(request, env);

      const enqMatch   = path.match(/^\/api\/enquiries\/(.+)$/);
      const photoMatch = path.match(/^\/api\/photos\/(.+)$/);

      if (enqMatch && method === 'PATCH')  return handleUpdateEnquiry(enqMatch[1], request, env);
      if (enqMatch && method === 'DELETE') return handleDeleteEnquiry(enqMatch[1], env);
      if (photoMatch && method === 'DELETE') return handleDeletePhoto(photoMatch[1], env);

      return fail('Not found', 404);
    } catch (err) {
      console.error(err);
      return fail('Internal error: ' + err.message, 500);
    }
  },
};
