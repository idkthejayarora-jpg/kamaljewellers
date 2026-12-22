// Varieties: names join, Instagram pages resolve. Taste: the Worker counts people, not taps.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
const read = f => readFile(new URL(f, import.meta.url), 'utf8');
const window = {}; new Function('window', await read('../site/shared/varieties.js'))(window); const { join, insta, handle } = window.KJTypes;

const C = { linkTree: { insta: { bridal: '@kamal.bridal', ring: 'instagram.com/kamal_rings/' }, links: [
  { label: 'Bridal Collection', url: 'https://wa.me/c/91', images: ['/a.jpg', '/b.jpg'] }, { label: 'Jhumkas', url: 'https://www.instagram.com/kamal.jhumka', images: [] },
  { label: 'WhatsApp Us', url: 'https://wa.me/91', images: [] }, { label: 'Full Catalogue', url: 'https://linktr.ee/x', images: [] }] },
  collections: [{ name: 'Bridal Elegance', images: [{ url: '/b.jpg' }, { url: '/c.jpg', title: 'Rani haar' }] }, { name: 'Royal Rings', images: [] }, { name: 'Done', images: [] }] };
const { all, extra } = join(C, { enabled: true, sections: [{ title: 'Bridal', items: [{ ref: 'KJ-ABC123', photo: '/api/feed/photo/x' }] }] }), by = n => all.find(t => t.name === n);
assert.deepEqual(all.map(t => t.name), ['Bridal Collection', 'Jhumkas', 'Royal Rings', 'Done']);
assert.equal(by('Bridal Collection').pieces.length, 4, 'the same photo counts once'); assert.equal(by('Bridal Collection').pieces[0].id, 'KJ-ABC123', 'the newest design first');
assert.equal(by('Bridal Collection').insta, 'https://www.instagram.com/kamal.bridal'); assert.equal(by('Royal Rings').insta, 'https://instagram.com/kamal_rings/'); assert.equal(by('Jhumkas').insta, 'https://www.instagram.com/kamal.jhumka', 'a link that is an Instagram page is one');
assert.notEqual(by('Done').id, 'done', 'the catalogue keeps #done for itself'); assert.deepEqual(extra.map(e => e[0]), ['WhatsApp Us', 'Full Catalogue']);
assert.equal(insta('kamal.bridal'), 'https://www.instagram.com/kamal.bridal'); assert.equal(insta('not a page!'), ''); assert.equal(insta(''), ''); assert.equal(handle('https://www.instagram.com/kamal.bridal/?hl=en'), '@kamal.bridal'); assert.equal(handle('https://www.instagram.com/stories/highlights/1/'), '');

const worker = (await import('data:text/javascript;base64,' + Buffer.from(await read('../worker/worker.js')).toString('base64'))).default;
const ev = (session, label, city = 'Delhi') => ({ session, label, city }), rows = [
  ev('a', null), ev('a', 'shown:bridal:P1,P2'), ev('a', 'like:bridal:P1'), ev('a', 'unlike:bridal:P1'), ev('a', 'like:bridal:P1'), ev('a', 'like:bridal:P1'), ev('a', 'taste:who=me'), ev('a', 'taste:who=gift'), ev('a', 'taste:when=week'), ev('a', 'exit:whatsapp:bridal'), ev('a', 'exit:whatsapp:bridal'),
  ev('b', 'shown:bridal:P1,P3', 'Jaipur'), ev('b', 'like:bridal:P3', 'Jaipur'), ev('b', 'unlike:bridal:P3', 'Jaipur'), ev('b', 'exit:instagram:bridal', 'Jaipur'), ev('c', null), ev('d', 'taste:hack=<b>')];
let sql = ''; const kv = { jwt_secret: 's', password_salt: 'x', password_hash: createHash('sha256').update('pwx').digest('hex') };
const env = { KV: { get: async k => kv[k] ?? null }, DB: { prepare: q => ({ bind: () => ({ all: async () => { sql = q; return { results: rows }; } }) }) } };
assert.equal((await worker.fetch(new Request('https://k/api/taste'), env)).status, 401, 'only the owner sees it');
const { token } = await (await worker.fetch(new Request('https://k/api/auth', { method: 'POST', body: JSON.stringify({ password: 'pw' }) }), env)).json();
const t = await (await worker.fetch(new Request('https://k/api/taste?days=7', { headers: { Authorization: 'Bearer ' + token } }), env)).json();
assert.equal(t.days, 7); assert.match(sql, /like:%/); assert.deepEqual(t.people, { came: 4, saw: 2, liked: 1, answered: 1, whatsapp: 1, instagram: 1, wholesale: 0, number: 0 });
assert.deepEqual(t.designs.find(d => d.id === 'P1'), { type: 'bridal', id: 'P1', shown: 2, liked: 1 }); assert.equal(t.designs.find(d => d.id === 'P3').liked, 0, 'a like taken back is not a like');
assert.deepEqual(t.answers, { who: { gift: 1 }, occasion: {}, when: { week: 1 } }, 'the last answer counts'); assert.deepEqual(t.types, [{ type: 'bridal', shown: 2, liked: 1 }]); assert.deepEqual(t.cities, [{ city: 'Delhi', type: 'bridal', n: 1 }]);
console.log('taste: all checks passed');
