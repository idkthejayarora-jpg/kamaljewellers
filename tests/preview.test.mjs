// A preview may read what is public and nothing more. The live site is never this file's business.
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/[[path]].js';
import { onRequest as photos } from '../functions/photos/[[path]].js';
assert.equal(photos, onRequest);

const sent = []; let down = false;
globalThis.fetch = async (url, init) => { if (down) throw new Error('down'); sent.push({ url, ...init }); return new Response('live', { status: 206 }); };
const ask = async (method, path, { host = 'home-x.kamaljewellers.pages.dev', headers = {}, body } = {}) => {
  sent.length = 0; let passed = false;
  const r = await onRequest({ request: new Request(`https://${host}${path}`, { method, headers, body }), next: () => { passed = true; return new Response('next'); } });
  return { r, passed, sent: [...sent] };
};

for (const path of ['/api/content?_=1', '/api/feed', '/api/feed/photo/KJ-1', '/photos/sale/a%20b.jpg']) for (const method of ['GET', 'HEAD']) {
  const { r, sent: s } = await ask(method, path, { headers: { Authorization: 'Bearer x', Cookie: 'a=b', Range: 'bytes=0-9' } });
  assert.equal(r.status, 206); assert.equal(s.length, 1); assert.equal(s[0].url, 'https://kamaljewellers.shop' + path); assert.equal(s[0].method, method);
  assert.deepEqual([...s[0].headers.keys()], ['range'], 'no login or cookies go to the live site');
}
const refused = [['POST', '/api/content'], ['POST', '/api/enquiries'], ['GET', '/api/enquiries'], ['PATCH', '/api/enquiries/1'], ['DELETE', '/api/enquiries/1'], ['POST', '/api/photos'], ['DELETE', '/api/photos/a.jpg'],
  ['POST', '/api/password'], ['GET', '/api/notify'], ['POST', '/api/notify'], ['POST', '/api/notify/test'], ['POST', '/api/notify/backfill'], ['GET', '/api/stats?days=30'], ['GET', '/api/taste'],
  ['POST', '/photos/a.jpg'], ['DELETE', '/photos/a.jpg'], ['GET', '/photos/../api/stats'], ['GET', '/photos/%2e%2e/api/enquiries'], ['GET', '/api/content/x'], ['GET', '/photos/']];
for (const [method, path] of refused) {
  const { r, sent: s } = await ask(method, path, { body: method === 'POST' ? '{}' : undefined });
  assert.equal(r.status, 403, `${method} ${path}`); assert.equal(s.length, 0, `${method} ${path} must not reach the live site`); assert.match((await r.json()).error, /preview/);
}
const visit = await ask('POST', '/api/track', { body: '{}' }); assert.equal(visit.r.status, 204); assert.equal(visit.sent.length, 0);
const login = await ask('POST', '/api/auth', { body: '{"password":"secret"}' }), { token } = await login.r.json();
assert.equal(login.sent.length, 0, 'a password typed in a preview goes nowhere'); assert.ok(JSON.parse(atob(token.split('.')[1])).exp > Date.now() / 1000); assert.ok(!token.includes('secret'));
for (const host of ['kamaljewellers.shop', 'www.kamaljewellers.shop', 'pages.dev.example.com']) for (const [m, p] of [['GET', '/api/content'], ['POST', '/api/content'], ['POST', '/api/auth']]) {
  const x = await ask(m, p, { host, body: m === 'POST' ? '{}' : undefined }); assert.ok(x.passed && !x.sent.length, `${host} is left alone`);
}
down = true; assert.equal((await ask('GET', '/api/content')).r.status, 502);
console.log('preview: all checks passed');
