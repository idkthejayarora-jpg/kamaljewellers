// node site/home/film/build.mjs && node site/home/film/stills.mjs   →  film/*.webp  (needs Playwright + Chromium)
// The stills are the homepage's first paint, and all that visitors get who have no GPU, Save-Data on or reduced motion set.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const js = await readFile(new URL('../film.js', import.meta.url));
const server = createServer((q, s) => { const f = q.url === '/film.js'; s.writeHead(200, { 'content-type': f ? 'text/javascript' : 'text/html' });
  s.end(f ? js : '<!doctype html><link href="https://fonts.googleapis.com/css2?family=Rozha+One&display=block" rel="stylesheet"><body style="margin:0;background:transparent"><script src="/film.js"></script>'); }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'networkidle' });
p.on('pageerror', e => { console.error(e); process.exitCode = 1; });
const only = process.argv[2];
for (const [name, piece, w, h, dpr, at, q, shop] of [
  ['wall', 'locker', 1440, 810, 1.34, 0], ['wall-tall', 'locker', 412, 892, 2, 0], ['wall-shop', 'locker', 1440, 810, 1.34, 0, 0, true], ['wall-tall-shop', 'locker', 412, 892, 2, 0, 0, true], ['bloom', 'locker', 900, 900, 1.6, 1], ['bloom-shop', 'locker', 900, 900, 1.6, 1, 0, true], ['jhumka', 'jhumka', 520, 780, 1.5, 0],
  ...(only === 'test' ? [['t-mid', 'locker', 1440, 810, 1, .38], ['t-end', 'locker', 1440, 810, 1, 1], ['t-q3', 'locker', 1440, 810, 1, 1, .3], ['t-q', 'locker', 1440, 810, 1, 1, 1], ['t-qm', 'locker', 412, 892, 1.5, 1, 1], ['t-late', 'locker', 412, 892, 1, .7]] : []),
]) {
  const url = await p.evaluate(async ([piece, w, h, dpr, at, bare, q, shop]) => {
    await document.fonts.load('44px "Rozha One"', '132');
    const c = document.createElement('canvas'); c.style.cssText = `width:${w}px;height:${h}px;display:block`; document.body.append(c);
    KJFilm[piece](c, { still: true, dpr, p: at, q, bare, shop }); let o = c;
    if (bare) {      // trimmed to the flower
      const g = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height }).getContext('2d'); g.drawImage(c, 0, 0);
      const a = g.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (a[(y * c.width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      o = Object.assign(document.createElement('canvas'), { width: x1 - x0 + 1, height: y1 - y0 + 1 }); o.getContext('2d').drawImage(c, -x0, -y0);
    }
    const u = o.toDataURL('image/webp', .82); c.remove(); return u;
  }, [piece, w, h, dpr, at, name.startsWith('bloom'), q, shop]);
  const buf = Buffer.from(url.split(',')[1], 'base64');
  await writeFile(name.startsWith('t-') ? `${process.env.OUT || '/tmp'}/${name}.webp` : new URL(name + '.webp', import.meta.url), buf);
  console.log(name, (buf.length / 1024).toFixed(0) + ' KB');
}
await b.close(); server.close();
