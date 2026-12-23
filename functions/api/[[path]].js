// Previews only. Every branch gets its own address at Cloudflare (<branch>.kamaljewellers.pages.dev), where the
// Worker doesn't run. This stands in for it there: it reads what the live site shows everyone, and refuses the rest,
// so a preview has the real words and photos but can't save, send a lead or count a visit.
// On kamaljewellers.shop the Worker answers /api and /photos before Cloudflare gets to this file.
const LIVE = 'https://kamaljewellers.shop';
const PUBLIC = [/^\/api\/content$/, /^\/api\/feed$/, /^\/api\/feed\/photo\/./, /^\/photos\/./];   // what the Worker gives without a password
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function onRequest({ request, next }) {
  const url = new URL(request.url), { method } = request;
  if (!url.hostname.endsWith('.pages.dev')) return next();

  if ((method === 'GET' || method === 'HEAD') && PUBLIC.some(p => p.test(url.pathname))) {
    const headers = new Headers();      // nothing else goes along: no cookies, no login
    for (const h of ['Range', 'If-None-Match', 'If-Modified-Since']) if (request.headers.has(h)) headers.set(h, request.headers.get(h));
    try { return await fetch(LIVE + url.pathname + url.search, { method, headers }); }
    catch (e) { return json({ error: 'The preview couldn’t reach the live site.' }, 502); }
  }
  if (method === 'POST' && url.pathname === '/api/track') return new Response(null, { status: 204 });
  // Studio opens with any password, on what is public anyway. The password isn't read, and this token means nothing to the Worker.
  if (method === 'POST' && url.pathname === '/api/auth') return json({ token: 'preview.' + btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 43200 })) + '.preview' });
  return json({ error: 'This is a preview. Saving, leads and stats only work on kamaljewellers.shop.' }, 403);
}
