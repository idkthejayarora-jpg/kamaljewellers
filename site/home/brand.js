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
let film = null, cine = gpu();
if (cine) H.classList.add('cine');       // before first paint: the film section takes its full length
function flat() { cine = false; if (film) film.stop(); film = null; H.classList.remove('cine', 'live'); ['#say', '#wear'].forEach(s => { $(s).style.cssText = ''; }); fit(); ask(); }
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

/* ---------- scroll: the film, the nav, the bar on phones ---------- */
const nav = $('#nav'), bar = $('#bar'), poster = $('#poster'), inked = $$('[data-ink]');
let lastY = scrollY, queued = false;
function onScroll() {
  queued = false;
  const y = scrollY, dy = y - lastY; lastY = y; let first = y < innerHeight * .5;
  if (cine) {
    const [p, q] = progress(), a = 1 - ramp(p, .03, .17), b = ramp(p, .5, .66) * (1 - ramp(q, .02, .3));
    if (film) film.set(p, q);
    $('.stage').style.setProperty('--white-in', ramp(q, .05, .75));
    first = a > .4; $('#say').style.visibility = a < .02 ? 'hidden' : ''; $('#say').style.opacity = a; $('#say').style.transform = `translateY(${(1 - a) * -40}px)`;
    $('#wear').style.opacity = b; $('#wear').style.transform = `translateY(${q ? q * -160 : (1 - b) * 50}px)`;
  }
  // the bar stays out of the way on the first screen, and while they work on their picture
  const b = poster.getBoundingClientRect(); bar.classList.toggle('off', first || (poster.classList.contains('has') && b.top < innerHeight * .5 && b.bottom > innerHeight));
  const under = inked.find(s => { const r = s.getBoundingClientRect(); return r.top <= 40 && r.bottom > 40; });
  nav.classList.toggle('dark', !!under && under.dataset.ink === 'dark');
  if (Math.abs(dy) > 3) nav.classList.toggle('up', dy > 0 && y > innerHeight * .6);
}
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); onScroll();

/* ---------- real jewellery: drawings first, photographs as soon as they are known ---------- */
$$('#tiles a').forEach(a => { $('.ph', a).innerHTML = window.KJArt.draw(window.KJTypes.art(a.textContent)); });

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
const OLD = 'Kamal means lotus, which is why there’s one in the logo. The big lotus and jhumka on this page are drawings, so please don’t ask for them at the counter.';      // saved in Studio before the jhumka left this page
function paint(B) {
  const I = at(B, 'look.ideas');
  if (Array.isArray(I)) $('#ideas').replaceChildren(...I.filter(x => (x || '').trim()).map(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x; return b; }));
  $$('[data-t]').forEach(e => {
    const path = e.dataset.t, v = at(B, path); if (/^look\.ideas\./.test(path)) return;
    set(e, v === OLD ? OLD.replace('lotus and jhumka on this page are drawings', 'lotus on this page is a drawing').replace('ask for them', 'ask for it') : v);
  });
  fit(); if (window.KJLook) window.KJLook.refresh(); onScroll();
}
// a longer line than the page was drawn for gets smaller type, never a broken layout
function fit() {
  const tall = matchMedia('(max-aspect-ratio:17/20)').matches, vh = innerHeight;
  [['#say h1', tall ? .3 : vh < 500 ? .37 : .5], ['#wear', cine ? (tall ? .41 : .38) : 9], ['.real h2', cine ? .4 : .6], ['.yes h2', .6], ['.poster h2', .6], ['.shops h2', .6], ['.visit h2 span', 9]].forEach(([q, h]) => $$(q).forEach(e => {
    e.style.fontSize = ''; let z = parseFloat(getComputedStyle(e).fontSize); const bad = () => e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > vh * h;
    for (let i = 0; i < 32 && z > 21 && bad(); i++) { z *= .94; e.style.fontSize = z + 'px'; }
    // three rows or more: a little smaller on fewer rows reads better than a short word alone on its own
    const rows = () => { const c = getComputedStyle(e); return Math.round((e.offsetHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)) / parseFloat(c.lineHeight)); };
    if (!/^(#say h1|\.(real|yes|poster|shops) h2)$/.test(q) || rows() < 3) return; const n = rows(), was = e.style.fontSize;
    for (let y = z * .96; y > z * .66; y *= .96) { e.style.fontSize = y + 'px'; if (rows() < n && !bad()) return; } e.style.fontSize = was;
  }));
}
document.fonts.ready.then(fit);
let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; fit(); } });
// Studio's preview: this page in a frame, repainted as you type
const inStudio = window.parent !== window && /[?&]edit\b/.test(location.search); let sent = false;
if (inStudio) {
  poster.classList.add('open');
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || !e.data.kjBrand) return;
    sent = true; paint(e.data.kjBrand);
    const to = e.data.at && $(e.data.at); if (to) { H.style.scrollBehavior = 'auto'; to.scrollIntoView(); }
  });
  parent.postMessage('kj-ready', location.origin);
}

/* ---------- from Studio and Karamkaro ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const { join, web, pic } = window.KJTypes;
const API = (window.KAMAL_CONFIG || {}).API_BASE || '/api';
$('#yr').textContent = new Date().getFullYear();
let examples = []; addEventListener('kj-look', () => window.KJLook.example(examples));      // whichever of the two is ready last
function status(hours) {
  const M = window.KJMotion, h = M && M.parseHours && M.parseHours(hours), el = $('#live'); el.hidden = !h; if (!h) return;
  const n = M.shopNow(); el.textContent = M.statusAt(h, n.day, n.mins).label;
}
status($('#hours').textContent);
const SAMPLE = /^(The quality and creativity are flawless|Excellent quality and an incredibly wide variety|Such an enjoyable shopping experience|A lovely new review)/i;
(async () => {
  const feed = fetch(API + '/feed').then(r => (r.ok ? r.json() : null)).catch(() => null);
  const j = await window.__kc, C = (j && j.data) || {}, k = C.contact || {};
  if (C.brand && !sent) paint(C.brand);        // the words first: photographs can wait for the feed
  if (k.addressHtml) { $('#addr').innerHTML = k.addressHtml.split(/<br\s*\/?>/i).map(s => esc(s.replace(/<[^>]*>/g, ''))).join('<br>'); }
  if ((k.hours || '').trim()) { $('#hours').textContent = k.hours.trim(); status(k.hours); }
  const tels = [k.phone1, k.phone2].filter(Boolean);
  if (tels.length) $('#tel').innerHTML = tels.map(t => `<a href="tel:${esc(t.replace(/[^0-9+]/g, ''))}">${esc(t)}</a>`).join('');
  const w = String(k.whatsapp || k.phone1 || '').replace(/\D/g, ''); if (w) [['#wa', ''], ['#barWa', 'Hi Kamal Jewellers, I have an enquiry.'], ['#shopWa', 'Hi Kamal Jewellers, I have a shop and would like your wholesale designs and rates.']].forEach(([q, t]) => { $(q).href = `https://wa.me/${w}${t && '?text=' + encodeURIComponent(t)}`; });
  if (web(k.mapUrl)) $('#map').href = $('#barMap').href = web(k.mapUrl);
  if (web(C.instagram)) $('#insta').href = C.instagram; if (k.instaLabel) $('#insta').textContent = k.instaLabel;
  const shop = (C.storeImages || []).map(pic).filter(Boolean); if (shop[0]) $('#front').src = shop[0];      // the board, the counter, and the last one for shop owners
  if (shop[1]) { $('#inside').src = shop[1]; $('#insideBox').hidden = false; } if (shop[2]) { $('#stock').src = shop[shop.length - 1]; $('#stock').hidden = false; }
  // the wording the site came with is a sample, not a customer's
  const said = (C.reviews || []).filter(r => r && (r.t || '').trim() && (r.w || '').trim() && !SAMPLE.test(r.t.trim())).slice(0, 3);
  if (said.length) { $('#reviews').innerHTML = said.map(r => `<li><q>${esc(r.t.trim())}</q><small>${esc(r.w.trim())}</small></li>`).join(''); $('#reviews').hidden = false; }
  if (C.motion && C.motion.level === 'off' && !force) flat();
  const F = await Promise.race([feed, new Promise(r => setTimeout(r, 1500, null))]), T = join(C, F).all.filter(t => t.pieces.length), six = T.slice(0, Math.min(6, T.length - T.length % 2));
  if (six.length) {
    $('#tiles').innerHTML = six.map(t => `<li><a href="/catalogue/#${encodeURIComponent(t.id)}"><span class="ph"><img src="${esc(t.pieces[0].photo)}" alt="" loading="lazy" decoding="async" /></span><b>${esc(t.name).replace(/\s*\/\s*/g, '\u00a0/ ')}</b></a></li>`).join('');
    $$('#tiles img').forEach(i => { i.onerror = () => { i.parentNode.innerHTML = window.KJArt.draw(window.KJTypes.art(i.closest('a').textContent)); }; });
  }
  // one of their own photographs in the template, until somebody adds theirs: a bridal piece if there is one
  examples = [...T].sort((a, b) => /brid/i.test(b.name) - /brid/i.test(a.name)).flatMap(t => t.pieces.map(p => p.photo)).slice(0, 5); if (window.KJLook) window.KJLook.example(examples);
})();
document.addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return;
  if (a.closest('#tiles')) track('home:' + a.textContent.trim().slice(0, 60)); else if (a.dataset.tap) track('home:' + a.dataset.tap); else if (a.closest('#tel')) track('call');
  else { const l = { map: 'directions', barMap: 'directions', wa: 'whatsapp', barWa: 'whatsapp', shopWa: 'home:WhatsApp for rates', insta: 'follow-instagram' }[a.id]; if (l) track(l); }
});
})();
