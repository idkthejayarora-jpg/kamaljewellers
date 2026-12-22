/* Kamal Jewellers, the brand site (index.html).
   Every line of text is a data-t slot in the page and can be changed in Studio → Homepage (content.brand).
   Contact details, hours, the shop photo and real pieces come from Studio and Karamkaro
   (/api/content, /api/feed). The 3D is film.js, loaded after the page and only on a real GPU. */
(function () {
'use strict';
const $ = (s, in_ = document) => in_.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const H = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)').matches, me = document.currentScript;
const track = l => { if (window.kjTrack) window.kjTrack('tap', l); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ramp = (p, a, b) => { const k = clamp((p - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const bronze = '#2E1A0C', white = '#FFFCF7';

/* ---------- the 3D ---------- */
const force = (location.search.match(/[?&]fx=(gl|off)/) || [])[1];
function gpu() {
  if (force) return force === 'gl';
  if (still || (navigator.connection && navigator.connection.saveData) || (navigator.deviceMemory && navigator.deviceMemory < 3)) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!gl) return false;
    const x = gl.getExtension('WEBGL_debug_renderer_info'), n = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    const l = gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(n);
  } catch (e) { return false; }
}
let film = null, bell = null, cine = gpu();
if (cine) H.classList.add('cine');       // before first paint: the film section takes its full length
function flat() { cine = false; if (film) film.stop(); if (bell) bell.stop(); film = bell = null; H.classList.remove('cine', 'live'); $('.hang').classList.remove('live'); ['#say', '#wear'].forEach(s => { $(s).style.opacity = ''; $(s).style.transform = ''; }); }
function start() {
  if (!cine) return;
  const s = document.createElement('script'); s.src = me.dataset.film;
  s.onerror = flat;
  s.onload = async () => {
    try {
      await Promise.race([document.fonts.load('44px "Rozha One"', '132'), new Promise(r => setTimeout(r, 1500))]);
      if (!cine) return;
      film = window.KJFilm.locker($('#cam'), { p: progress() });
      requestAnimationFrame(() => requestAnimationFrame(() => H.classList.add('live')));
      const near = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting || !cine) return; near.disconnect();
        try { bell = window.KJFilm.jhumka($('#jhumka')); requestAnimationFrame(() => requestAnimationFrame(() => $('.hang').classList.add('live'))); } catch (x) { console.warn(x); }
      }, { rootMargin: '80% 0px' }); near.observe($('#out'));
    } catch (e) { console.warn('3D unavailable, using the stills', e); flat(); }
  };
  document.head.append(s);
}
if (document.readyState === 'complete') start(); else addEventListener('load', start);
function progress() { const b = $('#film').getBoundingClientRect(); return clamp(-b.top / Math.max(1, b.height - innerHeight), 0, 1); }

/* ---------- scroll: the film, the nav, the line in the middle of the screen ---------- */
let lines = $$('#places li');
const nav = $('#nav'), out = $('#out'), inked = $$('[data-ink]');
let lastY = scrollY, queued = false;
function onScroll() {
  queued = false;
  const y = scrollY, dy = y - lastY, mid = innerHeight / 2; lastY = y;
  if (cine) {
    const p = progress(), a = 1 - ramp(p, .03, .17), b = ramp(p, .5, .66);
    if (film) film.set(p);
    $('#say').style.opacity = a; $('#say').style.transform = `translateY(${(1 - a) * -40}px)`;
    $('#wear').style.opacity = b; $('#wear').style.transform = `translateY(${(1 - b) * 50}px)`;
  }
  const box = out.getBoundingClientRect();
  if (lines.length && box.top < innerHeight && box.bottom > 0) {
    let best = lines[0], d = 1e9;
    lines.forEach(l => { const r = l.getBoundingClientRect(), k = Math.abs(r.top + r.height / 2 - mid); if (k < d) { d = k; best = l; } });
    if (!best.classList.contains('on')) {
      lines.forEach(l => l.classList.toggle('on', l === best));
      out.style.setProperty('--c', best.dataset.c); out.dataset.ink = best.dataset.i; out.classList.toggle('light', best.dataset.i === 'light');
    }
    if (bell && Math.abs(dy) < 400) bell.push(clamp(dy * .006, -.5, .5));
  }
  const under = inked.find(s => { const r = s.getBoundingClientRect(); return r.top <= 40 && r.bottom > 40; });
  nav.classList.toggle('dark', !!under && under.dataset.ink === 'dark');
  if (Math.abs(dy) > 3) nav.classList.toggle('up', dy > 0 && y > innerHeight * .6);
}
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); onScroll();

/* ---------- the jhumka: push it, hear it ---------- */
let audio;
function ring(k) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
    const t0 = audio.currentTime + .02, bus = audio.createGain(); bus.gain.value = .11 * k; bus.connect(audio.destination);
    for (let i = 0; i < 11; i++) {          // a handful of tiny bells, thinning out as it settles
      const t = t0 + i * .07 + Math.random() * .05 + i * i * .006, f = 2700 + Math.random() * 2300;
      [1, 2.76, 5.4].forEach((m, j) => {
        const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f * m > 16000 ? f : f * m;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((1 - i / 12) / (j * 2 + 1.5), t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + .5 / (j + 1));
        o.connect(g).connect(bus); o.start(t); o.stop(t + .55);
      });
    }
  } catch (e) {}
}
$('#push').addEventListener('click', () => { if (bell) bell.push(bell.angle > 0 ? -3.4 : 3.4); ring(1); track('jhumka'); });
{ let x0 = null, x = 0; const c = $('#jhumka');
  c.addEventListener('pointerdown', e => { x0 = x = e.clientX; });
  addEventListener('pointermove', e => { if (x0 === null || !bell) return; bell.push((e.clientX - x) * .035); x = e.clientX; }, { passive: true });
  addEventListener('pointerup', e => { if (x0 === null) return; const moved = Math.abs(e.clientX - x0) > 8; if (!moved && bell) bell.push(bell.angle > 0 ? -2.6 : 2.6); ring(.8); x0 = null; });
  addEventListener('pointercancel', () => { x0 = null; }); }

/* ---------- the words, each with its drawing ---------- */
const P = '#A8702A', G = '#EBC27A', E = '#DDA08D', W = '#FFFDF9', K = '#4A2A12';
const c = (x, y, r, f, s = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${K}" stroke-width="${s}"/>`;
const d = (p, f, s = 3) => `<path d="${p}" fill="${f}" stroke="${K}" stroke-width="${s}" stroke-linejoin="round" stroke-linecap="round"/>`;
const around = (n, r, cx, cy, fn, a0 = 0, a1 = 360) => Array.from({ length: n }, (_, i) => { const a = (a0 + (a1 - a0) * i / (a1 - a0 === 360 ? n : n - 1)) * Math.PI / 180; return fn(+(cx + Math.cos(a) * r).toFixed(1), +(cy + Math.sin(a) * r).toFixed(1), a * 180 / Math.PI); }).join('');
const row = (n, x0, x1, y, r, f) => Array.from({ length: n }, (_, i) => c(+(x0 + (x1 - x0) * i / (n - 1)).toFixed(1), y, r, f, 2.5)).join('');
const drop = (x, y, a, w, h, f) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 ${-h}C${w} ${-h * .3} ${w} ${h * .5} 0 ${h * .6}C${-w} ${h * .5} ${-w} ${-h * .3} 0 ${-h}Z" fill="${f}" stroke="${K}" stroke-width="3"/>`;
const ART = [
  // Jhumka
  around(10, 24, 100, 34, (x, y) => c(x, y, 5, W, 2.5)) + c(100, 34, 19, G) + c(100, 34, 9, P) + d('M100 60v14', 'none', 4) + d('M42 136C42 96 70 76 100 76s58 20 58 60z', G) + d('M64 130c0-22 8-34 16-40M136 130c0-22-8-34-16-40M100 130V88', 'none') + drop(100, 116, 0, 9, 18, P) + drop(72, 119, -10, 7, 14, E) + drop(128, 119, 10, 7, 14, E) + d('M36 136h128v12H36z', P) + row(9, 42, 158, 160, 7, W) + c(100, 180, 9, G),
  // Kundan
  around(8, 58, 100, 100, (x, y, a) => drop(x, y, a + 90, 19, 30, G)) + around(8, 58, 100, 100, (x, y, a) => drop(x, y, a + 90, 11, 20, W)) + c(100, 100, 32, G) + d('M100 78l19 11v22l-19 11-19-11V89z', W) + d('M100 78v44M81 89l38 22M119 89l-38 22', 'none', 2),
  // Meenakari
  d('M136 20c-8 24 36 42 36 90 0 40-32 68-72 68s-70-28-70-66c0-42 40-56 68-60 18-4 34-14 38-32z', G, 4) + around(8, 40, 100, 116, (x, y, a) => drop(x, y, a + 90, 11, 21, Math.round(a / 45) % 2 ? E : P)) + around(8, 15, 100, 116, (x, y) => c(x, y, 5, W, 2)) + c(100, 116, 8, P, 2) + drop(140, 60, 20, 7, 15, E),
  // Polki
  d('M58 44l44-18 40 14 26 38-10 48-38 42-50 2-38-36-2-50z', G, 4) + d('M66 56l36-16 32 12 20 30-8 38-30 34-40 2-30-30-2-40z', W) + d('M66 56l34 26 34-30M100 82l54 0M100 82l-12 40-42 4M88 122l-12 34M88 122l58-2M100 82l-56 4', 'none', 2),
  // Chandbali
  d('M100 14v24', 'none', 4) + c(100, 16, 9, G) + d('M40 66a62 62 0 1 0 120 0a44 44 0 1 1-120 0z', G, 4) + around(9, 53, 100, 92, (x, y) => c(x, y, 5, P, 2), 22, 158) + around(11, 72, 100, 90, (x, y) => c(x, y, 7, W, 2.5), 6, 174) + drop(100, 74, 0, 18, 32, E) + drop(100, 76, 0, 8, 15, W),
  // Haathphool
  [30, 66, 100, 134, 170].map((x, i) => d(`M100 100L${x} ${[62, 34, 26, 34, 62][i]}`, 'none', 3) + c(x, [56, 28, 20, 28, 56][i], 11, i % 2 ? P : G)).join('') + d('M100 100L52 168M100 100l48 68M100 100v72', 'none', 3) + around(8, 20, 100, 98, (x, y, a) => drop(x, y, a + 90, 9, 17, P)) + c(100, 98, 11, G) + d('M36 160c40 18 88 18 128 0v18c-40 18-88 18-128 0z', G) + [62, 100, 138].map(x => c(x, x === 100 ? 182 : 178, 5, E, 2)).join(''),
  // Maang tikka
  Array.from({ length: 8 }, (_, i) => c(100, 10 + i * 11, 5, i % 2 ? W : G, 2.5)).join('') + d('M100 92c28 0 46 20 46 42s-20 38-46 38-46-16-46-38 18-42 46-42z', G, 4) + drop(100, 136, 0, 17, 30, P) + around(5, 32, 100, 132, (x, y) => c(x, y, 6, E, 2), 20, 160) + [70, 85, 100, 115, 130].map((x, i) => c(x, [172, 180, 184, 180, 172][i], 7, W, 2.5)).join('')
];
$$('#dl dt').forEach((dt, i) => dt.insertAdjacentHTML('afterend', `<svg viewBox="0 0 200 200" aria-hidden="true">${ART[i]}</svg>`));

/* ---------- the poster ---------- */
const INKS = [['Pearl', '#F6E9E4', bronze], ['Champagne', '#EFDAB2', bronze], ['Gold', '#D6A555', bronze], ['Rose', '#E9C3B9', bronze], ['Terracotta', '#9C4A28', white], ['Bronze', '#3B2110', white]];
const cv = $('#sheet'), g = cv.getContext('2d'), went = $('#went'), said = $('#said');
let ink = 0, photo = null, tag = $('#say h1').textContent.replace(/\s+/g, ' ').trim(); const flower = new Image(); flower.onload = () => draw(); flower.src = 'film/bloom.webp';
$('#inks').innerHTML = INKS.map(([n, bg], i) => `<label title="${n}"><input type="radio" name="ink" id="ink${i}" value="${i}" aria-label="${n}"${i ? '' : ' checked'} /><span style="background:${bg}"></span></label>`).join('');
function wrap(text, w) { const L = []; let l = ''; text.split(/\s+/).forEach(x => { const n = l ? l + ' ' + x : x; if (l && g.measureText(n).width > w) { L.push(l); l = x; } else l = n; }); L.push(l); return L; }
function logoMark(x, y, h, f) {
  g.save(); g.translate(x, y); g.scale(h / 301, h / 301); g.translate(-138, -106); g.fillStyle = f;
  $$('#logo path').forEach(p => g.fill(new Path2D(p.getAttribute('d')))); g.restore();
}
function draw() {
  const [, bg, fg] = INKS[ink], W = 1080, HH = 1350, M = 72;
  const line = `“${went.value.trim() || '…'}”`;
  g.fillStyle = bg; g.fillRect(0, 0, W, HH); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const room = photo ? 400 : 640; let size = photo ? 124 : 176, L;
  do { size -= 4; g.font = `${size}px "Rozha One", Georgia, serif`; L = wrap(line, W - 2 * M); } while (size > 44 && (L.length * size * .96 > room || L.some(l => g.measureText(l).width > W - 2 * M)));
  if (photo) {
    const x = M, y = M, w = W - 2 * M, h = 690, k = Math.max(w / photo.width, h / photo.height), sw = w / k, sh = h / k;
    g.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) * .35, sw, sh, x, y, w, h);
    g.strokeStyle = ink === 2 ? bronze : '#C8963F'; g.lineWidth = 12; g.strokeRect(x, y, w, h);
  } else if (flower.width) { const w = 1040, h = w * flower.height / flower.width; g.drawImage(flower, 20, Math.max(M + L.length * size * .96 + 40, 560), w, h); }
  g.fillStyle = fg; const y0 = photo ? 790 : M; L.forEach((l, i) => g.fillText(l, M - 4, y0 + size * .84 + i * size * .96));
  const foot = photo ? 0 : 210;
  if (foot) { const f = g.createLinearGradient(0, HH - 420, 0, HH - 170); f.addColorStop(0, bg + '00'); f.addColorStop(1, bg); g.fillStyle = f; g.fillRect(0, HH - 420, W, 420); g.fillStyle = fg; }
  logoMark(M, HH - 152, 104, fg);
  g.font = '42px "Rozha One", Georgia, serif'; g.fillText('Kamal Jewellers', M + 92, HH - 92);
  g.font = '500 29px "Anek Latin", sans-serif'; g.fillText('Sadar Bazar, Delhi', M + 92, HH - 54);
  g.textAlign = 'right'; let t = 34; do { t -= 1; g.font = `${t}px "Rozha One", Georgia, serif`; } while (t > 16 && g.measureText(tag).width > 505); g.fillText(tag, W - M, HH - 74, 505);
  cv.setAttribute('aria-label', `Your poster: ${line} ${tag} Kamal Jewellers, Sadar Bazar, Delhi.`);
}
Promise.all([document.fonts.load('40px "Rozha One"'), document.fonts.load('500 29px "Anek Latin"')]).then(draw, draw);
// someone may still type in Hindi: the Devanagari half of the font loads only when it is first used
const typed = () => { draw(); document.fonts.load('40px "Rozha One"', went.value || ' ').then(draw, () => {}); };
let typedIn = false, picked = false; went.addEventListener('input', () => { typedIn = true; typed(); });
$('#ideas').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { typedIn = true; went.value = b.textContent; typed(); } });
$('#inks').addEventListener('change', e => { ink = +e.target.value; draw(); });
$('#pic').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  const url = URL.createObjectURL(f), im = new Image(); im.src = url;
  try { await im.decode(); photo = im; picked = true; $('#picl').textContent = 'Change the photo'; said.textContent = ''; draw(); }
  catch (x) { said.textContent = 'That photo could not be opened. Try a JPG or PNG.'; }
});
const file = () => new Promise((ok, no) => cv.toBlob(b => (b ? ok(new File([b], 'kamal-jewellers.png', { type: 'image/png' })) : no(new Error('no image'))), 'image/png'));
$('#maker').addEventListener('submit', async e => {
  e.preventDefault();
  try { const a = document.createElement('a'), u = URL.createObjectURL(await file()); a.href = u; a.download = 'kamal-jewellers.png'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000);
    said.textContent = 'Saved. Tag us if you post it.'; track('poster:save'); } catch (x) { said.textContent = 'Could not save the poster. Try a smaller photo.'; }
});
try { if (navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })) $('#share').hidden = false; } catch (e) {}
$('#share').addEventListener('click', async () => {
  try { await navigator.share({ files: [await file()], text: `${tag} kamaljewellers.shop` }); track('poster:share'); }
  catch (x) { if (x.name !== 'AbortError') said.textContent = 'Sharing did not work here. Save the poster instead.'; }
});

/* ---------- the lines, as saved in Studio → Homepage ---------- */
const at = (o, path) => path.split('.').reduce((v, k) => (v == null ? v : v[k]), o);
const LABELS = /^(TITLE|META|A|BUTTON|LABEL|SPAN|LEGEND)$/, asWritten = new Map();      // these never go blank: they fall back to the page's own words
function set(e, v) {
  const was = e.tagName === 'META' ? 'content' : e.tagName === 'INPUT' ? 'value' : 'textContent';
  if (!asWritten.has(e)) asWritten.set(e, e[was]);
  if (typeof v !== 'string') v = asWritten.get(e);
  const empty = !v.trim(); if (empty && LABELS.test(e.tagName)) v = asWritten.get(e);
  if (e[was] !== v) e[was] = v;
  if (!LABELS.test(e.tagName) && e.tagName !== 'INPUT') e.hidden = empty;
}
const COLOURS = lines.map(l => [l.dataset.c, l.dataset.i]);
function paint(B) {
  if (Array.isArray(B.said)) {
    lines = B.said.filter(x => x && (x.q || '').trim()).map((x, i) => {
      const li = document.createElement('li'), q = document.createElement('q'), who = document.createElement('small');
      [li.dataset.c, li.dataset.i] = COLOURS[i % COLOURS.length]; q.textContent = x.q; who.textContent = x.who || ''; li.append(q, who); return li;
    });
    $('#places').replaceChildren(...lines); out.style.display = lines.length ? '' : 'none';
  }
  const I = at(B, 'poster.ideas');
  if (Array.isArray(I)) $('#ideas').replaceChildren(...I.filter(x => (x || '').trim()).map(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x; return b; }));
  $$('[data-t]').forEach(e => {
    const path = e.dataset.t; if (/^(said|poster\.ideas)\./.test(path) || (path === 'poster.start' && typedIn) || (path === 'small.photo' && picked)) return;
    set(e, at(B, path));
  });
  $$('#dl > div').forEach(row => { row.hidden = $('dt', row).hidden; });
  tag = $('#say h1').textContent.replace(/\s+/g, ' ').trim();
  fit(); typed(); onScroll();
}
// a longer line than the page was drawn for gets smaller type, never a broken layout
function fit() {
  const tall = matchMedia('(max-aspect-ratio:17/20)').matches, vh = innerHeight;
  [['#say h1', tall ? .3 : .68], ['#wear', cine ? (tall ? .41 : .38) : 9], ['.yes h2', .8], ['#places li', .86], ['.real h2', 9], ['.words h2', .6], ['#dl dt', 9], ['.poster h2', .6], ['.visit h2 span', 9]].forEach(([q, h]) => $$(q).forEach(e => {
    e.style.fontSize = ''; let z = parseFloat(getComputedStyle(e).fontSize);
    for (let i = 0; i < 28 && z > 26 && (e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > vh * h); i++) { z *= .94; e.style.fontSize = z + 'px'; }
  }));
}
let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; fit(); } });
// Studio's preview: this page in a frame, repainted as you type
const inStudio = window.parent !== window && /[?&]edit\b/.test(location.search); let sent = false;
if (inStudio) {
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || !e.data.kjBrand) return;
    sent = true; paint(e.data.kjBrand);
    const to = e.data.at && $(e.data.at); if (to) { H.style.scrollBehavior = 'auto'; to.scrollIntoView(); }
  });
  parent.postMessage('kj-ready', location.origin);
}

/* ---------- from Studio and Karamkaro ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const web = u => (/^https?:\/\//i.test(u || '') ? u : ''), pic = x => { const u = x && (typeof x === 'string' ? x : x.url); return !u ? '' : /^(https?:|\/)/.test(u) ? u : '/' + u; };
const API = (window.KAMAL_CONFIG || {}).API_BASE || '/api';
$('#yr').textContent = new Date().getFullYear();
function status(hours) {
  const M = window.KJMotion, h = M && M.parseHours && M.parseHours(hours), el = $('#live'); el.hidden = !h; if (!h) return;
  const n = M.shopNow(); el.textContent = M.statusAt(h, n.day, n.mins).label;
}
status($('#hours').textContent);
(async () => {
  const feed = fetch(API + '/feed').then(r => (r.ok ? r.json() : null)).catch(() => null);
  const j = await window.__kc, C = (j && j.data) || {}, k = C.contact || {};
  if (C.brand && !sent) paint(C.brand);        // the words first: photographs can wait for the feed
  if (k.addressHtml) { $('#addr').innerHTML = k.addressHtml.split(/<br\s*\/?>/i).map(s => esc(s.replace(/<[^>]*>/g, ''))).join('<br>'); }
  if ((k.hours || '').trim()) { $('#hours').textContent = k.hours.trim(); status(k.hours); }
  const tels = [k.phone1, k.phone2].filter(Boolean);
  if (tels.length) $('#tel').innerHTML = tels.map(t => `<a href="tel:${esc(t.replace(/[^0-9+]/g, ''))}">${esc(t)}</a>`).join('');
  const w = String(k.whatsapp || k.phone1 || '').replace(/\D/g, ''); if (w) $('#wa').href = 'https://wa.me/' + w;
  if (web(k.mapUrl)) $('#map').href = k.mapUrl;
  if (web(C.instagram)) $('#insta').href = C.instagram; if (k.instaLabel) $('#insta').textContent = k.instaLabel;
  const front = pic((C.storeImages || [])[0]); if (front) $('#front').src = front;
  if (C.motion && C.motion.level === 'off' && !force) flat();
  const F = await feed;
  // photographs only: no names, prices or references
  const shots = [...new Set([...(((F && F.enabled && F.sections) || []).flatMap(s => (s.items || []).map(i => i.photo))), ...(((C.linkTree || {}).links || []).flatMap(l => (l.images || []).map(pic)))].filter(u => web(u) || /^\//.test(u || '')))].slice(0, 14);
  if (shots.length >= 3) { $('#strip').innerHTML = shots.map(u => `<img src="${esc(u)}" alt="A piece from the shop" loading="lazy" />`).join(''); $('#strip').querySelectorAll('img').forEach(i => { i.onerror = () => i.remove(); }); $('#real').hidden = false; }
})();
document.addEventListener('click', e => { const a = e.target.closest('#map,#wa,#insta,#tel a'); if (a) track({ map: 'directions', wa: 'whatsapp', insta: 'follow-instagram' }[a.id] || 'call'); });
})();
