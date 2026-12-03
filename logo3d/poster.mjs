// node poster.mjs   →   ../logo-3d.webp, ../logo-3d-back.webp (1000 px) and -600 versions for phones
// Two stills of the emblem, front and back, on a transparent ground, framed exactly as the live
// scene frames them. The front is the hero's first paint for everyone; both are the faces of the
// CSS coin that devices without a usable GPU spin instead of the WebGL one. Rebuild them whenever
// scene.js changes: npm run build && npm run poster (needs Playwright + Chromium).
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = new URL('../', import.meta.url);
const SIZE = 500, DPR = 2;
const page = `<!doctype html><html><head><style>html,body{margin:0;background:transparent}.a{width:${SIZE}px;height:${SIZE}px;position:relative}</style></head>
<body><div class="a" id="f"></div><div class="a" id="b"></div><script src="/logo3d.js"></script><script>
window.go = async () => {
  const still = rot => ({ rot, lx: -.45, ly: .5, t: 0, bare: true });     // the light where the live scene starts it
  const f = await KJLogo3D.mount(document.getElementById('f'), { maxDpr: ${DPR}, noWatch: true, still: still(0) });
  const b = await KJLogo3D.mount(document.getElementById('b'), { maxDpr: ${DPR}, noWatch: true, still: still(Math.PI) });
  const small = (c, q) => { const o = document.createElement('canvas'); o.width = o.height = 600; const g = o.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 600, 600); return o.toDataURL('image/webp', q); };
  return [f.canvas.toDataURL('image/webp', .84), b.canvas.toDataURL('image/webp', .8), small(f.canvas, .84), small(b.canvas, .8)];
};
</script></body></html>`;
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/poster.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(page); }
  if (path !== '/logo3d.js') { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': 'text/javascript' });
  res.end(await readFile(new URL('logo3d.js', root)));
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
// software GL is fine for two frames; it also works on machines without a GPU
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: SIZE, height: SIZE * 2 }, deviceScaleFactor: DPR });
await p.goto(`http://127.0.0.1:${server.address().port}/poster.html`, { waitUntil: 'networkidle' });
const [front, back, front6, back6] = await p.evaluate(() => window.go());
for (const [name, url, px] of [['logo-3d.webp', front, 1000], ['logo-3d-back.webp', back, 1000], ['logo-3d-600.webp', front6, 600], ['logo-3d-back-600.webp', back6, 600]]) {
  const buf = Buffer.from(url.split(',')[1], 'base64');
  await writeFile(new URL(name, root), buf);
  console.log(name, (buf.length / 1024).toFixed(0) + ' KB · ' + px + '×' + px);
}
await browser.close(); server.close();
