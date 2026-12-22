// node leads.test.mjs — lead kinds, server-priced reservations, the v2 payload and its v1 fallback,
// request signing, delivery status, the leads list and the backfill.
import assert from 'node:assert/strict';
import { createHmac, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../worker/worker.js', import.meta.url), 'utf8');
const worker = (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).default;
console.error = () => {};   // the Worker logs failed deliveries; this file causes plenty on purpose

const TOKEN = 'kk_test_token';
const content = { saleItems: [
  { id: 'a1', name: 'Kundan Choker', sku: 'KJ-CH-01', originalPrice: 2000, discountPct: 10, stock: 3, active: true },
  { id: 'b2', name: 'Hidden Set', originalPrice: 900, discountPct: 0, stock: 5, active: false },
  { id: 'c3', name: 'Sold Jhumka', originalPrice: 700, discountPct: 0, stock: 0, active: true },
  { id: 'd4', name: 'AD Studs', originalPrice: 1199, discountPct: 25, stock: 10 },
], launch: { shopOpen: true } };

// A small D1 stand-in: records every statement, answers the few reads the Worker makes.
function fakeDB() {
  const log = [], enquiries = new Map(), details = new Map();
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    async run() {
      log.push([sql, args]);
      if (/^INSERT INTO enquiries/.test(sql)) { const [id, created_at, name, phone, email, interest, message] = args; enquiries.set(id, { id, created_at, name, phone, email, interest, message, status: 'new' }); }
      if (/^INSERT OR REPLACE INTO lead_details/.test(sql)) { const [id, kind, ref, json] = args; details.set(id, { kind, ref, json, erp_status: null, erp_attempts: 0 }); }
      if (/^UPDATE lead_details/.test(sql)) { const [st, err, at, id] = args; const d = details.get(id); if (d) Object.assign(d, { erp_status: st, erp_error: err, erp_at: at, erp_attempts: d.erp_attempts + 1 }); }
      return {};
    },
    async first() { log.push([sql, args]); return /site_content/.test(sql) ? { json: JSON.stringify(content) } : null; },
    async all() {
      log.push([sql, args]);
      const joined = [...enquiries.values()].map(e => { const d = details.get(e.id) || {}; return { ...e, kind: d.kind, ref: d.ref, details: d.json, erp_status: d.erp_status }; })
        .sort((x, y) => (x.created_at < y.created_at ? 1 : -1));
      if (/WHERE e.created_at >= \?/.test(sql)) {
        const [since, before, limit] = args;
        return { results: joined.filter(r => r.created_at >= since && r.created_at < before && r.erp_status !== 'sent').slice(0, limit) };
      }
      return { results: joined };
    },
  });
  return { prepare: sql => stmt(sql), log, enquiries, details };
}
function fakeKV(init = {}) {
  const m = new Map(Object.entries(init).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { m, get: async (k, t) => (m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null),
    put: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); },
    list: async ({ prefix }) => ({ keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }) };
}
const notify = { enabled: true, url: 'https://karamkaro.in/api/public/website-leads/t1', apiKey: TOKEN };
let sent = [], answer = () => new Response('', { status: 201 });
globalThis.fetch = async (url, opt) => { sent.push({ url, headers: opt.headers, raw: opt.body, body: JSON.parse(opt.body) }); return answer(JSON.parse(opt.body)); };
const post = (env, body, cf) => {
  const req = new Request('https://kamaljewellers.shop/api/enquiries', { method: 'POST', body: JSON.stringify(body) });
  if (cf) Object.defineProperty(req, 'cf', { value: cf });
  return worker.fetch(req, env);
};

// ── A reservation is priced from the saved sale items, not from the browser ──
{
  const DB = fakeDB(), env = { DB, KV: fakeKV({ notify_config: notify }) };
  sent = [];
  const r = await post(env, {
    kind: 'reservation', name: 'Asha', phone: '98765 43210', preference: 'delivery', message: 'Gift wrap please',
    items: [{ id: 'a1', qty: 5, price: 1, unit_price: 1 }, { id: 'b2', qty: 1 }, { id: 'c3', qty: 1 }, { id: 'd4', qty: 1 }, { id: 'd4', qty: 1 }],
    context: { page: '/product.html?id=a1', landing: '/', referrer: 'https://l.instagram.com/?u=x', utm_source: 'instagram', device: 'mobile', evil: 'x' },
  }, { city: 'Delhi', region: 'Delhi', country: 'IN' });
  assert.equal(r.status, 200);
  const out = await r.json();
  assert.match(out.ref, /^R-[0-9A-F]{6}$/);
  assert.deepEqual(out.items.map(l => [l.id, l.qty, l.unit_price, l.line_total]), [['a1', 3, 1800, 5400], ['d4', 2, 899, 1798]],
    'qty capped at stock, duplicates merged, the browser\'s price ignored');
  assert.equal(out.total, 7198);
  assert.deepEqual(out.dropped.sort(), ['b2', 'c3'], 'hidden and sold-out pieces drop out');

  const row = [...DB.enquiries.values()][0];
  assert.equal(row.interest, 'Reservation · 5 pieces');
  assert.match(row.message, /3 × Kundan Choker \[KJ-CH-01\] @ ₹1,800 = ₹5,400/);
  assert.match(row.message, /Total ₹7,198 · 5 pieces/);
  assert.match(row.message, /Wants to ask about delivery/);
  assert.match(row.message, /Note: Gift wrap please/);

  assert.equal(sent.length, 1);
  const { lead } = sent[0].body;
  assert.equal(sent[0].body.version, 2);
  assert.equal(lead.kind, 'reservation');
  assert.equal(lead.ref, out.ref);
  assert.equal(lead.phone_e164, '+919876543210');
  assert.equal(lead.total, 7198);
  assert.equal(lead.currency, 'INR');
  assert.equal(lead.preference, 'delivery');
  assert.deepEqual(lead.context, { page: '/product.html?id=a1', landing: '/', referrer: 'l.instagram.com', utm_source: 'instagram', device: 'mobile', city: 'Delhi', region: 'Delhi', country: 'IN' },
    'referrer cut to its host, unknown keys dropped, city from Cloudflare');

  // Signed, and keyed by the lead ID
  assert.equal(sent[0].headers['Idempotency-Key'], lead.id);
  const m = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(sent[0].headers['X-Kamal-Signature']);
  assert.ok(m, 'signature header shape');
  assert.equal(m[2], createHmac('sha256', TOKEN).update(m[1] + '.' + sent[0].raw).digest('hex'), 'signature verifies');

  const d = DB.details.get(lead.id);
  assert.equal(d.kind, 'reservation');
  assert.equal(d.erp_status, 'sent');
  assert.equal(JSON.parse(d.json).items.length, 2);
}

// ── Nothing left to reserve: refused, nothing stored, nothing sent ──
{
  const DB = fakeDB(), env = { DB, KV: fakeKV({ notify_config: notify }) };
  sent = [];
  const r = await post(env, { kind: 'reservation', name: 'Asha', phone: '9876543210', items: [{ id: 'c3', qty: 1 }, { id: 'nope' }] });
  assert.equal(r.status, 409);
  assert.deepEqual((await r.json()).dropped, ['c3', 'nope']);
  assert.equal(DB.enquiries.size, 0);
  assert.equal(sent.length, 0);
  assert.equal((await post(env, { kind: 'reservation', name: 'Asha', phone: '9876543210', items: [] })).status, 400);
}

// ── While the online shop is behind its "launching soon" cover: no reservations; the launch list works ──
{
  const DB = fakeDB(), env = { DB, KV: fakeKV({ notify_config: notify }) };
  sent = [];
  content.launch.shopOpen = false;
  const r = await post(env, { kind: 'reservation', name: 'Asha', phone: '9876543210', items: [{ id: 'a1', qty: 1 }] });
  assert.equal(r.status, 403);
  assert.equal((await r.json()).closed, true);
  assert.equal(DB.enquiries.size, 0, 'nothing stored');
  assert.equal(sent.length, 0, 'nothing sent');
  delete content.launch;
  assert.equal((await post(env, { kind: 'reservation', name: 'Asha', phone: '9876543210', items: [{ id: 'a1', qty: 1 }] })).status, 403,
    'no launch setting at all counts as not open yet');
  content.launch = { shopOpen: true };

  const w = await post(env, { kind: 'waitlist', name: 'Ritu', phone: '+91 98111 22233' });
  assert.equal(w.status, 200);
  assert.match((await w.json()).ref, /^L-[0-9A-F]{6}$/);
  const row = [...DB.enquiries.values()][0];
  assert.equal(row.interest, 'Launch list');
  assert.equal(row.message, 'Wants to hear when the online shop opens');
  assert.equal(sent[0].body.lead.kind, 'waitlist');
  assert.equal(sent[0].body.lead.phone_e164, '+919811122233');
}

// ── An older Karamkaro that refuses the new fields still gets every lead, in the old shape ──
{
  const DB = fakeDB(), KV = fakeKV({ notify_config: notify }), env = { DB, KV };
  sent = [];
  answer = b => new Response('', { status: b.version === 2 ? 422 : 201 });
  const r = await post(env, { name: 'Ravi', phone: '+44 7700 900123', message: 'Do you ship to London?', interest: 'General enquiry' });
  assert.equal(r.status, 200);
  assert.equal(sent.length, 2, 'v2 refused, then v1');
  assert.deepEqual(Object.keys(sent[1].body.lead).sort(), ['created_at', 'email', 'id', 'interest', 'message', 'name', 'phone', 'status'],
    'exactly the version-1 fields');
  assert.equal(sent[1].body.version, undefined);
  assert.equal(sent[0].body.lead.phone_e164, '+447700900123', 'a + number keeps its own country code');
  assert.equal(KV.m.get('karamkaro_compat'), 'v1');
  assert.equal([...DB.details.values()][0].erp_status, 'sent');
  sent = [];
  await post(env, { name: 'Ravi', phone: '9876543210', message: 'again' });
  assert.equal(sent.length, 1, 'for a day, straight to v1');
  assert.equal(sent[0].body.version, undefined);
  answer = () => new Response('', { status: 201 });
}

// ── The pages send the customer's words as `note` and their own summary as `message` (for an older Worker).
//    This Worker keeps only the note and writes the summary itself, from saved prices ──
{
  const DB = fakeDB(), env = { DB, KV: fakeKV({ notify_config: notify }) };
  sent = [];
  await post(env, { kind: 'reservation', name: 'Asha', phone: '9876543210', note: 'Gift wrap please',
    message: 'Reservation from the website bag\n3 × Kundan Choker @ ₹1\nTotal shown ₹3', items: [{ id: 'a1', qty: 1 }] });
  const row = [...DB.enquiries.values()][0];
  assert.match(row.message, /^Reservation R-[0-9A-F]{6}\n1 × Kundan Choker \[KJ-CH-01\] @ ₹1,800 = ₹1,800\n/);
  assert.match(row.message, /\nNote: Gift wrap please$/);
  assert.doesNotMatch(row.message, /website bag|@ ₹1\n|Total shown/, 'the browser\'s summary and prices are not stored');
  await post(env, { kind: 'wholesale', name: 'M', phone: '9876543210', note: '', message: 'Wholesale enquiry\nBusiness: M', business: { name: 'M' } });
  assert.equal([...DB.enquiries.values()][1].message, 'Wholesale enquiry\nBusiness: M', 'an empty note adds no Message line');
}

// ── An offline Karamkaro: the lead waits (status "waiting"), then goes with the same ID ──
{
  const DB = fakeDB(), KV = fakeKV({ notify_config: notify }), env = { DB, KV };
  answer = () => { throw new Error('offline'); };
  await post(env, { kind: 'wholesale', name: 'Mehta Stores', phone: '011-2351 0000', interest: '',
    business: { name: 'Mehta Stores', city: 'Jaipur', gst: '08abcde1234f1z5', volume: '200 sets a month' } });
  const [id] = DB.details.keys();
  assert.equal(DB.details.get(id).erp_status, 'waiting');
  const row = DB.enquiries.get(id);
  assert.equal(row.interest, 'Wholesale · Mehta Stores');
  assert.match(row.message, /^Wholesale enquiry\nBusiness: Mehta Stores\nCity: Jaipur\nGSTIN: 08ABCDE1234F1Z5\nQuantity: 200 sets a month$/);
  sent = []; answer = () => new Response('', { status: 201 });
  await worker.scheduled({}, env, { waitUntil: p => p });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(sent[0].body.lead.id, id);
  assert.equal(sent[0].body.lead.business.gst, '08ABCDE1234F1Z5');
  assert.equal(sent[0].body.lead.phone_e164, null, 'a landline it can\'t place is left for a person');
  assert.equal(DB.details.get(id).erp_status, 'sent');
  assert.equal(DB.details.get(id).erp_attempts, 2);
}

// ── Old clients keep working: kind is inferred; a bad GSTIN is dropped, not trusted ──
{
  const DB = fakeDB(), env = { DB, KV: fakeKV({ notify_config: notify }) };
  sent = [];
  await post(env, { name: 'P', phone: '9876543210', interest: 'Welcome popup · Bridal', message: 'popup' });
  assert.equal(sent[0].body.lead.kind, 'popup');
  await post(env, { kind: 'wholesale', name: 'P', phone: '9876543210', business: { gst: 'NOT-A-GST' } });
  assert.equal(sent[1].body.lead.business.gst, null);
  assert.equal((await post(env, { kind: 'enquiry', name: 'P', phone: '9876543210' })).status, 400, 'an enquiry still needs a message');
}

// ── Studio: the list shows kind and delivery status; the backfill sends what Karamkaro lacks ──
{
  const DB = fakeDB();
  const salt = 's', pw = 'secret-pw';
  const KV = fakeKV({ notify_config: notify, jwt_secret: 'jwt', password_salt: salt, password_hash: createHash('sha256').update(pw + salt).digest('hex') });
  const env = { DB, KV };
  const { token } = await (await worker.fetch(new Request('https://k/api/auth', { method: 'POST', body: JSON.stringify({ password: pw }) }), env)).json();
  const authed = (path, init = {}) => worker.fetch(new Request('https://k' + path, { ...init, headers: { Authorization: 'Bearer ' + token } }), env);

  // 20 old leads from before the connection (no details row), one already sent, one 400 days old
  const day = 864e5;
  for (let i = 0; i < 20; i++) DB.enquiries.set('old' + i, { id: 'old' + i, created_at: new Date(Date.now() - (i + 1) * day).toISOString(), name: 'Old ' + i, phone: '9876543210', email: null, interest: i === 0 ? 'Welcome popup · Bridal' : 'General enquiry', message: 'hi', status: i % 2 ? 'done' : 'new' });
  DB.enquiries.set('ancient', { id: 'ancient', created_at: new Date(Date.now() - 400 * day).toISOString(), name: 'A', phone: '1', interest: null, message: 'x', status: 'new' });
  DB.enquiries.set('done1', { id: 'done1', created_at: new Date(Date.now() - 2 * 3600e3).toISOString(), name: 'D', phone: '9876543210', interest: null, message: 'x', status: 'new' });
  DB.details.set('done1', { kind: 'enquiry', ref: 'L-DONE01', json: '{}', erp_status: 'sent', erp_attempts: 1 });

  const list = await (await authed('/api/enquiries')).json();
  assert.equal(list.data[0].id, 'done1');
  assert.equal(list.data[0].erp_status, 'sent');
  assert.deepEqual(list.data[0].details, {});

  sent = [];
  let before = undefined, calls = 0, total = 0;
  do {
    const r = await (await authed('/api/notify/backfill', { method: 'POST', body: JSON.stringify({ days: 90, before }) })).json();
    total += r.processed; before = r.next; calls++;
  } while (before && calls < 10);
  assert.equal(calls, 2, '15 per call');
  assert.equal(total, 20, 'the sent one and the 400-day-old one are skipped');
  assert.equal(sent.length, 20);
  assert.ok(!sent.some(s => s.body.lead.id === 'done1' || s.body.lead.id === 'ancient'));
  const first = sent.find(s => s.body.lead.id === 'old0').body.lead;
  assert.equal(first.kind, 'popup');
  assert.match(first.ref, /^L-/);
  assert.equal(first.status, 'new', 'the receiver always sees new');
  assert.equal(sent.find(s => s.body.lead.id === 'old1').body.lead.website_status, 'done');
  assert.ok([...Array(20).keys()].every(i => DB.details.get('old' + i).erp_status === 'sent'));

  const again = await (await authed('/api/notify/backfill', { method: 'POST', body: '{}' })).json();
  assert.equal(again.processed, 0, 'a second run has nothing left to send');

  KV.m.set('notify_config', JSON.stringify({ enabled: false }));
  assert.equal((await authed('/api/notify/backfill', { method: 'POST', body: '{}' })).status, 400);
  assert.equal((await worker.fetch(new Request('https://k/api/notify/backfill', { method: 'POST', body: '{}' }), env)).status, 401);
}

console.log('leads: all checks passed');
