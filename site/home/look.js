/* Kamal Jewellers: the photo templates on the homepage (#poster).
   One photo of the whole outfit goes into one of three templates, with a magnified close-up of the jewellery that
   the person picks by tapping it. Their own words are the headline; our name is a small credit. They choose the
   colours, the metal, the lettering, and drag the photo, the close-up and the words where they like.
   Everything happens on their own device: nothing is uploaded.

   A template (KINDS) says where the photo's window, the close-up and the words start out, and draws its frame with a
   hole for the photo. The frame, the close-up's rim and the lotus are drawn once per change; moving things only
   puts those pictures together again, so dragging stays smooth. */
(function () {
'use strict';
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const W = 1080, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TEXT = '"Anek Latin", system-ui, sans-serif';
const FACES = { classic: ['400', '"Rozha One", Georgia, serif', 1], script: ['400', '"Pinyon Script", "Snell Roundhand", cursive', 1.3], simple: ['600', TEXT, .86] };
const track = l => { if (window.kjTrack) window.kjTrack('tap', l); };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const rng = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

/* ---------- colours: light or deep grounds, always with the same metal and pearls ---------- */
const theme = (a, b, panel, soft, deep, ink, sub, veil) => ({ bg: [a, b], panel, soft, deep, ink, sub, veil });
const THEMES = {
  champagne: theme('#F3E1BE', '#E9CF9F', '#FFF6EA', '#E3B3A6', '#9C4A28', '#4A2A12', '#7A4E1E', '46,26,12'),
  pearl: theme('#FFFDF9', '#F5E8E1', '#FFFFFF', '#EFCFC4', '#B9775F', '#3A2010', '#8A5E17', '74,42,18'),
  rose: theme('#F3D3CB', '#E0AFA3', '#FFF5F0', '#D98F80', '#8E3B34', '#4A1A18', '#7A3A30', '84,28,30'),
  terracotta: theme('#B4603A', '#8C3F20', '#FBE9DA', '#E3A07A', '#7A2E14', '#FFF3E4', '#F6D9B0', '92,34,14'),
  bronze: theme('#4F2F16', '#2A170A', '#F6E6CF', '#D9A67A', '#7A3F20', '#FFF3DC', '#EBC98E', '34,18,8'),
  ruby: theme('#8A1830', '#560B1C', '#FCEBE6', '#E39AA0', '#7A1228', '#FFF1E6', '#F3CF9B', '74,8,24'),
  emerald: theme('#1E5C46', '#0E3728', '#F3F3E4', '#8FC0A4', '#14503A', '#FBF6E4', '#EBCF95', '8,44,32'),
  midnight: theme('#26335E', '#121A38', '#F1EFEF', '#A5AFD6', '#27366E', '#F8F3E8', '#E8CD98', '14,20,48'),
};
const METALS = {
  gold: ['#8A5A18', '#D9A650', '#FFEDBE', '#C08A35', '#8A5A18', '#E2B563', '#FFF3CF', '#A8702A'],
  rose: ['#8E4F3C', '#D99A82', '#FFE3D6', '#BC7A62', '#8E4F3C', '#E0A792', '#FFECE2', '#A8654E'],
  silver: ['#5F666E', '#AEB6BE', '#FFFFFF', '#8C949C', '#5F666E', '#C3CAD1', '#FFFFFF', '#7C848C'],
};
function matched() {      // the strongest colour in the middle of their photo, as a deep ground
  const c = canvas(60, 80), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(photo, photo.width * .2, photo.height * .2, photo.width * .6, photo.height * .7, 0, 0, 60, 80);
  const d = g.getImageData(0, 0, 60, 80).data, hue = new Array(36).fill(0);
  for (let i = 0; i < d.length; i += 4) { const [r, k, b] = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255], x = Math.max(r, k, b), n = Math.min(r, k, b), s = x - n; if (s < .16 || x < .15) continue; const h = (x === r ? ((k - b) / s + 6) % 6 : x === k ? (b - r) / s + 2 : (r - k) / s + 4) * 60; if (h > 14 && h < 42 && s < .42) continue; hue[Math.floor(h / 10) % 36] += s; }      // skin and sand don't count
  const best = hue.map((v, i) => v + .6 * (hue[(i + 1) % 36] + hue[(i + 35) % 36])), m = Math.max(...best); if (m < 12) return THEMES.champagne;
  const h = best.indexOf(m) * 10 + 5, q = canvas(1, 1).getContext('2d'); q.fillStyle = `hsl(${h} 55% 11%)`; q.fillRect(0, 0, 1, 1); const v = q.getImageData(0, 0, 1, 1).data;
  return theme(`hsl(${h} 46% 29%)`, `hsl(${h} 52% 16%)`, '#FBF3EA', `hsl(${h} 44% 74%)`, `hsl(${h} 50% 31%)`, '#FFF5E8', '#EBCF9A', `${v[0]},${v[1]},${v[2]}`);
}

/* ---------- drawing ---------- */
function foil(g, x0, y0, x1, y1) { const l = g.createLinearGradient(x0, y0, x1, y1), m = METALS[my.metal]; [0, .15, .27, .4, .54, .68, .8, 1].forEach((t, i) => l.addColorStop(t, m[i])); return l; }
const metal = () => METALS[my.metal][7];
const trace = (g, P, close = true) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
function along(P, step) {      // points at even distances along a line, each with the way out
  const out = []; let left = 0;
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!d) continue; let t = left; while (t < d) { out.push([a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d, (b[1] - a[1]) / d, -(b[0] - a[0]) / d]); t += step; } left = t - d; }
  return out;
}
const length = P => P.reduce((n, p, i) => n + (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
const even = (P, step) => { const L = length(P); return along(P, L / Math.max(3, Math.round(L / step)) + 1e-6); };
function pearl(g, x, y, r) { const l = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); l.addColorStop(0, '#FFFFFF'); l.addColorStop(.55, '#FBEFE4'); l.addColorStop(1, '#CDA98A'); g.fillStyle = l; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function logo(g, x, y, h, fill, letters = true) {      // x is the middle, y the top
  g.save(); g.translate(x, y); g.scale(h / (letters ? 301 : 217), h / (letters ? 301 : 217)); g.translate(-249, -106); g.fillStyle = fill === 'foil' ? foil(g, 138, 106, 360, 407) : fill;
  $$('#logo path').slice(0, letters ? 9 : 8).forEach(p => g.fill(new Path2D(p.getAttribute('d')))); g.restore();
}
const handle = () => ((($('#insta') || {}).textContent || '').match(/@[\w.]+/) || ['@jewellery_by_kamal'])[0];
// our name, small: the same line in every template
function credit(g, x, y, align, ink) {
  const s = `Kamal Jewellers  ${handle()}`; g.font = `500 25px ${TEXT}`; g.textBaseline = 'alphabetic'; const w = g.measureText(s).width + 44, x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  logo(g, x0 + 15, y - 31, 40, ink); g.fillStyle = ink; g.textAlign = 'left'; g.fillText(s, x0 + 44, y);
}

/* ---------- the close-up's outline ---------- */
function outline(shape, r) {      // round its own middle
  if (shape === 'square') return [[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]];
  const P = [], [a, b] = shape === 'oval' ? [r * .9, r * 1.17] : [r, r];
  if (shape === 'petal') { for (let i = 0; i <= 160; i++) { const t = i / 160 * TAU - Math.PI / 2, up = Math.max(0, -Math.sin(t)); P.push([Math.cos(t) * r * (1 - .2 * Math.pow(up, 3)), Math.sin(t) * r * (1 + .42 * Math.pow(up, 9))]); } return P; }
  for (let i = 0; i <= 160; i++) { const t = i / 160 * TAU; P.push([Math.cos(t) * a, Math.sin(t) * b]); } return P;
}
const grown = (P, d) => { const q = P.map((p, i) => { const a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length], l = Math.hypot(p[0], p[1]) || 1; return P.length < 8 ? [p[0] + Math.sign(p[0]) * d, p[1] + Math.sign(p[1]) * d] : [p[0] + p[0] / l * d, p[1] + p[1] / l * d]; }); return q; };

/* ---------- the three templates ---------- */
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
// 1. Heritage: a cusped arch, inlaid corners, a pendant
const HERITAGE = {
  theme: 'champagne', shape: 'round', win: H => ({ x: 150, y: 128, w: 780, h: H - 560 }), lens: H => ({ x: W / 2, y: H - 440, r: 122 }),
  words: H => ({ x: W / 2, y: H - 132, w: 800, h: 112, size: 58, align: 'center' }),
  frame(g, H, T) {
    const w = this.win(H), A = arch(w.x + 22, w.y + 22, w.w - 44, w.h - 22, 262), px = w.x - 34, py = w.y - 52, pw = w.w + 68, ph = w.h + 52;
    const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, T.bg[0]); l.addColorStop(1, T.bg[1]); g.fillStyle = l; g.fillRect(0, 0, W, H);
    g.strokeStyle = metal(); g.globalAlpha = .26; g.lineWidth = 2; for (let y = 0; y <= H + 60; y += 60) for (let x = (y / 60 % 2) * 30; x <= W + 60; x += 60) { g.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 14 : 30; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = T.panel; g.fillRect(px, py, pw, ph);
    for (let y = py + 24, i = 0; y < py + 420; y += 26, i++) for (let x = px + 24 + (i % 2) * 15; x < px + pw - 10; x += 30) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.globalAlpha = i % 2 ? .75 : .45; g.fillStyle = i % 2 ? T.soft : metal(); g.fillRect(-4, -4, 8, 8); g.restore(); }
    [px + 92, px + pw - 92].forEach(x => { g.fillStyle = T.panel; g.beginPath(); g.ellipse(x, py + 88, 78, 74, 0, 0, TAU); g.fill(); g.strokeStyle = foil(g, x - 78, py, x + 78, py + 160); g.lineWidth = 5; g.stroke(); logo(g, x, py + 38, 100, 'foil', false); });
    g.save(); g.globalCompositeOperation = 'destination-out'; trace(g, A); g.fill(); g.restore();
    g.lineJoin = 'round'; trace(g, A, false); g.strokeStyle = T.deep; g.lineWidth = 22; g.stroke(); g.strokeStyle = foil(g, w.x, w.y, w.x + w.w, w.y + w.h); g.lineWidth = 17; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.5; g.stroke();
    along(A, 21).forEach(([x, y, nx, ny]) => pearl(g, x + nx * 21, y + ny * 21, 6.6));
    g.strokeStyle = foil(g, px, py, px + pw, py + ph); g.lineWidth = 9; g.strokeRect(px, py, pw, ph); g.strokeStyle = T.deep; g.lineWidth = 2; g.strokeRect(px - 9, py - 9, pw + 18, ph + 18);
    g.strokeStyle = foil(g, 0, 0, W, H); g.lineWidth = 12; g.strokeRect(30, 30, W - 60, H - 60); g.strokeStyle = metal(); g.lineWidth = 2; g.strokeRect(46, 46, W - 92, H - 92);
    [[46, 46, 0], [W - 46, 46, 1], [W - 46, H - 46, 2], [46, H - 46, 3]].forEach(([x, y, q]) => { g.save(); g.translate(x, y); g.rotate(q * Math.PI / 2); for (let i = 0; i < 5; i++) { g.save(); g.rotate(i / 4 * Math.PI / 2); g.beginPath(); g.moveTo(8, 0); g.quadraticCurveTo(26, -13, 50, 0); g.quadraticCurveTo(26, 13, 8, 0); g.fillStyle = i % 2 ? T.soft : T.panel; g.fill(); g.strokeStyle = metal(); g.lineWidth = 2.4; g.stroke(); g.restore(); } g.restore(); pearl(g, x, y, 10); });
    credit(g, W / 2, H - 76, 'center', T.ink);
  },
  rim(g, P, r, T) {
    const k = r / 122; even(grown(P, 8), 41 * k).forEach(([x, y, nx, ny], i) => { g.save(); g.translate(x, y); g.rotate(Math.atan2(ny, nx) + Math.PI / 2); g.scale(k, k); g.beginPath(); g.moveTo(-19, 2); g.quadraticCurveTo(-23, -26, 0, -47); g.quadraticCurveTo(23, -26, 19, 2); g.closePath(); g.fillStyle = i % 2 ? T.panel : T.soft; g.fill(); g.strokeStyle = metal(); g.lineWidth = 4; g.stroke(); pearl(g, 0, -54, 8); g.restore(); });
    hole(g, P); ringed(g, P, r, 18 * k, T.deep);
  },
};
// 2. Minimal: one large photo off the edge, plenty of ground, a clean close-up
const MINIMAL = {
  theme: 'plain', shape: 'square', win: H => ({ x: 236, y: 0, w: W - 236, h: H - 236 }), lens: H => ({ x: 236, y: H - 372, r: 164 }),
  words: H => ({ x: 72, y: H - 104, w: 936, h: 96, size: 66, align: 'left' }),
  frame(g, H, T) {
    const w = this.win(H); g.fillStyle = T.bg[0]; g.fillRect(0, 0, W, H); g.clearRect(w.x, w.y, w.w, w.h);
    g.fillStyle = foil(g, 0, 0, 0, H); g.fillRect(118, 72, 3, H - 236 - 372 + 60); credit(g, 72, H - 52, 'left', T.sub);
  },
  rim(g, P, r, T) { g.fillStyle = T.bg[0]; trace(g, grown(P, 16)); g.fill(); hole(g, P); },
};
// 3. Designer: a cover. Torn gilded edges, a deep fade for the words, and the close-up rising out of the lotus
const flower = new Image();
const DESIGNER = {
  theme: 'bronze', shape: 'oval', win: H => ({ x: 0, y: 0, w: W, h: H }), lens: H => ({ x: W - 262, y: H - 442, r: 178 }),
  words: H => ({ x: 74, y: H - 128, w: my.lotus ? 430 : 900, h: 330, size: 108, align: 'left', foil: true }),
  frame(g, H, T) {
    const r = rng(23), l = g.createLinearGradient(0, H - 640, 0, H); l.addColorStop(0, `rgba(${T.veil},0)`); l.addColorStop(.62, `rgba(${T.veil},.74)`); l.addColorStop(1, `rgba(${T.veil},.95)`); g.fillStyle = l; g.fillRect(0, H - 640, W, 640);
    const edge = [], side = (x0, y0, x1, y1, nx, ny) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 16); for (let i = 0; i < n; i++) { const t = i / n, d = 38 + Math.sin(i * .19 + x0) * 9 + Math.sin(i * .53) * 4 + r() * 8; edge.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]); } };
    side(0, 0, W, 0, 0, 1); side(W, 0, W, H, -1, 0); side(W, H, 0, H, 0, -1); side(0, H, 0, 0, 1, 0);
    g.beginPath(); g.rect(0, 0, W, H); edge.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](clamp(x, 24, W - 24), clamp(y, 24, H - 24))); g.closePath(); g.fillStyle = foil(g, 0, 0, W, H); g.fill('evenodd');
    if (my.flakes) for (let i = 0; i < 130; i++) { const t = r() * 4, d = 44 + Math.pow(r(), 2.8) * 170, q = r(), x = t < 1 ? q * W : t < 2 ? W - d : t < 3 ? q * W : d, y = t < 1 ? d : t < 2 ? q * H : t < 3 ? H - d : q * H, s = 3 + r() * 11, a = r() * TAU, sh = Array.from({ length: 5 }, () => .5 + r() * .7); if (x < 640 && y > H - 460) continue; g.fillStyle = METALS[my.metal][[2, 1, 7][i % 3]]; g.beginPath(); sh.forEach((m, k) => g.lineTo(x + Math.cos(a + k * 1.257) * m * s, y + Math.sin(a + k * 1.257) * m * s)); g.fill(); }
    credit(g, 74, H - 74, 'left', T.sub);
  },
  rim(g, P, r, T) { hole(g, P); ringed(g, P, r, 18 * r / 178, T.deep); even(grown(P, 30 * r / 178), 25 * r / 178).forEach(([x, y]) => pearl(g, x, y, 10 * r / 178)); },
  top(g, H) {      // the lotus stands in front of the close-up
    if (!my.lotus || !flower.width) return; const w = 640, h = w * flower.height / flower.width, x = W - 248 - w / 2; let f = flower;
    if (my.metal === 'silver') { f = canvas(w, h); const q = f.getContext('2d'); q.drawImage(flower, 0, 0, w, h); q.globalCompositeOperation = 'saturation'; q.fillStyle = '#888'; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'destination-in'; q.drawImage(flower, 0, 0, w, h); }
    g.save(); g.shadowColor = 'rgba(20,8,0,.5)'; g.shadowBlur = 40; g.beginPath(); g.rect(24, 0, W - 48, H - 24); g.clip(); g.drawImage(f, x, H - 352, w, h); g.restore();
  },
};
const KINDS = [HERITAGE, MINIMAL, DESIGNER], NAMES = ['heritage', 'minimal', 'designer'];
THEMES.plain = theme('#FFFCF7', '#FFFCF7', '#FFFFFF', '#EFCFC4', '#B9775F', '#2E1A0C', '#8A5E17', '46,26,12');
function hole(g, P) { g.save(); g.globalCompositeOperation = 'destination-out'; trace(g, P); g.fill(); g.restore(); }
function ringed(g, P, r, w, deep) { const Q = grown(P, w * .3); g.lineJoin = 'round'; trace(g, Q); g.strokeStyle = deep; g.lineWidth = w + 5; g.stroke(); g.strokeStyle = foil(g, -r, -r, r, r); g.lineWidth = w; g.stroke(); }

/* ---------- the picture being made ---------- */
const sheet = $('#sheet'), said = $('#said'), PLACE = { lx: 0, ly: 0, tx: 0, ty: 0 };
const my = { kind: 0, tall: false, theme: 'auto', metal: 'gold', face: 'classic', big: 1, lens: true, shape: 'auto', size: 1, lotus: true, flakes: true, title: '', sub: '', who: '' };
const places = {}, place = (k = my.kind, t = my.tall) => places[k + (t ? 't' : '')] || (places[k + (t ? 't' : '')] = { ...PLACE });      // what they dragged, kept for each template and size
let photo = null, mine = false, zoom = 1, cx = .5, cy = .4, spot = { x: .5, y: .2 }, own = null, layers = {}, box = null, grab = '';
const height = (t = my.tall) => (t ? 1920 : 1350), colours = k => (my.theme === 'auto' ? THEMES[KINDS[k].theme] : my.theme === 'match' ? own || (own = matched()) : THEMES[my.theme]);
// what the photo's window shows, in photo pixels. x and y are the middle after keeping the window full; cx and cy stay
// as the person left them, so looking at another template never moves the photo
function crop(w) { const k = Math.max(w.w / photo.width, w.h / photo.height) * zoom, sw = w.w / k, sh = w.h / k, x = clamp(cx, sw / 2 / photo.width, 1 - sw / 2 / photo.width), y = clamp(cy, sh / 2 / photo.height, 1 - sh / 2 / photo.height); return { k, x, y, sw, sh, sx: x * photo.width - sw / 2, sy: y * photo.height - sh / 2 }; }
function lensAt(k, H, t) { const T = KINDS[k], z = T.lens(H), p = place(k, t), r = z.r * my.size; return { x: clamp(z.x + p.lx, 40, W - 40), y: clamp(z.y + p.ly, 40, H - 40), r, shape: my.shape === 'auto' ? T.shape : my.shape }; }

// their words: a title, a second line, their own name. Shrinks to its space, two lines at most
function setWords(g, k, H, t, T) {
  const S = KINDS[k].words(H), p = place(k, t), [weight, family, scale] = FACES[my.face], title = my.title.trim() || (mine ? '' : 'My sister’s sangeet'), rest = [my.sub.trim(), my.who.trim() && (/^@/.test(my.who.trim()) ? my.who.trim() : '@' + my.who.trim())].filter(Boolean).join('   ');
  if (!title && !rest) return null;
  const wrap = z => { g.font = `${weight} ${z}px ${family}`; const L = []; let l = ''; title.split(/\s+/).forEach(x => { const n = l ? l + ' ' + x : x; if (l && g.measureText(n).width > S.w) { L.push(l); l = x; } else l = n; }); if (l) L.push(l); return L; };
  let z = S.size * scale * my.big, L = title ? wrap(z) : []; const small = clamp(S.size * .5, 28, 40), room = Math.max(S.h, S.h * my.big) - (rest ? small * 1.35 : 0);
  while (title && z > 24 && (L.length * z * 1.02 > room || L.length > (S.h > 200 ? 3 : 2) || L.some(l => g.measureText(l).width > S.w))) { z -= 2; L = wrap(z); }
  const tw = Math.max(1, ...L.map(l => g.measureText(l).width)), h = L.length * z * 1.02 + (rest ? small * 1.35 : 0); g.font = `600 ${small}px ${TEXT}`; const w = Math.max(tw, rest ? Math.min(S.w, g.measureText(rest).width) : 0);
  const x = clamp(S.x + p.tx, S.align === 'center' ? w / 2 + 30 : 30, S.align === 'center' ? W - w / 2 - 30 : Math.max(30, W - w - 30)), y = clamp(S.y + p.ty, h + 20, H - 30), moved = Math.abs(p.ty) + Math.abs(p.tx) > 60 && k !== 2;
  g.save(); g.textAlign = S.align; g.textBaseline = 'alphabetic'; const over = S.foil || (moved && y - h / 2 < KINDS[k].win(H).y + KINDS[k].win(H).h && y > KINDS[k].win(H).y); if (over) { g.shadowColor = 'rgba(20,8,0,.62)'; g.shadowBlur = 22; g.shadowOffsetY = 3; }
  const left = S.align === 'center' ? x - w / 2 : x; g.font = `${weight} ${z}px ${family}`; g.fillStyle = S.foil ? foil(g, left, y - h, left + Math.max(300, w), y) : over ? '#FFF9EE' : T.ink; L.forEach((l, i) => g.fillText(l, x, y - h + z * .84 + i * z * 1.02));
  if (rest) { let q = small; g.font = `600 ${q}px ${TEXT}`; while (q > 18 && g.measureText(rest).width > S.w) g.font = `600 ${--q}px ${TEXT}`; g.fillStyle = S.foil || over ? '#FFF3DC' : T.sub; g.fillText(rest, x, y - small * .24); }
  g.restore(); return { x: left, y: y - h, w, h };
}
const layer = (w, h, s, draw) => { const c = canvas(w * s, h * s), g = c.getContext('2d'); g.scale(s, s); draw(g); return c; };
function build(k, H, s) { const T = colours(k), K = KINDS[k]; return { frame: layer(W, H, s, g => K.frame(g, H, T)), top: K.top ? layer(W, H, s, g => K.top(g, H)) : null }; }
function rimOf(k, L, s) { const R = L.r * 1.9 + 20; return { R, c: layer(R * 2, R * 2, s, g => { g.translate(R, R); KINDS[k].rim(g, outline(L.shape, L.r), L.r, colours(k)); }) }; }
function compose(g, k, H, t, parts, rim) {
  const K = KINDS[k], w = K.win(H), c = crop(w); g.drawImage(photo, c.sx, c.sy, c.sw, c.sh, w.x, w.y, w.w, w.h); g.drawImage(parts.frame, 0, 0, W, H);
  if (my.lens) {
    const L = lensAt(k, H, t), P = outline(L.shape, L.r), ry = Math.max(...P.map(p => Math.abs(p[1]))) + 2, rx = Math.max(...P.map(p => Math.abs(p[0]))) + 2, half = Math.min(photo.width, photo.height) * .13 * Math.sqrt(my.size) / Math.sqrt(zoom), hy = half * ry / rx, x = clamp(spot.x * photo.width, half, photo.width - half), y = clamp(spot.y * photo.height, hy, photo.height - hy);
    g.save(); g.translate(L.x, L.y); g.save(); trace(g, P); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(photo, x - half, y - hy, half * 2, hy * 2, -rx, -ry, rx * 2, ry * 2); g.restore(); g.drawImage(rim.c, -rim.R, -rim.R, rim.R * 2, rim.R * 2); g.restore();
  }
  if (parts.top) g.drawImage(parts.top, 0, 0, W, H);
  return setWords(g, k, H, t, colours(k));
}
const keep = (name, key, make) => { const l = layers[name]; return l && l.key === key ? l.v : (layers[name] = { key, v: make() }).v; };
function draw(marks = true) {
  if (!photo) return; const H = height(), k = my.kind, base = [k, my.tall, my.theme, my.metal, own && own.bg[0]].join(); if (sheet.height !== H) sheet.height = H;
  const parts = keep('parts', [base, my.lotus, my.flakes, flower.width, handle()].join(), () => build(k, H, 1)), rim = keep('rim', [base, my.shape, my.size].join(), () => rimOf(k, lensAt(k, H, my.tall), 1));
  const g = sheet.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); box = compose(g, k, H, my.tall, parts, rim);
  if (marks && grab && grab !== 'photo') { const L = lensAt(k, H, my.tall), b = grab === 'words' ? box : { x: L.x - L.r, y: L.y - L.r, w: L.r * 2, h: L.r * 2 }; if (b) { g.setLineDash([14, 10]); g.lineWidth = 7; g.strokeStyle = 'rgba(46,26,12,.55)'; g.strokeRect(b.x - 18, b.y - 18, b.w + 36, b.h + 36); g.lineWidth = 4; g.strokeStyle = '#FFFCF7'; g.strokeRect(b.x - 18, b.y - 18, b.w + 36, b.h + 36); g.setLineDash([]); } }
}
let queued = 0; const soon = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; draw(); }); };
let later = 0; const minis = () => { clearTimeout(later); later = setTimeout(() => { if (photo) $$('#kinds canvas').forEach((c, k) => { const g = c.getContext('2d'), s = c.width / W; g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, W, 1350); compose(g, k, 1350, false, build(k, 1350, s), rimOf(k, lensAt(k, 1350, false), s * 2)); }); }, 180); };
const all = () => { soon(); minis(); };

// until they add a photo: one of the shop's own, or the drawn jhumka, so each template can be judged
const bell = new Image(); let near = false, tries = [], shown = false;
async function example(list) {
  if (list) tries = list; if (!near || shown || !tries.length) return; shown = true;
  for (const u of tries) {      // the first one large enough to print
    const im = new Image(); im.src = u; try { await im.decode(); } catch (e) { continue; } if (im.naturalWidth < 900 || mine) continue;
    const c = canvas(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); photo = c; cy = .5; spot = { x: .5, y: .62 }; layers = {}; all(); return;
  }
  shown = false;
}
function sample() {
  if (mine || shown || !bell.width) return; const c = canvas(1200, 1600), g = c.getContext('2d'), l = g.createRadialGradient(600, 620, 80, 600, 800, 1100); l.addColorStop(0, '#FFFDFA'); l.addColorStop(.55, '#F3DDD2'); l.addColorStop(1, '#DDB49C'); g.fillStyle = l; g.fillRect(0, 0, 1200, 1600);
  const h = 1180; g.drawImage(bell, 600 - h * bell.width / bell.height / 2, 210, h * bell.width / bell.height, h); photo = c; spot = { x: .5, y: .5 }; all();
}
async function load(file) {
  if (!file) return; const url = URL.createObjectURL(file), im = new Image(); im.src = url;
  try {
    await im.decode(); const k = Math.min(1, 2600 / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(im.naturalWidth * k, im.naturalHeight * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
    photo = c; mine = true; own = null; layers = {}; zoom = 1; cx = .5; cy = .4; spot = { x: .5, y: .2 }; $('#zoom').value = 1; $('#poster').classList.add('has'); said.textContent = ''; all(); track('look:photo');
    requestAnimationFrame(() => $('.frame').scrollIntoView({ block: innerWidth > 800 ? 'nearest' : 'start', behavior: 'smooth' }));
  } catch (e) { said.textContent = 'That photo could not be opened. Try a JPG or PNG.'; }
  URL.revokeObjectURL(url);
}
['#shoot', '#pic'].forEach(s => $(s).addEventListener('change', e => { load(e.target.files[0]); e.target.value = ''; }));

/* ---------- moving things: drag whatever you touch, pinch to zoom, tap the jewellery for the close-up ---------- */
const live = new Map(); let gap = 0, moved = 0;
const spread = () => { const [a, b] = [...live.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
const point = e => { const b = sheet.getBoundingClientRect(), k = W / b.width; return [(e.clientX - b.left) * k, (e.clientY - b.top) * k, k]; };
function under(x, y) {      // the words, then the close-up, then the photo
  const L = lensAt(my.kind, height(), my.tall), s = 26; if (box && x > box.x - s && x < box.x + box.w + s && y > box.y - s && y < box.y + box.h + s) return 'words';
  return my.lens && Math.hypot(x - L.x, y - L.y) < L.r * 1.12 ? 'lens' : 'photo';
}
sheet.addEventListener('pointerdown', e => { if (!mine) return; live.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { sheet.setPointerCapture(e.pointerId); } catch (x) {} if (live.size === 1) { moved = 0; const [x, y] = point(e); grab = under(x, y); } if (live.size === 2) { gap = spread(); moved = 99; grab = 'photo'; } });
sheet.addEventListener('pointermove', e => {
  const q = live.get(e.pointerId); if (!q) return; const k = W / sheet.getBoundingClientRect().width, dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (live.size === 2) { const n = spread(); zoom = clamp(zoom * n / (gap || n), 1, 4); gap = n; $('#zoom').value = zoom; soon(); return; }
  if (moved >= 7) shift(dx * k, dy * k);
});
function shift(dx, dy) {
  const p = place(); if (grab === 'words') { p.tx = clamp(p.tx + dx, -W, W); p.ty = clamp(p.ty + dy, -1900, 200); } else if (grab === 'lens') { p.lx += dx; p.ly += dy; }
  else { const c = crop(KINDS[my.kind].win(height())); cx = c.x - dx / c.k / photo.width; cy = c.y - dy / c.k / photo.height; } $('#back').hidden = false; soon();
}
const up = e => {
  if (!live.delete(e.pointerId)) return; const was = grab; if (!live.size) grab = ''; soon(); if (e.type === 'pointercancel') return; if (moved >= 7) { if (!live.size) minis(); return; }
  if (was !== 'photo') return; const [x, y] = point(e), w = KINDS[my.kind].win(height()); if (x < w.x || y < w.y || x > w.x + w.w || y > w.y + w.h) return;
  const c = crop(w); spot = { x: (c.sx + (x - w.x) / c.k) / photo.width, y: (c.sy + (y - w.y) / c.k) / photo.height }; if (!my.lens) { my.lens = true; $('#lens').checked = true; } all();
};
sheet.addEventListener('pointerup', up); sheet.addEventListener('pointercancel', up);
// the same with a keyboard: M picks what the arrows move
const WHAT = { photo: 'the photo', lens: 'the close-up', words: 'the words', spot: 'what the close-up shows' }; let keys = 'photo';
sheet.addEventListener('keydown', e => {
  if (!mine) return; if (e.key.toLowerCase() === 'm') { const o = Object.keys(WHAT); keys = o[(o.indexOf(keys) + 1) % o.length]; said.textContent = `Arrow keys now move ${WHAT[keys]}.`; grab = keys === 'spot' ? 'lens' : keys; soon(); return; }
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault();
  if (keys === 'spot') { spot.x = clamp(spot.x + d[0] * .015, 0, 1); spot.y = clamp(spot.y + d[1] * .015, 0, 1); } else { grab = keys; shift(d[0] * 24, d[1] * 24); } all();
});
sheet.addEventListener('blur', () => { grab = ''; soon(); });
$('#back').addEventListener('click', () => { Object.keys(places).forEach(k => delete places[k]); zoom = 1; cx = .5; cy = .4; $('#zoom').value = 1; $('#back').hidden = true; all(); });

/* ---------- the choices ---------- */
const tabs = $$('#tabs [role=tab]'), show = t => tabs.forEach(b => { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('#' + b.getAttribute('aria-controls')).hidden = !on; });
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) show(b); });
$('#tabs').addEventListener('keydown', e => { const i = tabs.indexOf(document.activeElement), n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (i < 0 || !n) return; e.preventDefault(); const t = tabs[(i + n + tabs.length) % tabs.length]; show(t); t.focus(); });
$('#themes').innerHTML = [['auto', 'The template’s own', ''], ['match', 'Match my outfit', '']].concat(Object.keys(THEMES).filter(k => k !== 'plain').map(k => [k, k[0].toUpperCase() + k.slice(1), `linear-gradient(135deg,${THEMES[k].bg[0]},${THEMES[k].bg[1]})`]))
  .map(([v, n, bg]) => `<label><input type="radio" name="theme" value="${v}"${v === 'auto' ? ' checked' : ''} /><i class="${v}" style="${bg ? 'background:' + bg : ''}"></i><span>${n}</span></label>`).join('');
const words = () => { my.title = $('#went').value; my.sub = $('#sub').value; my.who = $('#who').value; all(); if (/[^\u0000-\u024F]/.test(my.title)) document.fonts.load('40px "Rozha One"', my.title).then(all, () => {}); };      // Hindi letters load on first use
['#went', '#sub', '#who'].forEach(s => $(s).addEventListener('input', words));
$('#ideas').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { $('#went').value = $('#went').value === b.textContent ? '' : b.textContent; words(); } });
const SCRIPT = 'https://fonts.googleapis.com/css2?family=Pinyon+Script&display=swap';
const on = { kind: v => { my.kind = +v; track('look:' + NAMES[my.kind]); }, size: v => { my.tall = v === 'story'; }, theme: v => { my.theme = v; if (v === 'match' && !mine) said.textContent = 'Add your photo and this picks a colour from it.'; }, metal: v => { my.metal = v; }, shape: v => { my.shape = v; },
  face: v => { my.face = v; if (v === 'script') { if (!$('#pinyon')) document.head.append(Object.assign(document.createElement('link'), { id: 'pinyon', rel: 'stylesheet', href: SCRIPT, onload: () => document.fonts.load('60px "Pinyon Script"').then(all, () => {}) })); else document.fonts.load('60px "Pinyon Script"').then(all, () => {}); } } };
$('#maker').addEventListener('change', e => { const f = on[e.target.name]; if (f) { f(e.target.value); all(); } });
[['#lens', 'lens'], ['#lotusOn', 'lotus'], ['#flakesOn', 'flakes']].forEach(([s, k]) => $(s).addEventListener('change', e => { my[k] = e.target.checked; all(); }));
[['#zoom', v => { zoom = v; }], ['#big', v => { my.big = v; }], ['#lsize', v => { my.size = v; }]].forEach(([s, f]) => { $(s).addEventListener('input', e => { f(+e.target.value); soon(); }); $(s).addEventListener('change', minis); });

/* ---------- out ---------- */
const file = () => new Promise((ok, no) => { draw(false); sheet.toBlob(b => (b ? ok(new File([b], 'kamal-jewellers.jpg', { type: 'image/jpeg' })) : no(new Error('no image'))), 'image/jpeg', .93); });
const ready = () => { if (mine) return true; said.textContent = 'Add your photo first.'; return false; };
$('#maker').addEventListener('submit', async e => {
  e.preventDefault(); if (!ready()) return;
  try { const a = document.createElement('a'), u = URL.createObjectURL(await file()); a.href = u; a.download = 'kamal-jewellers.jpg'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000); said.textContent = 'Saved. Tag us if you post it.'; track('look:save'); }
  catch (x) { said.textContent = 'Could not save it. Try a smaller photo.'; }
});
try { if (navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] })) { $('#share').hidden = false; $('#maker').classList.add('shares'); } } catch (e) {}
$('#share').addEventListener('click', async () => {
  if (!ready()) return;
  try { await navigator.share({ files: [await file()], text: handle() }); track('look:share'); } catch (x) { if (x.name !== 'AbortError') said.textContent = 'Sharing did not work here. Save it instead.'; }
});

/* ---------- start when the section is near: nobody pays for it who never gets there ---------- */
new IntersectionObserver(([e], io) => {
  if (!e.isIntersecting) return; io.disconnect(); near = true; example(); flower.onload = all; bell.onload = sample; bell.src = sheet.dataset.sample; flower.src = sheet.dataset.flower;
  Promise.all([document.fonts.load('40px "Rozha One"'), document.fonts.load('500 29px "Anek Latin"')]).then(() => { layers = {}; all(); }, () => {});
}, { rootMargin: '120% 0px' }).observe(sheet);
window.KJLook = { refresh() { layers = {}; all(); }, example }; dispatchEvent(new Event('kj-look'));
})();
