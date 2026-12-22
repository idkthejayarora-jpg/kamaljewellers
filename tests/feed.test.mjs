// Worker: /api/feed reads the app with the leads token, keeps the last good copy, rewrites photos; a piece ref rides on the lead.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../worker/worker.js', import.meta.url), 'utf8');
const worker = (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).default;
const kv = new Map([['notify_config', JSON.stringify({ enabled: true, url: 'https://karamkaro.in/api/public/website-leads/t1', apiKey: 'kk_leads_tok' })]]);
const env = {
  KV: { get: async (k, t) => (kv.has(k) ? (t === 'json' ? JSON.parse(kv.get(k)) : kv.get(k)) : null), put: async (k, v) => { kv.set(k, v); } },
  DB: { prepare: () => ({ bind: () => ({ run: async () => {} }) }) },
};
const waits = [];
const ctx = { waitUntil: p => waits.push(p) };
let calls = [];
const feedBody = { version: 1, enabled: true, sections: [{ key: 'v1', title: 'Bridal', items: [{ ref: 'KJ-ABC123', photo: '/api/public/product-photo/eyJ0.sig_-x/photo.jpg' }, { ref: 'KJ-000000', photo: 'https://evil.example/x.jpg' }], post: null }], ranges: [], videos: null };
globalThis.fetch = async (url, opt) => { calls.push([url, opt]); return new Response(JSON.stringify(feedBody), { status: 200, headers: { 'Content-Type': 'application/json' } }); };
let r = await worker.fetch(new Request('https://kamaljewellers.shop/api/feed'), env, ctx);
assert.equal(r.status, 200);
let data = await r.json();
assert.equal(calls[0][0], 'https://karamkaro.in/api/public/website-feed/t1');
assert.equal(calls[0][1].headers.Authorization, 'Bearer kk_leads_tok');
assert.equal(data.sections[0].items[0].photo, '/api/feed/photo/eyJ0.sig_-x', 'photos go through the Worker');
assert.equal(data.sections[0].items[1].photo, '', 'a photo from anywhere else is dropped');
// App down: the last good copy is still served.
globalThis.fetch = async () => { throw new Error('down'); };
const stale = JSON.parse(kv.get('karamkaro_feed')); stale.at = 0; kv.set('karamkaro_feed', JSON.stringify(stale));
r = await worker.fetch(new Request('https://kamaljewellers.shop/api/feed'), env, ctx);
assert.equal((await r.json()).sections[0].title, 'Bridal', 'the last good copy survives the app being down');
await Promise.all(waits);
// A lead about a piece carries its reference; a junk reference is dropped.
let delivered;
globalThis.fetch = async (url, opt) => { delivered = JSON.parse(opt.body); return new Response('', { status: 201 }); };
r = await worker.fetch(new Request('https://kamaljewellers.shop/api/enquiries', { method: 'POST', body: JSON.stringify({ name: 'Asha', phone: '+91 98765 43210', message: 'About KJ-ABC123', piece: { ref: 'KJ-ABC123' } }) }), env, ctx);
assert.equal(r.status, 200); await Promise.all(waits);
assert.deepEqual(delivered.lead.piece, { ref: 'KJ-ABC123' });
await worker.fetch(new Request('https://kamaljewellers.shop/api/enquiries', { method: 'POST', body: JSON.stringify({ name: 'Asha', phone: '+91 98765 43210', message: 'x', piece: { ref: '../etc' } }) }), env, ctx);
await Promise.all(waits);
assert.equal(delivered.lead.piece, undefined);
// The photo route accepts only a ticket.
assert.equal((await worker.fetch(new Request('https://kamaljewellers.shop/api/feed/photo/..%2Fx'), env, ctx)).status, 404);
console.log('feed worker: all checks passed');
