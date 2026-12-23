// The folders stay honest: every file a page names is there and freshly stamped, every old address still leads
// somewhere, and nothing but pages lies around at the top.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
const root = new URL('..', import.meta.url).pathname, read = f => readFileSync(join(root, f), 'utf8');
const pages = ['index', 'trade', 'shop', 'product', 'studio'].map(p => p + '.html').concat('catalogue/index.html', readdirSync(join(root, 'old')).filter(f => f.endsWith('.html')).map(f => 'old/' + f));

for (const page of pages) for (const [tag] of read(page).matchAll(/<[a-zA-Z][^>]*>/g)) for (const [, ref, , stamp] of tag.matchAll(/["\s,]((?:\.\.\/)?site\/[\w./-]+\.\w+)(\?v=([0-9a-f]+))?(?=["\s,])/g)) {
  const file = normalize(join(dirname(page), ref)); assert.ok(existsSync(join(root, file)), `${page} names ${ref}, which isn't there`);
  assert.equal(stamp, createHash('sha256').update(readFileSync(join(root, file))).digest('hex').slice(0, 10), `${page}: ${ref} changed. Run python3 tools/stamp.py`);
}
for (const line of read('_redirects').split('\n').filter(l => l.startsWith('/'))) {
  const [from, to, code] = line.split(/\s+/); assert.equal(code, '301'); assert.ok(existsSync(join(root, to.replace(':splat', ''))), `${from} leads to ${to}, which isn't there`); assert.ok(from.endsWith('*') || !existsSync(join(root, from)), `${from} is both a file and a redirect`);
}
const editor = read('studio.html'), order = [...editor.matchAll(/<script src="site\/studio\/([\w-]+\.js)/g)].map(m => m[1]).filter(f => f !== 'tile-style.js');
assert.equal(order[0], 'core.js'); assert.equal(order.at(-1), 'start.js');
assert.deepEqual([...order].sort(), readdirSync(join(root, 'site/studio')).filter(f => f.endsWith('.js') && f !== 'tile-style.js').sort(), 'studio.html loads every file in site/studio, once');
assert.ok(!/<script>|<style>/.test(editor), 'Studio code and styles belong in site/studio, not in the page');
const top = readdirSync(root).filter(f => !f.startsWith('.') && !['node_modules'].includes(f)).sort();
assert.deepEqual(top, ['CNAME', 'README.md', '_redirects', 'catalogue', 'docs', 'functions', 'index.html', 'old', 'product.html', 'shop.html', 'site', 'studio.html', 'tests', 'tools', 'trade.html', 'worker'], 'the top of the repo holds only pages and folders: put new files in site/<area>');
console.log('structure: all checks passed');
