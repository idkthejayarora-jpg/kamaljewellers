// node poster.mjs   →   ../store-3d.webp
// The poster is the hero for every visitor who doesn't get the live model (phones in the lite tier,
// reduced motion, no GPU) and the first frame for everyone else. It is a still of the same model,
// so rebuild it whenever scene.js changes: npm run build && npm run poster (needs Playwright + Chromium).
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = new URL('../', import.meta.url);
const page = `<!doctype html><html><head>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;1,500;1,600&family=Jost:wght@400;700&family=Marcellus&display=swap" rel="stylesheet">
<style>html,body{margin:0;background:transparent}#a{width:600px;height:750px;position:relative}</style></head>
<body><div id="a"></div><script src="/store3d.js"></script><script>
window.go = async () => {
  const A = await KJStore3D.mount(document.getElementById('a'), { logo: '/logo.png', maxDpr: 2, still: { t: 1.6 }, noWatch: true,
    light: () => ({ x: .42, y: .38, active: true }), shop: () => ({ open: true, label: '' }), screenText: () => ['SADAR BAZAR'] });
  return A.canvas.toDataURL('image/webp', .82);   // timeless: open, no dates on the screens
};
</script></body></html>`;
const types = { '.js': 'text/javascript', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/poster.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(page); }
  if (!/^\/(store3d\.js|logo\.png)$/.test(path)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.slice(path.lastIndexOf('.'))] });
  res.end(await readFile(new URL('.' + path, root)));
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
// software GL is fine for one frame; it also works on machines without a GPU
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 600, height: 750 }, deviceScaleFactor: 2 });
await p.goto(`http://127.0.0.1:${server.address().port}/poster.html`, { waitUntil: 'networkidle' });
const url = await p.evaluate(() => window.go());
const buf = Buffer.from(url.split(',')[1], 'base64');
await writeFile(new URL('store-3d.webp', root), buf);
console.log('store-3d.webp', (buf.length / 1024).toFixed(0) + ' KB · 1200×1500');
await browser.close(); server.close();
