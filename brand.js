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
// phones and tablets, and computers with few cores, get the lighter build of the 3D
const lite = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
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
      const [p, q] = progress(); film = window.KJFilm.locker($('#cam'), { p, q, lite });
      film.ready.then(() => { if (cine) requestAnimationFrame(() => requestAnimationFrame(() => H.classList.add('live'))); });
      const near = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting || !cine) return; near.disconnect();
        try { bell = window.KJFilm.jhumka($('#jhumka'), { lite }); bell.ready.then(() => { if (bell) requestAnimationFrame(() => requestAnimationFrame(() => $('.hang').classList.add('live'))); }); } catch (x) { console.warn(x); }
      }, { rootMargin: '80% 0px' }); near.observe($('#out'));
    } catch (e) { console.warn('3D unavailable, using the stills', e); flat(); }
  };
  document.head.append(s);
}
if (document.readyState === 'complete') start(); else addEventListener('load', start);
// p: through the door and the flower opening. q: the last screenful, where the next section scrolls in over the
// flower while it flips up to face us
function progress() {
  const b = $('#film').getBoundingClientRect(), h = $('.stage').offsetHeight, run = Math.max(1, b.height - 2 * h);
  return [clamp(-b.top / run, 0, 1), clamp((-b.top - run) / h, 0, 1)];
}

/* ---------- scroll: the film, the nav, the line in the middle of the screen ---------- */
let lines = $$('#places li');
const nav = $('#nav'), out = $('#out'), inked = $$('[data-ink]');
let lastY = scrollY, queued = false;
function onScroll() {
  queued = false;
  const y = scrollY, dy = y - lastY, mid = innerHeight / 2; lastY = y;
  if (cine) {
    const [p, q] = progress(), a = 1 - ramp(p, .03, .17), b = ramp(p, .5, .66) * (1 - ramp(q, .02, .3));
    if (film) film.set(p, q);
    $('.stage').style.setProperty('--white-in', ramp(q, .05, .75));
    $('#say').style.opacity = a; $('#say').style.transform = `translateY(${(1 - a) * -40}px)`;
    $('#wear').style.opacity = b; $('#wear').style.transform = `translateY(${q ? q * -160 : (1 - b) * 50}px)`;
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
const ORDER = ['jhumka', 'kundan', 'meenakari', 'polki', 'chandbali', 'haathphool', 'tikka'];      // the drawings are in art.js
$$('#dl dt').forEach((dt, i) => dt.insertAdjacentHTML('afterend', window.KJArt.draw(ORDER[i])));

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
  const I = at(B, 'look.ideas');
  if (Array.isArray(I)) $('#ideas').replaceChildren(...I.filter(x => (x || '').trim()).map(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x; return b; }));
  $$('[data-t]').forEach(e => {
    const path = e.dataset.t; if (/^(said|look\.ideas)\./.test(path)) return;
    set(e, at(B, path));
  });
  $$('#dl > div').forEach(row => { row.hidden = $('dt', row).hidden; });
  fit(); if (window.KJLook) window.KJLook.refresh(); onScroll();
}
// a longer line than the page was drawn for gets smaller type, never a broken layout
function fit() {
  const tall = matchMedia('(max-aspect-ratio:17/20)').matches, vh = innerHeight;
  [['#say h1', tall ? .3 : .68], ['#wear', cine ? (tall ? .41 : .38) : 9], ['.yes h2', cine && !tall ? .43 : .8], ['#places li', .86], ['.real h2', 9], ['.words h2', .6], ['#dl dt', 9], ['.poster h2', .6], ['.visit h2 span', 9]].forEach(([q, h]) => $$(q).forEach(e => {
    e.style.fontSize = ''; let z = parseFloat(getComputedStyle(e).fontSize); const bad = () => e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > vh * h;
    for (let i = 0; i < 32 && z > 21 && bad(); i++) { z *= .94; e.style.fontSize = z + 'px'; }
    // three rows or more: a little smaller on fewer rows reads better than a short word alone on its own
    const rows = () => { const c = getComputedStyle(e); return Math.round((e.offsetHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)) / parseFloat(c.lineHeight)); };
    if (!/^(#say h1|\.yes h2|\.words h2|\.poster h2)$/.test(q) || rows() < 3) return; const n = rows(), was = e.style.fontSize;
    for (let y = z * .96; y > z * .66; y *= .96) { e.style.fontSize = y + 'px'; if (rows() < n && !bad()) return; } e.style.fontSize = was;
  }));
  // the names are one list: they all take the size of the longest
  const names = $$('#dl dt').filter(e => !e.hidden), least = Math.min(...names.map(e => parseFloat(getComputedStyle(e).fontSize))); names.forEach(e => { if (parseFloat(getComputedStyle(e).fontSize) > least + .5) e.style.fontSize = least + 'px'; });
}
document.fonts.ready.then(fit);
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
