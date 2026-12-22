/* The catalogue (/catalogue): pick a type → see its designs → save the good ones → send them on WhatsApp.

   The types come from three places, joined when their names mean the same ("Bridal Collection" and "Bridal"):
     Studio → Catalogue (content.linkTree.links)   a name, photos, and optionally a page elsewhere
     Studio → Collections (content.collections)    a name and photos
     Karamkaro (/api/feed)                         the newest designs, each with its reference
   A type with three or more photos opens here. One with fewer goes straight to its link. One with neither
   becomes a button that asks for photos on WhatsApp.

   Addresses: #bridal is a type, #bridal/KJ-ABC123 one design in it. Both can be shared, and Back works. */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const API = (window.KAMAL_CONFIG || {}).API_BASE || '/api', SITE = 'https://kamaljewellers.shop', PAGE = 24;
const track = l => { if (window.kjTrack) window.kjTrack('tap', l); };
const web = u => (/^https?:\/\//i.test(u || '') ? u : /^[\w-]+(\.[\w-]+)+/.test(u || '') ? 'https://' + u : ''), pic = x => { const u = x && (typeof x === 'string' ? x : x.url); return !u ? '' : /^(https?:|\/)/.test(u) ? u : '/' + u; };
const memo = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.4 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6.1-8.5 11.2-8.5 11.2z"/></svg>', GO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>', OUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16L17 7M9 7h8v8"/></svg>';

/* ---------- what each kind of jewellery looks like (art.js) and what people call it ---------- */
const KNOWN = [
  ['mangalsutra', /mangal|tanman/i, 'tanmaniya black beads मंगलसूत्र'], ['jhumka', /jhumk/i, 'jhumki earring झुमका झुमकी'], ['chandbali', /chand ?bal/i, 'earring moon चांदबाली'],
  ['tikka', /tikka|matha|passa|sheesh/i, 'maang tika matha patti passa sheeshphool मांग टीका'], ['haathphool', /haa?th ?ph|hand ?har/i, 'hathphool hand हाथफूल'], ['hair', /hair|juda|jooda|tiara|crown/i, 'juda pin clip tiara जूड़ा'],
  ['anklet', /anklet|payal|pajeb/i, 'payal pajeb पायल'], ['nath', /\bnath|nose/i, 'nose pin नथ'], ['bangle', /bangle|bracelet|kada|chooda|chuda|kangan/i, 'bangle bracelet kada kangan chooda चूड़ी कंगन कड़ा'], ['ring', /\brings?\b|anguthi/i, 'finger अंगूठी'],
  ['jhumka', /ear ?ring|\bstuds?\b|\btops\b|\bbali\b/i, 'earring jhumka jhumki bali tops studs झुमका'], ['kundan', /kundan/i, 'कुंदन'], ['polki', /polki/i, 'पोलकी'], ['meenakari', /mee?na/i, 'minakari meenakari मीनाकारी'],
  ['bridal', /brid|dulhan|wedding/i, 'bride dulhan wedding shaadi दुल्हन शादी'], ['necklace', /neck|choker|haar\b|rani|\bsets?\b|pendant|chain|mala/i, 'necklace choker haar set pendant chain हार'], ['reel', /viral|reel|trend/i, 'viral trending instagram'],
  ['star', /\bpop|film|bollywood|movie|celeb/i, 'film movie bollywood'], ['western', /western|modern|daily|office/i, 'modern daily office'],
];
const known = n => KNOWN.filter(k => k[1].test(n)), art = n => (known(n)[0] || ['necklace'])[0];
// "Bridal Collection", "Bridal Elegance" and "Bridal" are one type: compare names without their decoration
const FILLER = new Set('the our a an and all new latest best collection collections jewellery jewelry jewellry range ranges design designs piece pieces designer luxury royal antique statement elegance elegant exclusive premium look looks set sets inspired accessories accessory'.split(' '));
const plain = n => String(n).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{M}\p{N} ]+/gu, ' ').split(/\s+/).filter(w => w && !FILLER.has(w)).map(w => (w.length > 3 ? w.replace(/s$/, '') : w)).sort().join(' ');
const slug = n => String(n).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'type';
const mark = u => { let h = 5381; for (const c of u) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };      // a photo without a reference still needs a steady address

/* ---------- joining the three sources ---------- */
let C = {}, types = [], asks = [], extra = [];
const place = u => (/wa\.me|whatsapp\.com/i.test(u) ? 'WhatsApp' : /instagram|linktr\.ee/i.test(u) ? 'Instagram' : /drive\.google|photos\.(app|google)/i.test(u) ? 'Google Photos' : /youtu/i.test(u) ? 'YouTube' : /kamaljewellers\.shop|^\//i.test(u) ? '' : 'another page');
const general = l => /\b(website|whats ?app|visit|contact|instagram|location|directions|maps?|call us)\b|^(the |our )(shop|store)$|^(explore |see |view |open )?(all|full|the full)\b|^catalogue$/i.test(l.label || '') || /google\.[a-z.]+\/maps|goo\.gl\/maps|maps\.app/i.test(l.url || '');
function join(F) {
  const all = [], by = new Map(); extra = [];
  const get = name => { const k = plain(name) || String(name).toLowerCase(); if (!by.has(k)) { const t = { name: String(name).trim(), id: slug(name), pieces: [], seen: new Set(), url: '', text: '' }; while (all.some(o => o.id === t.id)) t.id += '-2'; by.set(k, t); all.push(t); } return by.get(k); };
  const add = (t, p, front) => { if (!p.photo || t.seen.has(p.photo)) return; t.seen.add(p.photo); p.id = p.ref || mark(p.photo); t.pieces[front ? 'unshift' : 'push'](p); };
  ((C.linkTree || {}).links || []).forEach(l => {
    if (!l || !(l.label || '').trim()) return; const photos = (l.images && l.images.length ? l.images : l.image ? [l.image] : []).map(pic).filter(Boolean), url = web(l.url);
    if (general(l) && photos.length < 3) { if (url) extra.push([l.label.trim(), url]); return; }
    const t = get(l.label); if (!t.url && url && !/^https?:\/\/(www\.)?kamaljewellers\.shop\/?$/i.test(url)) t.url = url; photos.forEach(photo => add(t, { photo }));
  });
  (C.collections || []).forEach(c => { if (!c || !(c.name || '').trim()) return; const t = get(c.name); (c.images || []).forEach(x => add(t, { photo: pic(x), title: ((x && x.title) || '').trim() })); });
  if (F && F.enabled) {
    (F.sections || []).forEach(s => { if (!s || !(s.title || '').trim()) return; const t = get(s.title); (s.items || []).slice().reverse().forEach(i => add(t, { photo: pic(i.photo), ref: /^[\w-]{3,40}$/.test(i.ref || '') ? i.ref : '', title: (i.title || i.name || '').trim() }, true)); });
    (F.ranges || []).forEach(x => { const t = x && by.get(plain(x.title || '')); if (t && x.text) t.text = x.text; });
  }
  all.forEach(t => { t.here = t.pieces.length > 2 || (t.pieces.length > 0 && !t.url); t.words = (t.name + ' ' + known(t.name).map(k => k[0] + ' ' + k[2]).join(' ')).toLowerCase(); });
  types = all.filter(t => t.here || t.url); asks = all.filter(t => !t.here && !t.url);
}

/* ---------- WhatsApp ---------- */
let number = '917428526559';
const ask = text => `https://wa.me/${number}?text=${encodeURIComponent(text)}`, link = (t, p) => `${SITE}/catalogue/#${encodeURIComponent(t)}${p ? '/' + encodeURIComponent(p) : ''}`;
const label = p => [p.title, p.ref].filter(Boolean).join(', ');
const about = p => `Hi Kamal Jewellers, I like this design.\n${p.type}${label(p) ? ': ' + label(p) : ''}\n${link(p.t, p.id)}`;

/* ---------- my picks, kept on this phone ---------- */
let picks = memo.get('kj_picks', []); if (!Array.isArray(picks)) picks = [];
const has = p => picks.some(x => x.t === p.t && x.id === p.id), say = t => { $('#live').textContent = ''; setTimeout(() => { $('#live').textContent = t; }, 60); };
function toggle(p) { const was = has(p); picks = was ? picks.filter(x => !(x.t === p.t && x.id === p.id)) : picks.concat({ t: p.t, type: p.type, id: p.id, ref: p.ref || '', title: p.title || '', photo: p.photo }).slice(-60); memo.set('kj_picks', picks); counts(); say(was ? 'Removed from my picks' : `Saved. ${picks.length} in my picks`); if (!was) track('pick:' + (p.ref || p.type)); return !was; }
function counts() {
  const n = picks.length; $('#n').hidden = !n; $('#n').textContent = n; $('#openPicks').setAttribute('aria-label', n ? `My picks, ${n} saved` : 'My picks, none saved yet');
  $$('.heart').forEach(b => heart(b, has(b._p))); $('#pNone').hidden = !!n; $('#pSend').hidden = !n;
  $('#pSend').href = ask(`Hi Kamal Jewellers, I like ${n === 1 ? 'this design' : `these ${n} designs`}:\n` + picks.map((p, i) => `${i + 1}. ${p.type}${label(p) ? ': ' + label(p) : ''}\n${link(p.t, p.id)}`).join('\n'));
  $('#saved').innerHTML = picks.map((p, i) => `<li><img src="${esc(p.photo)}" alt="" loading="lazy" /><div><p>${esc(p.type)}${label(p) ? '<br />' + esc(label(p)) : ''}</p><button type="button" class="line" data-drop="${i}" aria-label="Remove ${esc(p.type)} ${esc(label(p))}">Remove</button></div></li>`).join('');
}
const heart = (b, on) => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', (on ? 'Saved: ' : 'Save ') + b._p.what); };

/* ---------- screen 1: the types ---------- */
const many = n => `${n} ${n === 1 ? 'design' : 'designs'}`;
function tile(t) {
  const first = t.pieces[0], ext = !t.here, to = ext ? place(t.url) : '';
  return `<li><a class="tile" href="${ext ? esc(t.url) : '#' + encodeURIComponent(t.id)}" data-id="${esc(t.id)}"${ext && to ? ' target="_blank" rel="noopener"' : ''}><span class="pic">${first ? `<img src="${esc(first.photo)}" alt="" loading="lazy" decoding="async" />` : window.KJArt.draw(art(t.name))}</span><span class="tx"><span class="nm">${esc(t.name)}</span><span class="ct">${ext ? (to ? 'Opens ' + to : 'See the designs') : many(t.pieces.length)}</span>${ext && to ? OUT : GO}</span></a></li>`;
}
function listTypes() {
  const q = ($('#q').value || '').trim().toLowerCase(), hit = t => !q || q.split(/\s+/).every(w => t.words.includes(w) || (w.length > 3 && t.words.includes(w.replace(/s$/, '')))), A = types.filter(hit), B = asks.filter(hit);
  $('#tiles').innerHTML = A.map(tile).join(''); $('#tiles').removeAttribute('aria-busy');
  $('#askList').innerHTML = B.map(t => `<li><a href="${esc(ask(`Hi Kamal Jewellers, please send me photos of: ${t.name}`))}" target="_blank" rel="noopener" data-ask="${esc(t.name)}">${window.KJArt.draw(art(t.name))}<span>${esc(t.name)}</span></a></li>`).join(''); $('#asks').hidden = !B.length;
  $('#none').innerHTML = A.length || B.length ? (q ? `${A.length + B.length} found` : '') : `Nothing called “${esc(q)}” here. <a href="${esc(ask(`Hi Kamal Jewellers, do you have: ${q}?`))}" target="_blank" rel="noopener">Ask us on WhatsApp</a>, we may have it.`;
  $$('#tiles img').forEach(i => { i.onerror = () => { const id = i.closest('a').dataset.id, t = types.find(x => x.id === id); i.parentNode.innerHTML = window.KJArt.draw(art(t ? t.name : '')); }; });
}

/* ---------- screen 2: one type ---------- */
let now = null, shown = 0;
const ready = (t, p, i) => ({ ...p, t: t.id, type: t.name, what: label(p) || `${t.name} design ${i + 1}` });
function morePieces(focus) {
  const from = shown; shown = Math.min(now.pieces.length, shown + PAGE); const ul = $('#pieces');
  now.pieces.slice(from, shown).forEach((x, k) => {
    const p = ready(now, x, from + k), li = document.createElement('li');
    li.innerHTML = `<a class="piece" href="#${encodeURIComponent(now.id)}/${encodeURIComponent(p.id)}" aria-label="Open ${esc(p.what)}"><img src="${esc(p.photo)}" alt="" ${from + k < 4 ? '' : 'loading="lazy"'} decoding="async" /><span>${esc(label(p)) || 'Design ' + (from + k + 1)}</span></a><button type="button" class="heart">${HEART}</button>`;
    const b = $('.heart', li); b._p = p; heart(b, has(p)); b.addEventListener('click', () => heart(b, toggle(p))); $('img', li).onerror = () => { li.hidden = true; }; ul.append(li);
  });
  $('#more').hidden = shown >= now.pieces.length; $('#more').textContent = `Show more designs (${now.pieces.length - shown} left)`; if (focus && ul.children[from]) $('a', ul.children[from]).focus();
}
function openType(t) {
  now = t; shown = 0; $('#pieces').innerHTML = ''; $('#tName').textContent = t.name; $('#tCount').textContent = `${many(t.pieces.length)}. Tap a photo to see it large.`; $('#tText').textContent = t.text; $('#tText').hidden = !t.text; morePieces();
  const here = types.filter(x => x.here), n = here[(here.indexOf(t) + 1) % here.length];
  $('#chips').innerHTML = `<a href="#">All types</a>` + here.map(x => `<a href="#${encodeURIComponent(x.id)}"${x === t ? ' aria-current="page"' : ''}>${esc(x.name)}</a>`).join(''); const c = $('#chips [aria-current]'); $('#chips').scrollLeft = c.offsetLeft - 60;
  $('#next').hidden = n === t; $('#next').textContent = `Next: ${n.name}`; $('#next').href = '#' + encodeURIComponent(n.id);
  const f = $('#full'); f.hidden = !t.url; f.href = t.url || '#'; const to = place(t.url); f.textContent = to ? `More ${t.name} on ${to}` : `More ${t.name}`; if (to) { f.target = '_blank'; f.rel = 'noopener'; } else f.removeAttribute('target');
}

/* ---------- screen 3: one design, large ---------- */
const view = $('#view'); let at = 0, fromList = false;
function showPiece(i, spoken) {
  at = i; const p = ready(now, now.pieces[i], i), n = now.pieces.length, img = $('#big'); flat(); img.src = p.photo; img.alt = p.what; $('#vName').textContent = [p.type, label(p)].filter(Boolean).join(': '); $('#vAt').textContent = `${i + 1} of ${n}`; $('#prev').disabled = i === 0; $('#nxt').disabled = i === n - 1;
  $('#vAsk').href = ask(about(p)); view._p = p; saveLabel(); [i - 1, i + 1].forEach(k => { if (now.pieces[k]) new Image().src = now.pieces[k].photo; });
}
const saveLabel = () => { const on = has(view._p); $('#vSave').setAttribute('aria-pressed', on); $('#vSave').textContent = on ? 'Saved' : 'Save'; };
const step = d => { const i = at + d; if (now && now.pieces[i]) { history.replaceState(history.state, '', `#${encodeURIComponent(now.id)}/${encodeURIComponent(now.pieces[i].id)}`); showPiece(i); } };
function flat() { $('#stage').classList.remove('in'); $('#zoom').setAttribute('aria-pressed', false); $('#zoom').textContent = 'Zoom in'; }
function zoom(e) { const s = $('#stage'), on = s.classList.toggle('in'); $('#zoom').setAttribute('aria-pressed', on); $('#zoom').textContent = on ? 'Zoom out' : 'Zoom in'; if (on) { const r = s.getBoundingClientRect(), x = e && e.clientX ? (e.clientX - r.left) / r.width : .5, y = e && e.clientY ? (e.clientY - r.top) / r.height : .4; s.scrollLeft = (s.scrollWidth - s.clientWidth) * x; s.scrollTop = (s.scrollHeight - s.clientHeight) * y; } }
$('#prev').addEventListener('click', () => step(-1)); $('#nxt').addEventListener('click', () => step(1)); $('#zoom').addEventListener('click', () => zoom());
$('#vSave').addEventListener('click', () => { toggle(view._p); saveLabel(); });
$('#vAsk').addEventListener('click', () => track('whatsapp:' + (view._p.ref || view._p.type)));
if (navigator.share) { $('#vShare').hidden = false; $('#vShare').addEventListener('click', () => navigator.share({ title: 'Kamal Jewellers', text: view._p.what, url: link(view._p.t, view._p.id) }).catch(() => {})); }
view.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
{ let x0 = null, y0 = 0; const s = $('#stage');      // swipe between designs, tap to zoom
  s.addEventListener('pointerdown', e => { x0 = e.isPrimary ? e.clientX : null; y0 = e.clientY; });
  s.addEventListener('pointercancel', e => { if (x0 !== null && !s.classList.contains('in')) { const d = e.clientX - x0; if (Math.abs(d) > 40) step(d < 0 ? 1 : -1); } x0 = null; });
  s.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.hypot(dx, dy) < 8) zoom(e); else if (!s.classList.contains('in') && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1); });
  $('#big').addEventListener('dragstart', e => e.preventDefault()); }
view.addEventListener('close', () => { if (!now || !location.hash.includes('/')) return; if (fromList) history.back(); else { history.replaceState(null, '', '#' + encodeURIComponent(now.id)); route(); } });

/* ---------- moving between the screens ---------- */
let homeY = 0, homeId = '', last = '', started = false;
function route() {
  const [a, b] = location.hash.slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } }), t = types.find(x => x.id === a && x.here), first = !started; started = true;
  if (!t) {
    if (view.open) view.close(); now = null; $('#type').hidden = true; $('#types').hidden = false; document.title = title; if (last && !first) { scrollTo(0, homeY); const e = $(`.tile[data-id="${CSS.escape(homeId)}"]`); if (e) e.focus({ preventScroll: true }); } last = ''; return;
  }
  if (!last) { homeY = scrollY; } homeId = t.id;
  if (now !== t) { openType(t); $('#types').hidden = true; $('#type').hidden = false; document.title = `${t.name} | Kamal Jewellers`; if (!b) { scrollTo(0, 0); $('#tName').focus({ preventScroll: true }); } }
  const i = b ? t.pieces.findIndex(p => p.id === b) : -1;
  if (i >= 0) { while (shown <= i) morePieces(); fromList = last === t.id; showPiece(i); if (!view.open) view.showModal(); }
  else if (view.open) { const li = $('#pieces').children[at]; view.close(); if (li) { $('a', li).focus(); } }
  last = b && i >= 0 ? t.id + '/' : t.id;
}
const title = document.title; addEventListener('hashchange', route);
$('#more').addEventListener('click', () => morePieces(true));
$('#q').addEventListener('input', listTypes);
$('#bigger').addEventListener('click', () => { const on = $('#pieces').classList.toggle('big'); $('#bigger').setAttribute('aria-pressed', on); memo.set('kj_big', on ? 1 : 0); });
if (memo.get('kj_big', 0)) { $('#pieces').classList.add('big'); $('#bigger').setAttribute('aria-pressed', true); }
$('#openPicks').addEventListener('click', () => { counts(); $('#picks').showModal(); track('picks:open'); });
$('#pSend').addEventListener('click', () => track('picks:send'));
$('#saved').addEventListener('click', e => { const b = e.target.closest('[data-drop]'); if (!b) return; const i = +b.dataset.drop; toggle(picks[i]); const n = $$('[data-drop]')[Math.min(i, picks.length - 1)]; (n || $('#picks [data-close]')).focus(); });
$$('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
document.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; const t = a.dataset.id && types.find(x => x.id === a.dataset.id); if (t) track('catalogue:' + t.name); else if (a.dataset.ask) track('ask:' + a.dataset.ask); else if (a.closest('.bar')) track({ wa: 'whatsapp', call: 'call', map: 'directions' }[a.id]); }, true);

/* ---------- the welcome form, on the page instead of over it ---------- */
$('#leadF').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, note = $('#leadNote'), btn = $('#leadGo'), name = f.name.value.trim(), contact = f.contact.value.trim(), interest = f.interest.value;
  if (!name) { note.textContent = 'Please write your name.'; f.name.focus(); return; } const d = contact.replace(/\D/g, ''); if (d.length < 7 || d.length > 15) { note.textContent = 'Please check the phone number.'; f.contact.focus(); return; }
  btn.disabled = true; note.textContent = 'Sending…';
  try {
    const r = await fetch(API + '/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, phone: contact, interest: 'Welcome popup · ' + interest, message: `New lead from the catalogue page. Looking for: ${interest}. Reach them at: ${contact}.` }) });
    if (!r.ok) throw new Error(r.statusText); try { localStorage.setItem('kj_lead_done', '1'); } catch (x) {} f.reset(); note.textContent = 'Thank you. We’ll be in touch.';
  } catch (err) { console.warn(err); note.textContent = 'That didn’t send. Please try again, or message us on WhatsApp.'; }
  btn.disabled = false;
});

/* ---------- start ---------- */
function fill() {
  const k = C.contact || {}, L = C.linkTree || {}, open = !!(C.launch && C.launch.shopOpen === true); number = String(k.whatsapp || k.phone1 || number).replace(/\D/g, '') || number;
  $('#wa').href = ask('Hi Kamal Jewellers, I have an enquiry.'); if (k.phone1) $('#call').href = 'tel:' + k.phone1.replace(/[^0-9+]/g, ''); if (web(k.mapUrl)) $('#map').href = web(k.mapUrl);
  if ((L.title || '').trim()) $('#h1').textContent = L.title.trim(); if ((L.sub || '').trim()) $('#sub').textContent = L.sub.trim();
  const more = [['Our website', '/']]; if (open) { if ((C.saleItems || []).some(i => i && i.active !== false && Number(i.stock) > 0)) more.push(['The sale', '/shop.html']); }
  else {      // this page is the Instagram bio link: the launch list counts who came from there
    const q = new URLSearchParams(location.search), u = new URLSearchParams(); ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach(x => { if (q.get(x)) u.set(x, q.get(x)); });
    if (!u.has('utm_source')) { u.set('utm_source', 'instagram'); u.set('utm_medium', 'bio'); u.set('utm_campaign', 'launch'); } more.push(['Online shop: join the launch list', '/trade.html?' + u + '#launch']);
  }
  if (web(C.instagram)) more.push(['Instagram', web(C.instagram)]); extra.forEach(([n, u]) => { if (!more.some(m => m[1] === u) && !/^https?:\/\/(www\.)?kamaljewellers\.shop\/?$/i.test(u)) more.push([n, u]); });
  $('#links').innerHTML = more.map(([n, u]) => `<li><a href="${esc(u)}"${/^http/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${esc(n)}</a></li>`).join('');
  const p = C.leadPopup || {}; $('#post').hidden = p.enabled === false; if (p.heading) $('#leadH').textContent = p.heading; if (p.intro) $('#leadIntro').textContent = p.intro; if (p.btnLabel) $('#leadGo').textContent = p.btnLabel;
  $('#leadInt').innerHTML = '<option>Just browsing</option>' + types.concat(asks).map(t => `<option>${esc(t.name)}</option>`).join('') + '<option>Something else</option>';
}
const soon = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms, undefined))]);
const json = u => fetch(u).then(r => (r.ok ? r.json() : null)).catch(() => null);
(async () => {
  $('#yr').textContent = new Date().getFullYear(); counts();
  const feed = json(API + '/feed'), c = await soon(json(API + '/content?_=' + Date.now()), 6000); C = (c && c.data) || {};
  if (!(C.collections || []).length && !((C.linkTree || {}).links || []).length) C.collections = ['Jhumka', 'Kundan', 'Meenakari', 'Polki', 'Chandbali', 'Haathphool', 'Maang tikka'].map(name => ({ name }));      // the shop's own list from the homepage
  const paint = F => { join(F); fill(); $('#find').hidden = types.length + asks.length < 7; listTypes(); };
  const F = await soon(feed, 1500); paint(F); route();
  if (F === undefined) { const late = await feed; if (late) { const h = now && now.id; paint(late); if (h) { now = null; route(); } } }
})();
})();
