/* The catalogue (/catalogue). One list, no steps:
     tap a variety   its photos open in a popup over that row
     tap a photo     it is picked; tap the circle on a row and the whole variety is
     send            one tap from the popup, the bar at the bottom or "Your list": WhatsApp with the message written
   Retail messages say they'd like to come to the shop; wholesale messages ask for rates (site/shared/tone.js).

   What people are shown, pick and answer is noted without a name or number (track.js) for Studio → Taste.
   Addresses: #bridal opens a variety, #bridal/KJ-ABC123 one photo. They can be shared, and the phone's Back button
   closes whatever is open. */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const API = (window.KAMAL_CONFIG || {}).API_BASE || '/api', SITE = 'https://kamaljewellers.shop', { join, handle, art, place, web } = window.KJTypes;
const track = l => { if (window.kjTrack) window.kjTrack('tap', l); };
const box = s => ({ get(k, d) { try { return JSON.parse(s().getItem(k)) || d; } catch (e) { return d; } }, set(k, v) { try { s().setItem(k, JSON.stringify(v)); } catch (e) {} } }), keep = box(() => localStorage), visit = box(() => sessionStorage);
const LENS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.8v5.4M7.8 10.5h5.4"/></svg>';
const and = L => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1]);

let C = {}, all = [], extra = [];
function sort(F) { const J = join(C, F); all = J.all; extra = J.extra; }
const trading = () => window.KJTone.now() === 'wholesale';

/* ---------- WhatsApp ---------- */
let number = '917428526559'; const SHOP = 'Hi Kamal Jewellers, I have a shop and would like your wholesale designs and rates.', VISIT = 'Hi Kamal Jewellers! I’d like to come and see these at the shop.';
const ask = text => `https://wa.me/${number}?text=${encodeURIComponent(text)}`, link = (t, p) => `${SITE}/catalogue/#${encodeURIComponent(t)}${p ? '/' + encodeURIComponent(p) : ''}`;
const label = p => [p.title, p.ref].filter(Boolean).join(', ');

/* ---------- what they pick: photos and whole varieties, kept on this phone. The two answers, for this visit ---------- */
let picks = keep.get('kj_picks', []), wants = keep.get('kj_wants', []), said = visit.get('kj_taste', {}); if (!Array.isArray(picks)) picks = []; if (!Array.isArray(wants)) wants = [];
const has = p => picks.some(x => x.t === p.t && x.id === p.id), whole = id => wants.some(w => w.t === id), inType = id => picks.filter(p => p.t === id).length;
const say = t => { $('#live').textContent = ''; setTimeout(() => { $('#live').textContent = t; }, 60); }, total = () => picks.length + wants.length;
function store() { keep.set('kj_picks', picks); keep.set('kj_wants', wants); counts(); }
function like(p) {
  const was = has(p); picks = was ? picks.filter(x => !(x.t === p.t && x.id === p.id)) : picks.concat({ t: p.t, type: p.type, id: p.id, ref: p.ref || '', title: p.title || '', photo: p.photo }).slice(-40);
  track(`${was ? 'unlike' : 'like'}:${p.t}:${p.id}`); store(); say(was ? `Removed. ${total()} selected` : `${total()} selected`);
}
function want(t) {      // the circle: picks the variety, or clears everything picked in it
  const on = whole(t.id) || inType(t.id);
  if (on) { picks.filter(p => p.t === t.id).forEach(p => track(`unlike:${p.t}:${p.id}`)); picks = picks.filter(p => p.t !== t.id); wants = wants.filter(w => w.t !== t.id); }
  else { wants = wants.concat({ t: t.id, type: t.name }); track('want:' + t.name); }
  store(); say(`${t.name} ${on ? 'removed' : 'selected'}. ${total()} selected`);
}

/* ---------- the message ---------- */
const PHRASE = { 'own-wedding': 'my wedding', 'family-wedding': 'a wedding in the family', festival: 'a festival', gift: 'a gift', everyday: 'everyday wear', week: 'this week', month: 'this month', looking: 'just looking for now' };
function brief(P = picks, W = wants) {
  const L = [], n = P.length; if (W.length) L.push(`Varieties: ${W.map(w => w.type).join(', ')}`);
  if (n) { L.push(n === 1 ? 'This design:' : `These ${n} designs:`); P.slice(-10).forEach((p, i) => L.push(`${i + 1}. ${p.type}${label(p) ? ': ' + label(p) : ''} ${link(p.t, p.id)}`)); if (n > 10) L.push(`and ${n - 10} more`); }
  if (!trading()) { if (said.occasion) L.push(`Occasion: ${PHRASE[said.occasion]}`); if (said.when) L.push(`Needed: ${PHRASE[said.when]}`); } return L.join('\n');
}
const message = (P, W) => (trading() ? SHOP : VISIT) + '\n' + brief(P, W);

/* ---------- the list ---------- */
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', soft = n => esc(n).replace(/\s*\/\s*/g, '\u00a0/ ');
function row(t) {
  const f = t.pieces[0], n = t.pieces.length;
  return `<li data-id="${esc(t.id)}"><button type="button" class="open" aria-haspopup="dialog"><span class="pic">${f ? `<img src="${esc(f.photo)}" alt="" loading="lazy" decoding="async" />` : window.KJArt.draw(art(t.name))}</span><span class="tx"><b>${soft(t.name)}</b><small>${n ? `${n} photo${n === 1 ? '' : 's'}` : 'Ask us for photos'}</small></span></button><button type="button" class="tick" aria-pressed="false" aria-label="Select ${esc(t.name)}"><i>${TICK}</i></button></li>`;
}
let shown = [];
function listTypes() {
  const q = ($('#q').value || '').trim().toLowerCase(), hit = t => !q || q.split(/\s+/).every(w => t.words.includes(w) || (w.length > 3 && t.words.includes(w.replace(/s$/, ''))));
  shown = all.filter(hit).sort((a, b) => !!b.pieces.length - !!a.pieces.length); $('#list').innerHTML = shown.map(row).join(''); $('#list').removeAttribute('aria-busy');
  $('#none').innerHTML = shown.length ? (q ? `${shown.length} found` : '') : `Nothing called “${esc(q)}” here. <a data-exit="whatsapp" data-t="" href="${esc(ask(`Hi Kamal Jewellers, do you have: ${q}?`))}" target="_blank" rel="noopener">Ask us on WhatsApp</a>, we may have it.`;
  $$('#list img').forEach(i => { i.onerror = () => { const t = find(i.closest('li').dataset.id); i.parentNode.innerHTML = window.KJArt.draw(art(t ? t.name : '')); }; }); counts();
}
const find = id => all.find(t => t.id === id), rowOf = id => $(`#list li[data-id="${CSS.escape(id)}"]`);
$('#list').addEventListener('click', e => { const li = e.target.closest('li'), t = li && find(li.dataset.id); if (!t) return; if (e.target.closest('.tick')) want(t); else if (e.target.closest('.open')) go(t.id); });
$('#q').addEventListener('input', listTypes);

/* ---------- everything that shows what is picked ---------- */
function counts() {
  const n = total(); $('#tray').hidden = !n; document.body.classList.toggle('picked', !!n); $('#picked').textContent = `${n} selected`; const verb = trading() ? 'Ask for rates' : 'Send on WhatsApp';
  $$('#list li').forEach(li => { const id = li.dataset.id, k = inType(id), on = whole(id) || k > 0, b = $('.tick', li); if (!b) return; b.setAttribute('aria-pressed', on); $('i', b).innerHTML = k ? `<em>${k}</em>` : TICK; });
  $$('.pick').forEach(b => b.setAttribute('aria-pressed', has(b._p) || whole(b._p.t))); [['#send', picks, wants], ['#mSend', picks, wants]].forEach(([s, P, W]) => { const a = $(s); a.href = ask(n ? message(P, W) : trading() ? SHOP : 'Hi Kamal Jewellers, I’d like to visit the shop.'); a.textContent = verb; a.dataset.t = first(); });
  if (now) popFoot(); if ($('#mine').open) mine();
}
const first = () => (picks[picks.length - 1] || wants[0] || { t: '' }).t;

/* ---------- a variety's photos, over the row that was tapped ---------- */
const pop = $('#pop'); let now = null, set = []; const seed = visit.get('kj_seed', 0) || (Math.floor(Math.random() * 2e9) + 1); visit.set('kj_seed', seed);
function mixed(t) { let s = [...t.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, seed) || 1; const A = t.pieces.slice(); for (let i = A.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [A[i], A[j]] = [A[j], A[i]]; } return A; }
const full = (t, p) => ({ ...p, t: t.id, type: t.name, what: label(p) || `${t.name} photo` });
const page = t => t.insta || (place(t.url) === 'Instagram' ? t.url : '') || (/kamaljewellers\.shop/i.test(C.instagram || '') ? '' : web(C.instagram));
function fillPop(t) {
  now = t; set = mixed(t).map(p => full(t, p)); const n = set.length; $('#popH').innerHTML = soft(t.name); $('#popN').textContent = n ? `${n} photo${n === 1 ? '' : 's'}. Tap the ones you like.` : ''; $('#popText').textContent = n ? t.text : 'We haven’t put photos of this up yet. Send it and we’ll show you what we have.'; $('#popText').hidden = !$('#popText').textContent;
  $('#pieces').innerHTML = set.map((p, i) => `<li><button type="button" class="pick" data-i="${i}"><img src="${esc(p.photo)}" alt="" decoding="async"${i > 5 ? ' loading="lazy"' : ''} /><i>${TICK}</i>${label(p) ? `<span class="cap">${esc(label(p))}</span>` : ''}</button><button type="button" class="big" data-big="${i}" aria-label="See ${esc(label(p)) || 'photo ' + (i + 1)} large">${LENS}</button></li>`).join('');
  $$('.pick').forEach(b => { const p = b._p = set[+b.dataset.i]; b.setAttribute('aria-pressed', has(p) || whole(t.id)); b.setAttribute('aria-label', label(p) || `${t.name}, photo ${+b.dataset.i + 1}`); $('img', b).onerror = () => { b.closest('li').hidden = true; }; });
  $('#pieces').className = 'pieces' + (n === 1 ? ' one' : n === 2 || n === 4 ? ' even' : ''); $('#popBody').scrollTop = 0; const u = page(t); $('#popIg').hidden = !u; $('#popIg').href = u || '#'; $('#popIg').textContent = handle(u) ? `More on Instagram, ${handle(u)}` : 'More on Instagram'; $('#popIg').dataset.t = t.id;
  let ids = []; const note = () => { if (ids.length) track(`shown:${t.id}:${ids.join(',')}`); ids = []; }; set.forEach(p => { if (`shown:${t.id}:${ids.join(',')},${p.id}`.length > 118) note(); ids.push(p.id); }); note(); track('catalogue:' + t.name); popFoot();
}
function popFoot() {
  const k = inType(now.id), all_ = set.length > 0 && k === set.length, on = whole(now.id) || all_, b = $('#whole'); b.setAttribute('aria-pressed', on); $('i', b).innerHTML = TICK; $('span', b).textContent = set.length > 1 ? (on ? 'All selected' : 'Select all') : on ? 'Selected' : 'Select this';
  // sending from here never leaves out the variety they are looking at
  const mineToo = k || whole(now.id) ? wants : wants.concat({ t: now.id, type: now.name }), a = $('#popSend'); a.href = ask(message(picks, mineToo)); a.dataset.t = now.id; a.textContent = trading() ? 'Ask for rates' : 'Send on WhatsApp';
}
$('#whole').addEventListener('click', () => { const k = inType(now.id); if (whole(now.id) || (k && k === set.length)) want(now); else { picks.filter(p => p.t === now.id).forEach(p => track(`unlike:${p.t}:${p.id}`)); picks = picks.filter(p => p.t !== now.id); wants = wants.concat({ t: now.id, type: now.name }); track('want:' + now.name); store(); say(`All of ${now.name} selected. ${total()} selected`); } });
$('#pieces').addEventListener('click', e => {
  const p = e.target.closest('.pick'), b = e.target.closest('[data-big]'); if (b) return go(now.id, set[+b.dataset.big].id); if (!p) return;
  if (!whole(now.id)) return like(p._p);
  // everything was ticked: keep all but the one they just tapped
  wants = wants.filter(w => w.t !== now.id); const rest = set.filter(x => x.id !== p._p.id).slice(0, 20); rest.forEach(x => track(`like:${x.t}:${x.id}`)); picks = picks.concat(rest.map(x => ({ t: x.t, type: x.type, id: x.id, ref: x.ref || '', title: x.title || '', photo: x.photo }))).slice(-40); store(); say(`${total()} selected`);
});
// it opens where they tapped: over the row, as far as the screen allows
function seat() {
  const li = now && rowOf(now.id), r = li ? li.getBoundingClientRect() : { left: innerWidth / 2 - 100, top: innerHeight / 3, height: 80 }, m = innerWidth < 700 ? 10 : 20, w = pop.offsetWidth, h = pop.offsetHeight, fit = (v, max) => Math.max(m, Math.min(v, max - m));
  const x = fit(r.left - 18, innerWidth - w), y = fit(r.top - 14, innerHeight - h); pop.style.left = x + 'px'; pop.style.top = y + 'px'; pop.style.transformOrigin = `${Math.round(r.left + 46 - x)}px ${Math.round(r.top + r.height / 2 - y)}px`;
}
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
function openPop(t) {
  const li = rowOf(t.id), was = pop.open; if (li) { const r = li.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 90) li.scrollIntoView({ block: 'center', behavior: 'instant' }); }
  // going to the next variety, it stays put, so the arrow stays under the finger
  fillPop(t); if (!was) { pop.showModal(); document.documentElement.style.overflow = 'hidden'; seat(); } else pop.style.top = Math.max(10, Math.min(pop.offsetTop, innerHeight - pop.offsetHeight - 10)) + 'px'; $('#popH').focus({ preventScroll: true });
  if (!calm && pop.animate) (was ? $('#popBody') : pop).animate(was ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'scale(.72)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: was ? 200 : 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
addEventListener('resize', () => { if (pop.open) seat(); });
const step2 = d => { const L = shown.length ? shown : all, i = L.indexOf(now); history.replaceState(history.state, '', '#' + encodeURIComponent(L[(i + d + L.length) % L.length].id)); route(); };
$('#popPrev').addEventListener('click', () => step2(-1)); $('#popNext').addEventListener('click', () => step2(1));
pop.addEventListener('close', () => {
  document.documentElement.style.overflow = ''; const id = now && now.id; now = null; if (location.hash) back(location.pathname + location.search); document.title = title; const li = id && rowOf(id); if (li) $('.open', li).focus({ preventScroll: true });
});

/* ---------- one photo, large ---------- */
const view = $('#view'); let at = 0;
function showPiece(i) {
  at = i; const p = set[i], n = set.length, img = $('#big'); flat(); img.src = p.photo; img.alt = p.what; $('#vName').textContent = [p.type, label(p)].filter(Boolean).join(': '); $('#vAt').textContent = `${i + 1} of ${n}`; $('#prev').disabled = i === 0; $('#nxt').disabled = i === n - 1; view._p = p; likeLabel();
  [i - 1, i + 1].forEach(k => { if (set[k]) new Image().src = set[k].photo; });
}
const likeLabel = () => { const on = has(view._p) || whole(view._p.t); $('#vLike').setAttribute('aria-pressed', on); $('#vLike').textContent = on ? 'Liked' : 'I like this'; };
const step = d => { const i = at + d; if (now && set[i]) { history.replaceState(history.state, '', `#${encodeURIComponent(now.id)}/${encodeURIComponent(set[i].id)}`); showPiece(i); } };
function flat() { $('#stage').classList.remove('in'); $('#zoom').setAttribute('aria-pressed', false); $('#zoom').textContent = 'Zoom in'; }
function zoom(e) { const s = $('#stage'), on = s.classList.toggle('in'); $('#zoom').setAttribute('aria-pressed', on); $('#zoom').textContent = on ? 'Zoom out' : 'Zoom in'; if (on) { const r = s.getBoundingClientRect(), x = e && e.clientX ? (e.clientX - r.left) / r.width : .5, y = e && e.clientY ? (e.clientY - r.top) / r.height : .4; s.scrollLeft = (s.scrollWidth - s.clientWidth) * x; s.scrollTop = (s.scrollHeight - s.clientHeight) * y; } }
$('#prev').addEventListener('click', () => step(-1)); $('#nxt').addEventListener('click', () => step(1)); $('#zoom').addEventListener('click', () => zoom());
$('#vLike').addEventListener('click', () => { $$('.pick')[at].click(); likeLabel(); });
if (navigator.share) { $('#vShare').hidden = false; $('#vShare').addEventListener('click', () => navigator.share({ title: 'Kamal Jewellers', text: view._p.what, url: link(view._p.t, view._p.id) }).catch(() => {})); }
view.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
{ let x0 = null, y0 = 0; const s = $('#stage');      // swipe between designs, tap to zoom
  s.addEventListener('pointerdown', e => { x0 = e.isPrimary ? e.clientX : null; y0 = e.clientY; });
  s.addEventListener('pointercancel', e => { if (x0 !== null && !s.classList.contains('in')) { const d = e.clientX - x0; if (Math.abs(d) > 40) step(d < 0 ? 1 : -1); } x0 = null; });
  s.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.hypot(dx, dy) < 8) zoom(e); else if (!s.classList.contains('in') && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1); });
  $('#big').addEventListener('dragstart', e => e.preventDefault()); }
view.addEventListener('close', () => { if (!now || !location.hash.includes('/')) return; back('#' + encodeURIComponent(now.id)); const e = $(`[data-big="${at}"]`); if (e) e.focus(); });

/* ---------- their list ---------- */
const ASK = { occasion: [['own-wedding', 'My wedding'], ['family-wedding', 'Wedding in the family'], ['festival', 'A festival'], ['gift', 'A gift'], ['everyday', 'Everyday']], when: [['week', 'This week'], ['month', 'This month'], ['looking', 'Just looking']] };
$$('.qs').forEach(f => { $('.chips2', f).innerHTML = ASK[f.dataset.k].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${said[f.dataset.k] === v}">${t}</button>`).join(''); f.addEventListener('click', e => { const b = e.target.closest('[data-v]'), k = f.dataset.k; if (!b) return; if (said[k] === b.dataset.v) delete said[k]; else { said[k] = b.dataset.v; track(`taste:${k}=${b.dataset.v}`); } visit.set('kj_taste', said); $$('[data-v]', f).forEach(x => x.setAttribute('aria-pressed', said[k] === x.dataset.v)); counts(); }); });
let shopAt = '132, Main Road, Sadar Bazar, Delhi. 10 AM - 8 PM';
function mine() {
  const n = total(), T = [...new Set(wants.map(w => w.t).concat(picks.map(p => p.t)))].map(find).filter(Boolean), seen = new Set(); $('#mNone').hidden = !!n; $('#extras').hidden = !n; $('#clear').hidden = !n;
  $('#wants').innerHTML = wants.map((w, i) => `<li><span>${esc(w.type)}</span><button type="button" class="line" data-want="${i}" aria-label="Remove ${esc(w.type)}">Remove</button></li>`).join('');
  $('#saved').innerHTML = picks.map((p, i) => `<li><img src="${esc(p.photo)}" alt="" loading="lazy" /><div><p>${esc(p.type)}${label(p) ? '<br />' + esc(label(p)) : ''}</p><button type="button" class="line" data-drop="${i}" aria-label="Remove ${esc(p.type)} ${esc(label(p))}">Remove</button></div></li>`).join('');
  $('#mNote').textContent = trading() ? 'Add your city and how many pieces you need, and we’ll reply with designs and rates.' : 'We sell retail at the shop only. Send this first and we’ll know what to show you.';
  const ways = trading() ? [['Call us', $('#call').getAttribute('href'), 'call', '']] : [['Directions to the shop', $('#map').href, 'directions', '']]; T.slice(0, 3).forEach(t => { const u = page(t); if (u && !seen.has(u)) { seen.add(u); ways.push([`${t.name} on ${place(u) || 'our page'}`, u, 'instagram', t.id]); } });
  $('#mWays').innerHTML = ways.map(([t, u, x, id]) => `<li><a data-exit="${x}" data-t="${esc(id)}" href="${esc(u)}"${/^http/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${esc(t)}</a></li>`).join('');
}
$('#openMine').addEventListener('click', () => { mine(); $('#leadNote').textContent = ''; $('#mine').showModal(); $('#mH').focus(); });
$('#mine').addEventListener('click', e => {
  if (e.target === $('#mine')) return $('#mine').close(); const d = e.target.closest('[data-drop]'), w = e.target.closest('[data-want]'); if (d) like(picks[+d.dataset.drop]); else if (w) { wants.splice(+w.dataset.want, 1); store(); } else return; $('#mH').focus({ preventScroll: true });
});
$('#clear').addEventListener('click', () => { picks.forEach(p => track(`unlike:${p.t}:${p.id}`)); picks = []; wants = []; said = {}; visit.set('kj_taste', said); $$('.qs [data-v]').forEach(x => x.setAttribute('aria-pressed', false)); store(); $('#mine').close(); say('Your list is empty'); });

/* ---------- addresses and the Back button ---------- */
const title = document.title; let ready = false;
// how many steps they took on this page is kept with each step, so closing something goes back only as far as they came:
// somebody who arrived on a shared link stays on the page
const depth = () => (history.state && history.state.d) || 0;
function go(t, p) { history.pushState({ d: depth() + 1 }, '', '#' + encodeURIComponent(t) + (p ? '/' + encodeURIComponent(p) : '')); route(); }
function back(to) { if (depth()) history.back(); else history.replaceState(null, '', to); }
function route() {
  const [a, b] = location.hash.slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } }), t = a && find(a);
  if (!t) { if (view.open) view.close(); if (pop.open) pop.close(); return; }
  if (now !== t) openPop(t); document.title = `${t.name} | Kamal Jewellers`; const i = b ? set.findIndex(p => p.id === b) : -1;
  if (i >= 0) { showPiece(i); if (!view.open) view.showModal(); } else if (view.open) view.close();
}
addEventListener('popstate', route);
$$('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close())); pop.addEventListener('click', e => { if (e.target === pop) pop.close(); });
document.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; if (a.dataset.exit) { track(`exit:${a.dataset.exit}:${a.dataset.t || ''}`); if (a.dataset.exit === 'whatsapp' && trading()) track('taste:who=shop'); } else if (a.closest('.bar')) track({ wa: 'whatsapp', call: 'call', map: 'directions' }[a.id]); }, true);

/* ---------- leaving a number: at the end with their taste, or on the first screen for news ---------- */
function where() { const c = { page: '/catalogue', landing: location.pathname, referrer: document.referrer, device: matchMedia('(hover:none)').matches ? 'mobile' : 'desktop' }, u = new URLSearchParams(location.search); ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(k => { if (u.get(k)) c[k] = u.get(k); }); return c; }
function form(f, note, body) {
  f.addEventListener('submit', async e => {
    e.preventDefault(); const btn = $('button[type=submit]', f), name = f.name.value.trim(), phone = f.contact.value.trim(), d = phone.replace(/\D/g, '');
    if (!name) { note.textContent = 'Please write your name.'; f.name.focus(); return; } if (d.length < 7 || d.length > 15) { note.textContent = 'Please check the phone number.'; f.contact.focus(); return; }
    btn.disabled = true; note.textContent = 'Sending…';
    try { const r = await fetch(API + '/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, phone, context: where(), ...body(f, phone) }) }); if (!r.ok) throw new Error(r.statusText); try { localStorage.setItem('kj_lead_done', '1'); } catch (x) {} f.reset(); note.textContent = 'Thank you. We’ll message you soon.'; }
    catch (err) { console.warn(err); note.textContent = 'That didn’t send. Please try again, or message us on WhatsApp.'; } btn.disabled = false;
  });
}
form($('#tasteF'), $('#leadNote'), () => { track(`exit:number:${first()}`); const T = [...new Set(wants.map(w => w.type).concat(picks.map(p => p.type)))]; return { kind: 'enquiry', interest: ('Taste · ' + ([and(T.slice(0, 4)), PHRASE[said.occasion], PHRASE[said.when]].filter(Boolean).join(' · ') || 'Catalogue')).slice(0, 200), message: 'From the catalogue.\n' + (brief() || 'No designs picked.') }; });
form($('#leadF'), $('#newsNote'), (f, phone) => ({ interest: 'Welcome popup · ' + f.interest.value, message: `New lead from the catalogue page. Looking for: ${f.interest.value}. Reach them at: ${phone}.` }));

/* ---------- start ---------- */
const OLD = ['Pick a type to see the designs. Save the ones you like and send them to us together.', 'Pick a variety and tap the samples you like. We’ll take it from there.', 'Tap the designs you want rates for. We’ll write them into your WhatsApp message.'];      // earlier defaults, which a save in Studio may have kept
['jhumka', 'kundan', 'meenakari', 'polki', 'chandbali', 'haathphool', 'tikka'].forEach((k, i) => $$('#dl > div')[i].insertAdjacentHTML('afterbegin', window.KJArt.draw(k)));
function names(B) {      // an empty name hides its row
  $$('[data-t]').forEach(e => { const v = (e.dataset.t || '').split('.').reduce((o, k) => (o == null ? o : o[k]), B); if (typeof v !== 'string' || OLD.includes(v) || (/^(BUTTON|B|SPAN)$/.test(e.tagName) && !v.trim())) return; e.textContent = v; e.hidden = !v.trim(); });
  $$('#dl > div').forEach(r => { r.hidden = $('dt', r).hidden; });
}
function fill() {
  if (C.brand) names(C.brand);
  const k = C.contact || {}, L = C.linkTree || {}; number = String(k.whatsapp || k.phone1 || number).replace(/\D/g, '') || number;
  shopAt = [String(k.addressHtml || '').split(/<br\s*\/?>/i).map(x => x.replace(/<[^>]*>/g, '').trim().replace(/,$/, '')).filter(Boolean).join(', '), (k.hours || '').trim()].filter(Boolean).join('. ') || shopAt;
  $('#wa').href = ask(trading() ? SHOP : 'Hi Kamal Jewellers, I’d like to visit the shop.'); if (k.phone1) $('#call').href = 'tel:' + k.phone1.replace(/[^0-9+]/g, ''); if (web(k.mapUrl)) $('#map').href = web(k.mapUrl);
  if ((L.title || '').trim()) $('#h1').textContent = L.title.trim(); if ((L.sub || '').trim() && !OLD.includes(L.sub.trim())) $('#sub').textContent = L.sub.trim();
  const more = [['Our website', '/']];
  if (web(C.instagram) && !/kamaljewellers\.shop/i.test(C.instagram)) more.push(['Instagram', web(C.instagram)]); extra.forEach(([n, u]) => { if (!more.some(m => m[1] === u) && !/^https?:\/\/(www\.)?kamaljewellers\.shop\/?$/i.test(u)) more.push([n, u]); });
  $('#links').innerHTML = more.map(([n, u]) => `<li><a href="${esc(u)}"${/^http/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${esc(n)}</a></li>`).join('');
  // the sign-up form: when its words are about wholesale, only shop owners see it
  const p = C.leadPopup || {}; $('#post').hidden = p.enabled === false; if (/wholesale/i.test(`${p.heading} ${p.intro}`)) $('#post').dataset.only = 'wholesale'; else delete $('#post').dataset.only;
  if (p.heading) $('#leadH').textContent = p.heading; if (p.intro) $('#leadIntro').textContent = p.intro; if (p.btnLabel) $('#leadGo').textContent = p.btnLabel;
  $('#leadInt').innerHTML = '<option>Just browsing</option>' + all.map(t => `<option>${esc(t.name)}</option>`).join('') + '<option>Something else</option>';
}
const soon = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms, undefined))]), json = u => fetch(u).then(r => (r.ok ? r.json() : null)).catch(() => null);
(async () => {
  $('#yr').textContent = new Date().getFullYear();
  const feed = json(API + '/feed'), c = await soon(json(API + '/content?_=' + Date.now()), 6000); C = (c && c.data) || {};
  if (!(C.collections || []).length && !((C.linkTree || {}).links || []).length) C.collections = ['Jhumka', 'Kundan', 'Meenakari', 'Polki', 'Chandbali', 'Haathphool', 'Maang tikka'].map(name => ({ name }));      // the shop's own list of names
  const paint = F => { sort(F); fill(); $('#find').hidden = all.length < 7; listTypes(); };
  const F = await soon(feed, 1500); paint(F); route(); if (!location.hash) window.KJTone.askOnce(700);
  if (F === undefined) { const late = await feed; if (late) { paint(late); if (!pop.open) route(); } }
  window.KJTone.onChange(() => { fill(); counts(); });
})();
})();
