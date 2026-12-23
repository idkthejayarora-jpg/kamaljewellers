// The homepage's lines (and the names in the catalogue): the pages and content-defaults.js say the same thing, and
// Studio has a field for every slot.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = f => readFile(new URL(f, import.meta.url), 'utf8');
const [home, catalogue, defaults, studio] = await Promise.all(['../index.html', '../catalogue/index.html', '../site/shared/content-defaults.js', '../site/studio/homepage.js'].map(read)), page = home + catalogue;
const window = {}; new Function('window', defaults)(window);
const brand = window.KAMAL_DEFAULTS.brand, at = path => path.split('.').reduce((v, k) => (v == null ? v : v[k]), brand);

const slots = new Map();
for (const [, tag, a, path, b, text] of page.matchAll(/<(\w+)([^>]*?) data-t="([^"]+)"([^>]*)>([^<]*)/g)) {
  const attr = { meta: 'content', input: 'value' }[tag];
  slots.set(path, attr ? (a + b).match(new RegExp(`${attr}="([^"]*)"`))[1] : text);
}
assert.ok(slots.size > 50, 'slots found: ' + slots.size);
for (const [path, text] of slots) assert.equal(at(path), text, path + ' differs between the page and content-defaults.js');

const paths = [];
(function walk(o, p) { for (const k in o) { const q = p ? p + '.' + k : k; if (typeof o[k] === 'string') paths.push(q); else walk(o[k], q); } })(brand, '');
assert.deepEqual(paths.filter(p => !slots.has(p)), [], 'lines Studio can edit but the page never shows');
for (const p of paths.filter(p => !/\d/.test(p))) {
  const [group, key] = p.split('.');
  assert.ok(studio.includes(`B.${group},'${key}'`) || (group === 'shops' && new RegExp(`W\\('[^']*','${key}'`).test(studio)), 'no Studio field for ' + p);
}

// Studio's preview must never open the question as a modal window: that takes the cursor out of the field being typed in
const preview = (await read('../site/home/brand.js')).match(/if \(inStudio\) \{[\s\S]*?\n\}/)[0];
assert.ok(preview.includes("'#ask'") && !/\.(showModal|show|focus)\(\)/.test(preview.replace(/\/\/.*/g, '')));

// the Worker: whatever goes wrong, the homepage still goes out
const worker = (await import('data:text/javascript;base64,' + Buffer.from(await read('../worker/worker.js')).toString('base64'))).default;
const html = () => new Response('<title data-t="google.title">Old</title>', { headers: { 'content-type': 'text/html; charset=utf-8', etag: '"1"' } });
const env = json => ({ KV: { get: async () => json }, DB: { prepare: () => ({ first: async () => { throw new Error('no table'); } }) } });
const err = console.error; console.error = () => {};
globalThis.fetch = async () => html();
for (const content of [null, {}, { brand: null }, { brand: { google: { title: 'New' } } }]) {      // the last one throws here: Node has no HTMLRewriter
  const r = await worker.fetch(new Request('https://kamaljewellers.shop/'), env(content), {});
  assert.equal(r.status, 200); assert.match(await r.text(), /Old/);
}
let asked; globalThis.fetch = async r => { asked = r; return new Response(null, { status: 503 }); };
const down = await worker.fetch(new Request('https://kamaljewellers.shop/', { headers: { 'if-none-match': '"1"' } }), env({ brand: {} }), {});
assert.equal(down.status, 503); assert.equal(asked.headers.get('if-none-match'), null);
console.error = err;
console.log('brand: ' + slots.size + ' lines ok');
