/* Kamal Jewellers: the photo templates on the homepage (#poster).
   One photo of the whole outfit goes into one of three templates, with a magnified close-up of the jewellery
   that the person picks by tapping it. Everything happens on their own device: nothing is uploaded.

   A template is a window for the photo, a lens for the close-up, and art drawn over both with holes where they
   show. The art is drawn once per change; moving the photo only redraws three pictures, so dragging stays smooth. */
(function () {
'use strict';
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const W = 1080, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const C = { white: '#FFFCF7', pearl: '#F6E9E4', champ: '#EFDAB2', rose: '#E3B3A6', clay: '#9C4A28', bronze: '#4A2A12', ink: '#2E1A0C', gold: '#A8702A' };   // the page's own colours
const SHOW = '"Rozha One", Georgia, serif', TEXT = '"Anek Latin", system-ui, sans-serif';
const track = l => { if (window.kjTrack) window.kjTrack('tap', l); };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const rng = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

/* ---------- drawing ---------- */
function foil(g, x0, y0, x1, y1) {
  const l = g.createLinearGradient(x0, y0, x1, y1);
  [[0, '#8A5A18'], [.15, '#D9A650'], [.27, '#FFEDBE'], [.4, '#C08A35'], [.54, '#8A5A18'], [.68, '#E2B563'], [.8, '#FFF3CF'], [1, '#A8702A']].forEach(s => l.addColorStop(s[0], s[1])); return l;
}
const trace = (g, P, close = true) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
function along(P, step) {      // points at even distances along a line
  const out = []; let left = 0;
  for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = left; while (t < d) { out.push([a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d]); t += step; } left = t - d; }
  return out;
}
function pearl(g, x, y, r) {
  const l = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); l.addColorStop(0, '#FFFFFF'); l.addColorStop(.55, '#FBEFE4'); l.addColorStop(1, '#CDA98A'); g.fillStyle = l; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
function logo(g, x, y, h, fill, letters = true) {      // x is the middle, y the top
  g.save(); g.translate(x, y); g.scale(h / (letters ? 301 : 217), h / (letters ? 301 : 217)); g.translate(-249, -106); g.fillStyle = fill === 'foil' ? foil(g, 138, 106, 360, 407) : fill;
  $$('#logo path').slice(0, letters ? 9 : 8).forEach(p => g.fill(new Path2D(p.getAttribute('d')))); g.restore();
}
function text(g, s, x, y, size, font, fill, max, align = 'center') {      // shrinks to fit
  g.textAlign = align; g.textBaseline = 'alphabetic'; do { g.font = font.replace('#', size); size -= 2; } while (size > 18 && g.measureText(s).width > max); g.fillStyle = fill; g.fillText(s, x, y);
}
const handle = () => ((($('#insta') || {}).textContent || '').match(/@[\w.]+/) || ['@jewellery_by_kamal'])[0];

/* ---------- 1. Heritage: a cusped arch, inlaid spandrels, a pendant ---------- */
function arch(x, y, w, h, rise) {
  const spring = y + rise, tip = 46, spine = [];
  for (let i = 0; i <= 120; i++) { const k = i / 60 - 1, a = (1 - Math.abs(k)) * Math.PI / 2, u = 1 - Math.abs(k); spine.push([x + w / 2 + Math.sign(k) * w / 2 * Math.cos(a), spring - (rise - tip) * Math.sin(a) - tip * Math.pow(u, 7)]); }
  const n = 9, len = along(spine, 1), P = [[x, y + h]], node = i => len[Math.min(len.length - 1, Math.round(i / n * (len.length - 1)))];
  for (let i = 0; i < n; i++) {
    const a = node(i), b = node(i + 1), mid = i === (n - 1) / 2, dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), nx = dy / d, ny = -dx / d;
    for (let k = 0; k <= 16; k++) { const t = k / 16, s = Math.sin(Math.PI * t) * d * .3; P.push([a[0] + dx * t + nx * s, a[1] + dy * t + ny * s - (mid ? Math.pow(1 - Math.abs(t * 2 - 1), 5) * 34 : 0)]); }
  }
  P.push([x + w, y + h]); return P;
}
const HERITAGE = {
  win: H => ({ x: 150, y: 128, w: 780, h: H - 520 }), lens: H => ({ x: W / 2, y: H - 402, rx: 122, ry: 122 }),
  art(g, H, words, lens) {
    const w = this.win(H), A = arch(w.x + 22, w.y + 22, w.w - 44, w.h - 22, 262), ring = [30, 30, W - 60, H - 60];
    // the ground: champagne with a star lattice
    const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, '#F3E1BE'); l.addColorStop(.5, C.champ); l.addColorStop(1, '#E9CF9F'); g.fillStyle = l; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(168,112,42,.24)'; g.lineWidth = 2; for (let y = 0; y <= H + 60; y += 60) for (let x = (y / 60 % 2) * 30; x <= W + 60; x += 60) { g.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 14 : 30; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); }
    // the panel round the arch
    const px = w.x - 34, py = w.y - 52, pw = w.w + 68, ph = w.h + 52; g.fillStyle = '#FFF6EA'; g.fillRect(px, py, pw, ph);
    for (let y = py + 24, i = 0; y < py + 420; y += 26, i++) for (let x = px + 24 + (i % 2) * 15; x < px + pw - 10; x += 30) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = i % 2 ? 'rgba(227,179,166,.75)' : 'rgba(168,112,42,.4)'; g.fillRect(-4, -4, 8, 8); g.restore(); }
    [px + 92, px + pw - 92].forEach(x => { g.fillStyle = '#FFF6EA'; g.beginPath(); g.ellipse(x, py + 88, 78, 74, 0, 0, TAU); g.fill(); g.strokeStyle = foil(g, x - 78, py, x + 78, py + 160); g.lineWidth = 5; g.stroke(); logo(g, x, py + 38, 100, 'foil', false); });
    // the photo's hole, its polished edge and a row of pearls
    g.save(); g.globalCompositeOperation = 'destination-out'; trace(g, A); g.fill(); g.restore();
    g.lineJoin = 'round'; trace(g, A, false); g.strokeStyle = C.bronze; g.lineWidth = 22; g.stroke(); g.strokeStyle = foil(g, w.x, w.y, w.x + w.w, w.y + w.h); g.lineWidth = 17; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.5; g.stroke();
    const O = A.map(([x, y], i) => { const a = A[Math.max(0, i - 1)], b = A[Math.min(A.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x + (b[1] - a[1]) / d * 21, y - (b[0] - a[0]) / d * 21]; }); along(O, 21).forEach(([x, y]) => pearl(g, x, y, 6.6));
    g.strokeStyle = foil(g, px, py, px + pw, py + ph); g.lineWidth = 9; g.strokeRect(px, py, pw, ph); g.strokeStyle = C.bronze; g.lineWidth = 2; g.strokeRect(px - 9, py - 9, pw + 18, ph + 18);
    // outer frame with a lotus at each corner
    g.strokeStyle = foil(g, 0, 0, W, H); g.lineWidth = 12; g.strokeRect(...ring); g.strokeStyle = C.bronze; g.lineWidth = 2; g.strokeRect(46, 46, W - 92, H - 92);
    [[46, 46, 0], [W - 46, 46, 1], [W - 46, H - 46, 2], [46, H - 46, 3]].forEach(([x, y, q]) => { g.save(); g.translate(x, y); g.rotate(q * Math.PI / 2); for (let i = 0; i < 5; i++) { g.save(); g.rotate(i / 4 * Math.PI / 2); g.beginPath(); g.moveTo(8, 0); g.quadraticCurveTo(26, -13, 50, 0); g.quadraticCurveTo(26, 13, 8, 0); g.fillStyle = i % 2 ? C.rose : '#FFF6EA'; g.fill(); g.strokeStyle = C.gold; g.lineWidth = 2.4; g.stroke(); g.restore(); } g.restore(); pearl(g, x, y, 10); });
    const y = H - 402;
    if (lens) {      // the pendant
      g.save(); g.translate(W / 2, y);
      for (let i = 0; i < 20; i++) { g.save(); g.rotate(i / 20 * TAU); g.beginPath(); g.moveTo(-19, -132); g.quadraticCurveTo(-23, -160, 0, -181); g.quadraticCurveTo(23, -160, 19, -132); g.closePath(); g.fillStyle = i % 2 ? '#FFF6EA' : C.rose; g.fill(); g.strokeStyle = C.gold; g.lineWidth = 4; g.stroke(); g.restore(); if (i % 1 === 0) pearl(g, Math.sin(i / 20 * TAU) * 188, -Math.cos(i / 20 * TAU) * 188, 8); }
      g.restore(); g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(W / 2, y, 122, 0, TAU); g.fill(); g.restore();
      g.lineWidth = 18; g.strokeStyle = foil(g, W / 2 - 140, y - 140, W / 2 + 140, y + 140); g.beginPath(); g.arc(W / 2, y, 127, 0, TAU); g.stroke(); g.lineWidth = 2; g.strokeStyle = C.bronze; [117, 137].forEach(r => { g.beginPath(); g.arc(W / 2, y, r, 0, TAU); g.stroke(); });
    }
    if (words) text(g, words, W / 2, H - (lens ? 152 : 214), 60, `#px ${SHOW}`, C.bronze, 800); else if (!lens) text(g, 'Kamal Jewellers', W / 2, H - 214, 72, `#px ${SHOW}`, C.bronze, 800);
    logo(g, 146, H - 134, 66, C.bronze); text(g, 'Kamal Jewellers', 186, H - 84, 34, `#px ${SHOW}`, C.bronze, 330, 'left'); text(g, handle(), W - 124, H - 84, 30, `600 #px ${TEXT}`, C.bronze, 360, 'right');
  },
};

/* ---------- 2. Minimal: white, one large photo off the edge, a square close-up, a hairline ---------- */
const MINIMAL = {
  win: H => ({ x: 236, y: 0, w: W - 236, h: H - 236 }), lens: H => ({ x: 236, y: H - 372, rx: 164, ry: 164, square: true }),
  art(g, H, words, lens) {
    const w = this.win(H), z = this.lens(H); g.fillStyle = C.white; g.fillRect(0, 0, W, H); g.clearRect(w.x, w.y, w.w, w.h);
    if (lens) { g.fillStyle = C.white; g.fillRect(z.x - z.rx - 16, z.y - z.ry - 16, z.rx * 2 + 32, z.ry * 2 + 32); g.clearRect(z.x - z.rx, z.y - z.ry, z.rx * 2, z.ry * 2); }
    g.fillStyle = foil(g, 0, 0, 0, H); g.fillRect(118, 236, 3, (lens ? z.y - z.ry : H - 236) - 290);
    logo(g, 119, 66, 136, 'foil');
    const y = H - 92; if (words) text(g, words, 72, y, 62, `#px ${SHOW}`, C.ink, 620, 'left'); else text(g, 'Kamal Jewellers', 72, y, 62, `#px ${SHOW}`, C.ink, 620, 'left');
    text(g, handle(), W - 72, y - 38, 30, `600 #px ${TEXT}`, C.ink, 330, 'right'); text(g, words ? 'Kamal Jewellers, Delhi' : 'Sadar Bazar, Delhi', W - 72, y, 28, `400 #px ${TEXT}`, C.gold, 330, 'right');
  },
};

/* ---------- 3. Designer: a cover. Gilded edges, a gold name low down where it never crosses a face, and the
   close-up rising out of the lotus ---------- */
const flower = new Image();
const DESIGNER = {
  win: H => ({ x: 0, y: 0, w: W, h: H }), lens: H => ({ x: W - 282, y: H - 452, rx: 160, ry: 208 }),
  art(g, H, words, lens) {
    const z = this.lens(H), r = rng(23);
    const l = g.createLinearGradient(0, H - 640, 0, H); l.addColorStop(0, 'rgba(46,26,12,0)'); l.addColorStop(.62, 'rgba(46,26,12,.72)'); l.addColorStop(1, 'rgba(46,26,12,.94)'); g.fillStyle = l; g.fillRect(0, H - 640, W, 640);
    // the gilded edge
    const edge = [], side = (x0, y0, x1, y1, nx, ny) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 16); for (let i = 0; i < n; i++) { const t = i / n, d = 38 + Math.sin(i * .19 + x0) * 9 + Math.sin(i * .53) * 4 + r() * 8; edge.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]); } };
    side(0, 0, W, 0, 0, 1); side(W, 0, W, H, -1, 0); side(W, H, 0, H, 0, -1); side(0, H, 0, 0, 1, 0);
    g.save(); g.beginPath(); g.rect(0, 0, W, H); edge.forEach(([x, y], i) => (i ? g.lineTo(clamp(x, 24, W - 24), clamp(y, 24, H - 24)) : g.moveTo(clamp(x, 24, W - 24), clamp(y, 24, H - 24)))); g.closePath(); g.fillStyle = foil(g, 0, 0, W, H); g.fill('evenodd'); g.restore();
    for (let i = 0; i < 130; i++) { const t = r() * 4, d = 44 + Math.pow(r(), 2.8) * 170, q = r(), x = t < 1 ? q * W : t < 2 ? W - d : t < 3 ? q * W : d, y = t < 1 ? d : t < 2 ? q * H : t < 3 ? H - d : q * H, s = 3 + r() * 11, a = r() * TAU; if (x < 640 && y > H - 350 && y < H - 60) continue; g.fillStyle = ['#FFEDBE', '#D9A650', '#A8702A'][i % 3]; g.beginPath(); for (let k = 0; k < 5; k++) { const b = a + k * 1.257, m = s * (.5 + r() * .7); g.lineTo(x + Math.cos(b) * m, y + Math.sin(b) * m); } g.fill(); }
    if (lens) {
      g.save(); g.translate(z.x, z.y); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(0, 0, z.rx, z.ry, 0, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
      g.lineWidth = 24; g.strokeStyle = C.bronze; g.beginPath(); g.ellipse(0, 0, z.rx + 8, z.ry + 8, 0, 0, TAU); g.stroke(); g.lineWidth = 18; g.strokeStyle = foil(g, -z.rx, -z.ry, z.rx, z.ry); g.stroke();
      const P = []; for (let i = 0; i <= 200; i++) { const a = i / 200 * TAU; P.push([Math.cos(a) * (z.rx + 30), Math.sin(a) * (z.ry + 30)]); } along(P, 25.4).forEach(([x, y]) => pearl(g, x, y, 10)); g.restore();
    }
    if (flower.width) { const w = 700, h = w * flower.height / flower.width; g.save(); g.shadowColor = 'rgba(20,8,0,.5)'; g.shadowBlur = 40; g.beginPath(); g.rect(24, 0, W - 48, H - 24); g.clip(); g.drawImage(flower, z.x - w / 2, H - 372, w, h); g.restore(); }
    logo(g, 128, 82, 128, 'foil');
    g.save(); g.shadowColor = 'rgba(20,8,0,.6)'; g.shadowBlur = 24; g.shadowOffsetY = 4; text(g, 'Kamal', 72, H - (words ? 196 : 150), 140, `#px ${SHOW}`, foil(g, 60, H - 320, 500, H - 150), 430, 'left'); g.restore();
    if (words) text(g, words, 78, H - 134, 42, `#px ${SHOW}`, C.white, 430, 'left'); text(g, handle(), 78, H - 84, 30, `600 #px ${TEXT}`, C.champ, 400, 'left');
  },
};
const KINDS = [HERITAGE, MINIMAL, DESIGNER];

/* ---------- the picture being made ---------- */
const sheet = $('#sheet'), said = $('#said'), line = $('#went');
let kind = 0, tall = false, photo = null, mine = false, zoom = 1, cx = .5, cy = .4, spot = { x: .5, y: .2 }, lensOn = true, art = null, artKey = '';
const height = () => (tall ? 1920 : 1350);
// what the photo's window shows, in photo pixels. x and y are the middle after keeping the window full; cx and cy stay
// as the person left them, so looking at another template never moves the photo
function crop(w) { const k = Math.max(w.w / photo.width, w.h / photo.height) * zoom, sw = w.w / k, sh = w.h / k, x = clamp(cx, sw / 2 / photo.width, 1 - sw / 2 / photo.width), y = clamp(cy, sh / 2 / photo.height, 1 - sh / 2 / photo.height); return { k, x, y, sw, sh, sx: x * photo.width - sw / 2, sy: y * photo.height - sh / 2 }; }
function compose(g, T, H, over) {
  const w = T.win(H), c = crop(w); g.drawImage(photo, c.sx, c.sy, c.sw, c.sh, w.x, w.y, w.w, w.h);
  if (lensOn) {
    const z = T.lens(H), s = Math.min(photo.width, photo.height) * .13 / Math.sqrt(zoom), sy = s * z.ry / z.rx, x = clamp(spot.x * photo.width, s, photo.width - s), y = clamp(spot.y * photo.height, sy, photo.height - sy);
    g.save(); g.beginPath(); if (z.square) g.rect(z.x - z.rx, z.y - z.ry, z.rx * 2, z.ry * 2); else g.ellipse(z.x, z.y, z.rx + 2, z.ry + 2, 0, 0, TAU); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(photo, x - s, y - sy, s * 2, sy * 2, z.x - z.rx - 2, z.y - z.ry - 2, z.rx * 2 + 4, z.ry * 2 + 4); g.restore();
  }
  g.drawImage(over, 0, 0, W, H);
}
function overlay(T, H, scale) { const c = canvas(W * scale, H * scale), g = c.getContext('2d'); g.scale(scale, scale); T.art(g, H, line.value.trim(), lensOn); return c; }
function draw() {
  if (!photo) return; const H = height(), key = [kind, tall, line.value.trim(), lensOn, flower.width, handle()].join('|');
  if (sheet.height !== H) sheet.height = H; if (key !== artKey) { art = overlay(KINDS[kind], H, 1); artKey = key; }
  const g = sheet.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); compose(g, KINDS[kind], H, art);
}
let queued = 0; const soon = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; draw(); }); };
let later = 0; const minis = () => { clearTimeout(later); later = setTimeout(() => { if (photo) $$('#kinds canvas').forEach((c, i) => { const g = c.getContext('2d'), k = c.width / W; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, 1350); compose(g, KINDS[i], 1350, overlay(KINDS[i], 1350, k)); }); }, 160); };
const all = () => { soon(); minis(); };

// until they add a photo: the jhumka from the page, so each template can be judged
const bell = new Image();
function sample() {
  if (mine || !bell.width) return; const c = canvas(1200, 1600), g = c.getContext('2d'), l = g.createRadialGradient(600, 620, 80, 600, 800, 1100); l.addColorStop(0, '#FFFDFA'); l.addColorStop(.55, '#F3DDD2'); l.addColorStop(1, '#DDB49C'); g.fillStyle = l; g.fillRect(0, 0, 1200, 1600);
  const h = 1180; g.drawImage(bell, 600 - h * bell.width / bell.height / 2, 210, h * bell.width / bell.height, h); photo = c; spot = { x: .5, y: .5 }; all();
}
async function load(file) {
  if (!file) return; const url = URL.createObjectURL(file), im = new Image(); im.src = url;
  try {
    await im.decode(); const k = Math.min(1, 2600 / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(im.naturalWidth * k, im.naturalHeight * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
    photo = c; mine = true; zoom = 1; cx = .5; cy = .4; spot = { x: .5, y: .2 }; $('#zoom').value = 1; $('#maker').classList.add('has'); sheet.classList.add('has'); said.textContent = ''; all(); sheet.scrollIntoView({ block: 'center', behavior: 'smooth' }); track('look:photo');
  } catch (e) { said.textContent = 'That photo could not be opened. Try a JPG or PNG.'; }
  URL.revokeObjectURL(url);
}
['#shoot', '#pic'].forEach(s => $(s).addEventListener('change', e => { load(e.target.files[0]); e.target.value = ''; }));

// drag to move, pinch or slide to zoom, tap the jewellery for the close-up
const live = new Map(); let gap = 0, moved = 0;
const spread = () => { const [a, b] = [...live.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
sheet.addEventListener('pointerdown', e => { if (!mine) return; live.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { sheet.setPointerCapture(e.pointerId); } catch (x) {} if (live.size === 1) moved = 0; if (live.size === 2) { gap = spread(); moved = 99; } });
sheet.addEventListener('pointermove', e => {
  const q = live.get(e.pointerId); if (!q) return; const r = sheet.getBoundingClientRect(), k = W / sheet.offsetWidth, dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (live.size === 2) { const n = spread(); zoom = clamp(zoom * n / (gap || n), 1, 4); gap = n; $('#zoom').value = zoom; soon(); return; }
  if (moved < 7 || !r.width) return; const c = crop(KINDS[kind].win(height())); cx = c.x - dx * k / c.k / photo.width; cy = c.y - dy * k / c.k / photo.height; soon();
});
const up = e => {
  if (!live.delete(e.pointerId) || e.type === 'pointercancel') return; if (moved >= 7) { if (!live.size) minis(); return; }
  const k = W / sheet.offsetWidth, b = sheet.getBoundingClientRect(), T = KINDS[kind], w = T.win(height()), x = (e.clientX - b.left - (b.width - sheet.offsetWidth) / 2) * k, y = (e.clientY - b.top - (b.height - sheet.offsetHeight) / 2) * k;
  if (x < w.x || y < w.y || x > w.x + w.w || y > w.y + w.h) return; const c = crop(w); spot = { x: (c.sx + (x - w.x) / c.k) / photo.width, y: (c.sy + (y - w.y) / c.k) / photo.height }; if (!lensOn) { lensOn = true; $('#lens').checked = true; } all();
};
sheet.addEventListener('pointerup', up); sheet.addEventListener('pointercancel', up);
sheet.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || !mine) return; e.preventDefault(); if (e.shiftKey) { spot.x = clamp(spot.x + d[0] * .02, 0, 1); spot.y = clamp(spot.y + d[1] * .02, 0, 1); } else { const c = crop(KINDS[kind].win(height())); cx = c.x + d[0] * .02; cy = c.y + d[1] * .02; } all(); });
$('#zoom').addEventListener('input', e => { zoom = +e.target.value; soon(); }); $('#zoom').addEventListener('change', minis);
$('#lens').addEventListener('change', e => { lensOn = e.target.checked; all(); });
$('#kinds').addEventListener('change', e => { kind = +e.target.value; soon(); track('look:' + ['heritage', 'minimal', 'designer'][kind]); });
$('#size').addEventListener('change', e => { tall = e.target.value === 'story'; soon(); });
const typed = () => { all(); if (/[^\u0000-\u024F]/.test(line.value)) document.fonts.load('40px "Rozha One"', line.value).then(() => { artKey = ''; all(); }, () => {}); };      // Hindi letters load on first use
line.addEventListener('input', typed);
$('#ideas').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { line.value = line.value === b.textContent ? '' : b.textContent; typed(); } });

/* ---------- out ---------- */
const file = () => new Promise((ok, no) => sheet.toBlob(b => (b ? ok(new File([b], 'kamal-jewellers.jpg', { type: 'image/jpeg' })) : no(new Error('no image'))), 'image/jpeg', .93));
const ready = () => { if (mine) return true; said.textContent = 'Add your photo first.'; return false; };
$('#maker').addEventListener('submit', async e => {
  e.preventDefault(); if (!ready()) return;
  try { draw(); const a = document.createElement('a'), u = URL.createObjectURL(await file()); a.href = u; a.download = 'kamal-jewellers.jpg'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000); said.textContent = 'Saved. Tag us if you post it.'; track('look:save'); }
  catch (x) { said.textContent = 'Could not save it. Try a smaller photo.'; }
});
try { if (navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] })) { $('#share').hidden = false; $('#maker').classList.add('shares'); } } catch (e) {}
$('#share').addEventListener('click', async () => {
  if (!ready()) return;
  try { draw(); await navigator.share({ files: [await file()], text: handle() }); track('look:share'); } catch (x) { if (x.name !== 'AbortError') said.textContent = 'Sharing did not work here. Save it instead.'; }
});

/* ---------- start when the section is near: nobody pays for it who never gets there ---------- */
new IntersectionObserver(([e], io) => {
  if (!e.isIntersecting) return; io.disconnect(); flower.onload = () => { artKey = ''; all(); }; bell.onload = sample; bell.src = sheet.dataset.sample; flower.src = sheet.dataset.flower;
  Promise.all([document.fonts.load('40px "Rozha One"'), document.fonts.load('500 29px "Anek Latin"')]).then(() => { artKey = ''; all(); }, () => {});
}, { rootMargin: '120% 0px' }).observe(sheet);
window.KJLook = { refresh() { artKey = ''; all(); } };
})();
