/* The catalogue (/catalogue). Photos ask the questions:
     pick a variety → tap the samples you like → three quick answers → WhatsApp, or that variety's Instagram page.
   Which way out comes first depends on the answers: someone who needs it soon gets WhatsApp with the message already
   written, someone looking around gets Instagram, someone buying for a shop gets WhatsApp with a wholesale message.

   What people are shown, like and answer is noted without a name or number (track.js) for Studio → Taste. A visit
   sees a few samples of each variety in its own order, so no design wins only by being first.

   Addresses: #bridal is a variety, #bridal/KJ-ABC123 one design, #tell/1 … #tell/3 the questions, #done the end.
   They can be shared, and the phone's Back button works. */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const API = (window.KAMAL_CONFIG || {}).API_BASE || '/api', SITE = 'https://kamaljewellers.shop', { join, handle, art, place, web } = window.KJTypes;
const track = l => { if (window.kjTrack) window.kjTrack('tap', l); };
const box = s => ({ get(k, d) { try { return JSON.parse(s().getItem(k)) || d; } catch (e) { return d; } }, set(k, v) { try { s().setItem(k, JSON.stringify(v)); } catch (e) {} } }), keep = box(() => localStorage), visit = box(() => sessionStorage);
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.4 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6.1-8.5 11.2-8.5 11.2z"/></svg>', GO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>', OUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16L17 7M9 7h8v8"/></svg>', LENS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.8v5.4M7.8 10.5h5.4"/></svg>';
const and = L => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1]);

let C = {}, all = [], types = [], asks = [], extra = [], samples = 6;
function sort(F) { const J = join(C, F); all = J.all; extra = J.extra; all.forEach(t => { t.here = t.pieces.length > 0; }); types = all.filter(t => t.here || t.insta || t.url); asks = all.filter(t => !types.includes(t)); }

/* ---------- WhatsApp ---------- */
let number = '917428526559'; const SHOP = 'Hi Kamal Jewellers, I have a shop and would like your wholesale designs and rates.';
const ask = text => `https://wa.me/${number}?text=${encodeURIComponent(text)}`, link = (t, p) => `${SITE}/catalogue/#${encodeURIComponent(t)}${p ? '/' + encodeURIComponent(p) : ''}`;
const label = p => [p.title, p.ref].filter(Boolean).join(', ');

/* ---------- what they like, kept on this phone; what they answer, kept for this visit ---------- */
let picks = keep.get('kj_picks', []), said = visit.get('kj_taste', {}), been = visit.get('kj_been', []); if (!Array.isArray(picks)) picks = [];
const has = p => picks.some(x => x.t === p.t && x.id === p.id), say = t => { $('#live').textContent = ''; setTimeout(() => { $('#live').textContent = t; }, 60); };
function like(p) {
  const was = has(p); picks = was ? picks.filter(x => !(x.t === p.t && x.id === p.id)) : picks.concat({ t: p.t, type: p.type, id: p.id, ref: p.ref || '', title: p.title || '', photo: p.photo }).slice(-40);
  keep.set('kj_picks', picks); track(`${was ? 'unlike' : 'like'}:${p.t}:${p.id}`); counts(); say(was ? `Removed. ${picks.length} liked` : `${picks.length} liked`);
}
function counts() {
  const n = picks.length; $('#n').hidden = !n; $('#n').textContent = n; $('#openPicks').setAttribute('aria-label', n ? `My picks, ${n} liked` : 'My picks, none yet');
  $$('.pick').forEach(b => b.setAttribute('aria-pressed', has(b._p))); $('#pNone').hidden = !!n; $('#pGo').hidden = !n; $('#goText').textContent = n ? `${n} liked` : 'Nothing liked yet'; $('#goOn').textContent = trading() ? 'Ask for rates' : n ? 'Continue' : 'Skip'; bars();
  $('#saved').innerHTML = picks.map((p, i) => `<li><img src="${esc(p.photo)}" alt="" loading="lazy" /><div><p>${esc(p.type)}${label(p) ? '<br />' + esc(label(p)) : ''}</p><button type="button" class="line" data-drop="${i}" aria-label="Remove ${esc(p.type)} ${esc(label(p))}">Remove</button></div></li>`).join('');
}

/* ---------- screen 1: the varieties ---------- */
const PAGE = { WhatsApp: 'Opens WhatsApp', Instagram: 'See it on Instagram', 'Google Photos': 'Opens Google Photos', YouTube: 'Opens YouTube', Linktree: 'Opens our links' };
function tile(t) {
  const first = t.pieces[0], to = t.here ? '' : t.insta || t.url, at = place(to), ext = to && (at || t.insta);
  return `<li><a class="tile" href="${to ? esc(to) : '#' + encodeURIComponent(t.id)}" data-id="${esc(t.id)}"${ext ? ' target="_blank" rel="noopener"' : ''}><span class="pic">${first ? `<img src="${esc(first.photo)}" alt="" loading="lazy" decoding="async" />` : window.KJArt.draw(art(t.name))}</span><span class="tx"><span class="nm">${esc(t.name)}</span><span class="ct">${to ? (t.insta ? PAGE.Instagram : PAGE[at] || 'See the designs') : 'See samples'}</span>${ext ? OUT : GO}</span></a></li>`;
}
function listTypes() {
  const q = ($('#q').value || '').trim().toLowerCase(), hit = t => !q || q.split(/\s+/).every(w => t.words.includes(w) || (w.length > 3 && t.words.includes(w.replace(/s$/, '')))), A = types.filter(hit), B = asks.filter(hit);
  $('#tiles').innerHTML = A.map(tile).join(''); $('#tiles').removeAttribute('aria-busy');
  $('#askList').innerHTML = B.map(t => `<li><a href="${esc(ask(`Hi Kamal Jewellers, please send me photos of: ${t.name}`))}" target="_blank" rel="noopener" data-ask="${esc(t.id)}">${window.KJArt.draw(art(t.name))}<span>${esc(t.name)}</span></a></li>`).join(''); $('#asks').hidden = !B.length;
  $('#none').innerHTML = A.length || B.length ? (q ? `${A.length + B.length} found` : '') : `Nothing called “${esc(q)}” here. <a href="${esc(ask(`Hi Kamal Jewellers, do you have: ${q}?`))}" target="_blank" rel="noopener">Ask us on WhatsApp</a>, we may have it.`;
  $$('#tiles img').forEach(i => { i.onerror = () => { const t = all.find(x => x.id === i.closest('a').dataset.id); i.parentNode.innerHTML = window.KJArt.draw(art(t ? t.name : '')); }; });
}

/* ---------- screen 2: a few samples of one variety ---------- */
let now = null, set = [], round = 0; const seed = visit.get('kj_seed', 0) || (Math.floor(Math.random() * 2e9) + 1); visit.set('kj_seed', seed);
function mixed(t) { let s = [...t.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, seed) || 1; const A = t.pieces.slice(); for (let i = A.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [A[i], A[j]] = [A[j], A[i]]; } return A; }
const full = (t, p) => ({ ...p, t: t.id, type: t.name, what: label(p) || `${t.name} sample` });
function deal(focus) {
  const A = mixed(now), from = round * samples, more = A.slice(from, from + samples).map(p => full(now, p)); set = set.concat(more.filter(p => !set.some(x => x.id === p.id)));
  if (more.length) track(`shown:${now.id}:${more.map(p => p.id).join(',')}`.slice(0, 120)); round++;
  $('#pieces').innerHTML = set.map((p, i) => `<li><button type="button" class="pick" data-i="${i}"><img src="${esc(p.photo)}" alt="" decoding="async" /><span class="hr">${HEART}</span><span class="cap">${esc(label(p)) || 'Sample ' + (i + 1)}</span></button><button type="button" class="big" data-big="${i}" aria-label="See ${esc(label(p)) || 'sample ' + (i + 1)} large">${LENS}</button></li>`).join('');
  $$('.pick').forEach(b => { const p = b._p = set[+b.dataset.i]; b.setAttribute('aria-pressed', has(p)); b.setAttribute('aria-label', `I like ${label(p) || now.name + ' sample ' + (+b.dataset.i + 1)}`); $('img', b).onerror = () => { b.closest('li').hidden = true; }; });
  const left = A.length > round * samples && round < 2; $('#more').hidden = !left; if (focus) { const b = $$('.pick')[from]; if (b) b.focus(); }
}
function openType(t, pin) {
  now = t; round = 0; set = pin ? [full(t, pin)] : []; if (!been.includes(t.id)) { been = [t.id].concat(been).slice(0, 12); visit.set('kj_been', been); } $('#tName').textContent = t.name; $('#tText').textContent = t.text; $('#tText').hidden = !t.text; deal();
  const here = types.filter(x => x.here); $('#chips').innerHTML = '<a href="#">All</a>' + here.map(x => `<a href="#${encodeURIComponent(x.id)}"${x === t ? ' aria-current="page"' : ''}>${esc(x.name)}</a>`).join(''); const c = $('#chips [aria-current]'); $('#chips').scrollLeft = c.offsetLeft - 60;
  const to = page(t); $('#skipIn').hidden = !to; $('#skipIn').href = to || '#'; $('#skipIn').textContent = igText(t, to); $('#skipIn').dataset.t = t.id; $('#skipWa').href = ask(`Hi Kamal Jewellers, I'm looking for: ${t.name}`); $('#skipWa').dataset.t = t.id;
}
// a variety without its own page yet goes to the main Instagram link in Studio's settings
const page = t => t.insta || web(C.instagram), igText = (t, u) => (place(u) === 'Instagram' ? `See ${t.insta && t.name ? 'more ' + t.name : 'more'} on Instagram` : 'See our Instagram pages');
$('#pieces').addEventListener('click', e => { const p = e.target.closest('.pick'), b = e.target.closest('[data-big]'); if (p) like(p._p); else if (b) location.hash = `${encodeURIComponent(now.id)}/${encodeURIComponent(set[+b.dataset.big].id)}`; });
$('#more').addEventListener('click', () => deal(true));

/* ---------- one design, large ---------- */
const view = $('#view'); let at = 0, fromList = false;
function showPiece(i) {
  at = i; const p = set[i], n = set.length, img = $('#big'); flat(); img.src = p.photo; img.alt = p.what; $('#vName').textContent = [p.type, label(p)].filter(Boolean).join(': '); $('#vAt').textContent = `${i + 1} of ${n}`; $('#prev').disabled = i === 0; $('#nxt').disabled = i === n - 1; view._p = p; likeLabel();
  [i - 1, i + 1].forEach(k => { if (set[k]) new Image().src = set[k].photo; });
}
const likeLabel = () => { const on = has(view._p); $('#vLike').setAttribute('aria-pressed', on); $('#vLike').textContent = on ? 'Liked' : 'I like this'; };
const step = d => { const i = at + d; if (now && set[i]) { history.replaceState(history.state, '', `#${encodeURIComponent(now.id)}/${encodeURIComponent(set[i].id)}`); showPiece(i); } };
function flat() { $('#stage').classList.remove('in'); $('#zoom').setAttribute('aria-pressed', false); $('#zoom').textContent = 'Zoom in'; }
function zoom(e) { const s = $('#stage'), on = s.classList.toggle('in'); $('#zoom').setAttribute('aria-pressed', on); $('#zoom').textContent = on ? 'Zoom out' : 'Zoom in'; if (on) { const r = s.getBoundingClientRect(), x = e && e.clientX ? (e.clientX - r.left) / r.width : .5, y = e && e.clientY ? (e.clientY - r.top) / r.height : .4; s.scrollLeft = (s.scrollWidth - s.clientWidth) * x; s.scrollTop = (s.scrollHeight - s.clientHeight) * y; } }
$('#prev').addEventListener('click', () => step(-1)); $('#nxt').addEventListener('click', () => step(1)); $('#zoom').addEventListener('click', () => zoom());
$('#vLike').addEventListener('click', () => { like(view._p); likeLabel(); });
if (navigator.share) { $('#vShare').hidden = false; $('#vShare').addEventListener('click', () => navigator.share({ title: 'Kamal Jewellers', text: view._p.what, url: link(view._p.t, view._p.id) }).catch(() => {})); }
view.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
{ let x0 = null, y0 = 0; const s = $('#stage');      // swipe between designs, tap to zoom
  s.addEventListener('pointerdown', e => { x0 = e.isPrimary ? e.clientX : null; y0 = e.clientY; });
  s.addEventListener('pointercancel', e => { if (x0 !== null && !s.classList.contains('in')) { const d = e.clientX - x0; if (Math.abs(d) > 40) step(d < 0 ? 1 : -1); } x0 = null; });
  s.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.hypot(dx, dy) < 8) zoom(e); else if (!s.classList.contains('in') && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1); });
  $('#big').addEventListener('dragstart', e => e.preventDefault()); }
view.addEventListener('close', () => { if (!now || !location.hash.includes('/')) return; if (fromList) history.back(); else { history.replaceState(null, '', '#' + encodeURIComponent(now.id)); route(); } });

/* ---------- screen 3: three quick answers, one to a screen. Each can be skipped ---------- */
const ASK = [
  { k: 'who', h: 'Who is it for?', o: () => [['me', 'For me'], ['gift', 'A gift']] },
  { k: 'occasion', h: 'What’s the occasion?', o: () => (said.who === 'gift' ? [['wedding', 'A wedding'], ['birthday', 'A birthday or anniversary'], ['festival', 'A festival'], ['none', 'No occasion']] : [['own-wedding', 'My wedding'], ['family-wedding', 'A wedding in the family'], ['festival', 'A festival'], ['party', 'A party or function'], ['everyday', 'Everyday wear']]) },
  { k: 'when', h: 'When do you need it?', o: () => [['week', 'This week'], ['month', 'This month'], ['later', 'Later'], ['looking', 'Just looking']] },
];
const PHRASE = { me: 'me', gift: 'a gift', shop: 'my shop', 'own-wedding': 'my wedding', 'family-wedding': 'a wedding in the family', wedding: 'a wedding', birthday: 'a birthday or anniversary', festival: 'a festival', party: 'a party or function', everyday: 'everyday wear', week: 'this week', month: 'this month', later: 'later', looking: 'just looking for now' };
const trading = () => window.KJTone.now() === 'wholesale';      // a shop owner has nothing to answer: their picks are the question
function side() { if (trading()) said.who = 'shop'; else if (said.who === 'shop') delete said.who; visit.set('kj_taste', said); }
let q = 0; const forward = () => { location.hash = said.who === 'shop' || q >= ASK.length ? 'done' : 'tell/' + (q + 1); };
function openAsk(n) { q = n; const A = ASK[n - 1]; $('#aName').textContent = A.h; $('#aAt').textContent = `${n} of ${ASK.length}`; $('#opts').innerHTML = A.o().map(([v, t]) => `<li><button type="button" data-v="${v}"${said[A.k] === v ? ' aria-current="true"' : ''}>${esc(t)}</button></li>`).join(''); }
$('#opts').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = ASK[q - 1].k; if (k === 'who' && said.who !== b.dataset.v) delete said.occasion; said[k] = b.dataset.v; visit.set('kj_taste', said); track(`taste:${k}=${b.dataset.v}`); forward(); });
$('#aSkip').addEventListener('click', () => { delete said[ASK[q - 1].k]; visit.set('kj_taste', said); forward(); });

/* ---------- screen 4: their taste, and the right way on ---------- */
function liked() { const m = new Map(); picks.forEach(p => { const t = all.find(x => x.id === p.t); if (t) m.set(t, (m.get(t) || 0) + 1); }); const L = [...m].sort((a, b) => b[1] - a[1]).map(x => x[0]); return L.length ? L : been.slice(0, 1).map(id => all.find(x => x.id === id)).filter(Boolean); }
function brief() {      // the same words for WhatsApp and for a lead
  const L = [], n = picks.length, T = liked(); if (n) { L.push(n === 1 ? 'I like this design:' : `I like these ${n} designs:`); picks.slice(-10).forEach((p, i) => L.push(`${i + 1}. ${p.type}${label(p) ? ': ' + label(p) : ''} ${link(p.t, p.id)}`)); if (n > 10) L.push(`and ${n - 10} more`); } else if (T.length) L.push(`I'm looking for: ${and(T.map(t => t.name))}`);
  if (said.who) L.push(`For: ${PHRASE[said.who]}`); if (said.occasion && said.occasion !== 'none') L.push(`Occasion: ${PHRASE[said.occasion]}`); if (said.when) L.push(`Needed: ${PHRASE[said.when]}`); return L.length ? L.join('\n') : 'I have an enquiry.';
}
function openDone() {
  side(); if (trading() && !visit.get('kj_traded', 0)) { visit.set('kj_traded', 1); track('taste:who=shop'); }
  const T = liked(), names = T.map(t => t.name), shop = said.who === 'shop', soon = said.when === 'week' || said.when === 'month', browse = !shop && (said.when === 'later' || said.when === 'looking');
  $('#dName').textContent = shop ? 'Get your rates' : picks.length ? 'Here’s your taste' : 'Here’s where to go next';
  const bits = []; if (names.length) bits.push(and(names.slice(0, 3))); if (said.occasion && said.occasion !== 'none') bits.push('for ' + PHRASE[said.occasion]); else if (said.who && said.who !== 'me') bits.push('for ' + PHRASE[said.who]); if (soon) bits.push('needed ' + PHRASE[said.when]);
  $('#dText').textContent = shop ? (picks.length ? `${picks.length} design${picks.length === 1 ? '' : 's'} in your message.` : 'Send us a message, or call.') : (bits.length ? bits.join(', ') + '. ' : '') + 'We sell retail at the shop only, so come and try them on.'; $('#dPics').innerHTML = picks.slice(-8).reverse().map(p => `<li><img src="${esc(p.photo)}" alt="${esc(p.type)} ${esc(label(p))}" /></li>`).join('');
  const wa = `<li><a class="b" data-exit="whatsapp" data-t="${esc(T[0] ? T[0].id : '')}" href="${esc(ask('Hi Kamal Jewellers! I’d like to come and see these at the shop.\n' + brief()))}" target="_blank" rel="noopener">Tell us you’re coming</a><p>${picks.length || said.who ? 'Opens WhatsApp with your picks written in, so we know what to show you.' : 'Opens WhatsApp. Say what you’d like to see.'}</p></li>`;
  const come = `<li><a class="b" data-exit="directions" data-t="${esc(T[0] ? T[0].id : '')}" href="${esc($('#map').href)}" target="_blank" rel="noopener">Get directions to the shop</a><p>${esc(shopAt)}</p></li>`;
  const seen = new Set(), ig = T.slice(0, 3).concat(T.length ? [] : [{ id: '', name: '', insta: '' }]).map(t => { const u = page(t); if (!u || seen.has(u)) return ''; seen.add(u); return `<li><a class="b" data-exit="instagram" data-t="${esc(t.id)}" href="${esc(u)}" target="_blank" rel="noopener">${esc(igText(t, u))}</a>${handle(u) ? `<p>${esc(handle(u))}</p>` : ''}</li>`; }).join('');
  // buying for a shop: no form, WhatsApp with the message written, or a call
  const trade = `<li><a class="b" data-exit="whatsapp" data-t="${esc(T[0] ? T[0].id : '')}" href="${esc(ask(SHOP + (picks.length ? '\n' + brief() : '')))}" target="_blank" rel="noopener">Ask for wholesale rates on WhatsApp</a><p>${picks.length ? 'Your picks are already written in. ' : ''}Add your city and how many pieces you need, and we’ll reply with designs and rates.</p></li><li><a class="b" data-exit="call" data-t="" href="${esc($('#call').getAttribute('href'))}">Call us</a></li>`;
  $('#ways').innerHTML = shop ? trade : browse ? ig + come + wa : come + wa + ig; $('#tasteF').hidden = shop; $('#leadNote').textContent = '';
}
$('#again').addEventListener('click', () => { picks = []; said = {}; been = []; keep.set('kj_picks', picks); visit.set('kj_taste', said); visit.set('kj_been', been); counts(); location.hash = ''; });

/* ---------- moving between the screens ---------- */
let homeY = 0, homeId = '', last = '', screen = 'types', started = false; const title = document.title;
function bars() { const flow = screen !== 'types'; document.body.classList.toggle('flow', flow); $('#go').hidden = !(screen === 'type' || (screen === 'types' && picks.length)); }
function put(name, head) { const was = screen, first = !started; started = true; screen = name; ['types', 'type', 'tell', 'done'].forEach(s => { $('#' + s).hidden = s !== name; }); ['names', 'extra', 'post'].forEach(s => { $('#' + s).dataset.off = name !== 'types'; }); bars(); if (head && (was !== name || name === 'tell' || name === 'type') && !first) { scrollTo(0, 0); $(head).focus({ preventScroll: true }); } }
function route() {
  const [a, b] = location.hash.slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } }), t = all.find(x => x.id === a && x.here);
  if (screen === 'types' && a) homeY = scrollY;
  if (a === 'tell' || a === 'done' || !t) { if (view.open) view.close(); now = null; last = ''; }
  if (a === 'tell' && trading()) { location.replace('#done'); return; }
  if (a === 'tell') { const n = Math.min(3, Math.max(1, +b || 1)); openAsk(n); put('tell', '#aName'); document.title = `${ASK[n - 1].h} | Kamal Jewellers`; return; }
  if (a === 'done') { openDone(); put('done', '#dName'); document.title = `${trading() ? 'Your rates' : 'Your taste'} | Kamal Jewellers`; return; }
  if (!t) { const back = started && screen !== 'types'; put('types'); document.title = title; if (back) { scrollTo(0, homeY); const e = homeId && $(`.tile[data-id="${CSS.escape(homeId)}"]`); if (e) e.focus({ preventScroll: true }); } return; }
  homeId = t.id; const pin = b && t.pieces.find(p => p.id === b);
  if (now !== t || (pin && !set.some(p => p.id === b))) { openType(t, pin); document.title = `${t.name} | Kamal Jewellers`; put('type', b ? '' : '#tName'); }
  if (pin) { fromList = last === t.id; showPiece(set.findIndex(p => p.id === b)); if (!view.open) view.showModal(); }
  else if (view.open) { const i = at; view.close(); const e = $(`[data-big="${i}"]`); if (e) e.focus(); }
  last = pin ? t.id + '/' : t.id;
}
addEventListener('hashchange', route);
window.KJTone.onChange(() => { side(); fill(); counts(); if (screen === 'tell' || screen === 'done') route(); });
const onward = () => { location.hash = trading() ? 'done' : 'tell/1'; }; $('#goOn').addEventListener('click', onward); $('#pGo').addEventListener('click', () => { $('#picks').close(); onward(); });
$('#q').addEventListener('input', listTypes);
$('#openPicks').addEventListener('click', () => { counts(); $('#picks').showModal(); });
$('#saved').addEventListener('click', e => { const b = e.target.closest('[data-drop]'); if (!b) return; const i = +b.dataset.drop; like(picks[i]); const n = $$('[data-drop]')[Math.min(i, picks.length - 1)]; (n || $('#picks [data-close]')).focus(); });
$$('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
document.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; const t = a.dataset.id && all.find(x => x.id === a.dataset.id); if (t) { track('catalogue:' + t.name); if (!t.here) track(`exit:${t.insta ? 'instagram' : place(t.url) === 'WhatsApp' ? 'whatsapp' : 'other'}:${t.id}`); } else if (a.dataset.ask) track('exit:whatsapp:' + a.dataset.ask); else if (a.dataset.exit) track(`exit:${a.dataset.exit}:${a.dataset.t}`); else if (a.closest('.bar')) track({ wa: 'whatsapp', call: 'call', map: 'directions' }[a.id]); }, true);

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
form($('#tasteF'), $('#leadNote'), () => { track(`exit:number:${(liked()[0] || {}).id || ''}`); return { kind: 'enquiry', interest: ('Taste · ' + ([and(liked().map(t => t.name).slice(0, 4)), said.occasion && said.occasion !== 'none' ? PHRASE[said.occasion] : said.who === 'shop' ? 'for a shop' : '', said.when ? PHRASE[said.when] : ''].filter(Boolean).join(' · ') || 'Catalogue')).slice(0, 200), message: 'From the catalogue.\n' + brief() }; });
form($('#leadF'), $('#newsNote'), (f, phone) => ({ interest: 'Welcome popup · ' + f.interest.value, message: `New lead from the catalogue page. Looking for: ${f.interest.value}. Reach them at: ${phone}.` }));

/* ---------- start ---------- */
const OLD = 'Pick a type to see the designs. Save the ones you like and send them to us together.';      // an earlier default, which a save in Studio may have kept
['jhumka', 'kundan', 'meenakari', 'polki', 'chandbali', 'haathphool', 'tikka'].forEach((k, i) => $$('#dl > div')[i].insertAdjacentHTML('afterbegin', window.KJArt.draw(k)));
let shopAt = '132, Main Road, Sadar Bazar, Delhi. 10 AM - 8 PM';
function names(B) {      // an empty name hides its row, as it did on the homepage
  $$('[data-t]').forEach(e => { const v = e.dataset.t.split('.').reduce((o, k) => (o == null ? o : o[k]), B); if (typeof v !== 'string') return; const plain = /^(BUTTON|B|SPAN)$/.test(e.tagName); if (plain && !v.trim()) return; e.textContent = v; e.hidden = !v.trim(); });
  $$('#dl > div').forEach(r => { r.hidden = $('dt', r).hidden; });
}
function fill() {
  if (C.brand) names(C.brand);
  const k = C.contact || {}, L = C.linkTree || {}, open = !!(C.launch && C.launch.shopOpen === true); number = String(k.whatsapp || k.phone1 || number).replace(/\D/g, '') || number; samples = Math.min(12, Math.max(2, Math.round(+L.samples) || 6));
  shopAt = [String(k.addressHtml || '').split(/<br\s*\/?>/i).map(x => x.replace(/<[^>]*>/g, '').trim().replace(/,$/, '')).filter(Boolean).join(', '), (k.hours || '').trim()].filter(Boolean).join('. ') || shopAt;
  $('#wa').href = ask(trading() ? SHOP : 'Hi Kamal Jewellers, I’d like to visit the shop.'); if (k.phone1) $('#call').href = 'tel:' + k.phone1.replace(/[^0-9+]/g, ''); if (web(k.mapUrl)) $('#map').href = web(k.mapUrl);
  if ((L.title || '').trim()) $('#h1').textContent = L.title.trim(); if ((L.sub || '').trim() && L.sub.trim() !== OLD) $('#sub').textContent = L.sub.trim();
  const more = [['Our website', '/']]; if (open) { if ((C.saleItems || []).some(i => i && i.active !== false && Number(i.stock) > 0)) more.push(['The sale', '/shop.html']); }
  if (web(C.instagram) && !/kamaljewellers\.shop/i.test(C.instagram)) more.push(['Instagram', web(C.instagram)]); extra.forEach(([n, u]) => { if (!more.some(m => m[1] === u) && !/^https?:\/\/(www\.)?kamaljewellers\.shop\/?$/i.test(u)) more.push([n, u]); });
  $('#links').innerHTML = more.map(([n, u]) => `<li><a href="${esc(u)}"${/^http/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${esc(n)}</a></li>`).join('');
  // the sign-up form: when its words are about wholesale, only shop owners see it
  const p = C.leadPopup || {}; $('#post').hidden = p.enabled === false; if (/wholesale/i.test(`${p.heading} ${p.intro}`)) $('#post').dataset.only = 'wholesale'; else delete $('#post').dataset.only;
  if (p.heading) $('#leadH').textContent = p.heading; if (p.intro) $('#leadIntro').textContent = p.intro; if (p.btnLabel) $('#leadGo').textContent = p.btnLabel;
  $('#leadInt').innerHTML = '<option>Just browsing</option>' + all.map(t => `<option>${esc(t.name)}</option>`).join('') + '<option>Something else</option>';
}
const soon = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms, undefined))]), json = u => fetch(u).then(r => (r.ok ? r.json() : null)).catch(() => null);
(async () => {
  $('#yr').textContent = new Date().getFullYear(); counts();
  const feed = json(API + '/feed'), c = await soon(json(API + '/content?_=' + Date.now()), 6000); C = (c && c.data) || {};
  if (!(C.collections || []).length && !((C.linkTree || {}).links || []).length) C.collections = ['Jhumka', 'Kundan', 'Meenakari', 'Polki', 'Chandbali', 'Haathphool', 'Maang tikka'].map(name => ({ name }));      // the shop's own list from the homepage
  const paint = F => { sort(F); fill(); $('#find').hidden = all.length < 7; listTypes(); };
  const F = await soon(feed, 1500); side(); paint(F); counts(); route(); if (!location.hash) window.KJTone.askOnce(700);
  if (F === undefined) { const late = await feed; if (late && screen !== 'tell') { paint(late); if (screen === 'types') route(); } }
})();
})();
