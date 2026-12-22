/* ============================================================
   KAMAL JEWELLERS — shared shop code (homepage, /shop.html, /product.html)

   - Content: the same Studio content as always (/api/content).
   - Sale pieces: Studio → Flash sale. Prices shown here are for display;
     the Worker re-prices every reservation from the saved items.
   - The bag: a reservation list kept in this browser (localStorage). Sending
     it creates one lead (kind "reservation") that goes to Karamkaro with its
     items. Nothing is charged online.
   - Every form sends where the visitor came from (page, landing page,
     referrer host, utm_*), so Karamkaro can tell Instagram from Google.
   Exposes window.KJ.
   ============================================================ */
(function () {
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => (s == null ? '' : String(s)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const API = ((window.KAMAL_CONFIG || {}).API_BASE) || '/api';
const digits = s => String(s || '').replace(/[^0-9]/g, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const abs = u => (/^(https?:|\/|data:|blob:)/.test(u) ? u : '/' + u);   // saved paths are relative to the site root
const imgUrl = x => (x == null ? null : (typeof x === 'string' ? x : x.url || null));
const norm = u => (/^https?:\/\//.test(u || '') ? u : u ? 'https://' + u : '#');
const inr = n => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
const PHONE_PATTERN = '\\+?(?=(?:[^0-9]*[0-9]){7,15}[^0-9]*$)[0-9 .\\(\\)\\-]+';
const PHONE_TITLE = 'Enter a phone number with 7 to 15 digits, including the country code if needed.';

const ICON = {
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 9.5c.3 1.8 2.3 4 4.4 4.7l1.1-1.2 1.8.8c-.2 1-1 1.7-2 1.7-3.2 0-6-2.8-6-6 0-1 .7-1.8 1.7-2l.8 1.8L9 9.5z"/></svg>',
  call: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v10h16V10"/><path d="M3 10l2-6h14l2 6"/><path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M10 20v-5h4v5"/></svg>',
  tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12V4h8l10 10-8 8L3 12z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>',
  boxes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13h8v8H3zM13 13h8v8h-8zM8 3h8v8H8z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
};

/* ---------- content ---------- */
const FALLBACK = {
  contact: { addressHtml: '132, Main Road, Sadar Bazar,<br/>Delhi — 110006', phone1: '+91 98119 07365', phone2: '+91 99999 25670',
             whatsapp: '+91 74285 26559', hours: '10 AM - 8 PM', instaLabel: '@jewellery_by_kamal', mapUrl: 'https://www.google.com/maps/search/Kamal+Jewellers+Sadar+Bazar+Delhi',
             footerBrand: "Handcrafted artificial jewellery from Sadar Bazar, for shops across India and for every celebration." },
  instagram: '', reviews: [], saleItems: [], saleHead: {}, linkTree: { links: [] }, storeImages: [], videoSection: {},
  catalogueBox: {}, leadPopup: { enabled: true, delaySec: 1, frequency: 'once' }, announcement: {}, seo: {},
  launch: { shopOpen: false, date: '', title: '', text: '' },
};
function merge(base, over) {
  if (Array.isArray(over)) return over;
  if (over && typeof over === 'object') { const o = Object.assign({}, base); for (const k in over) o[k] = merge(base ? base[k] : undefined, over[k]); return o; }
  return over === undefined ? base : over;
}
async function load() {
  try {
    // pages start this request from <head>, before the stylesheet and scripts have run
    const early = API === '/api' && window.__kc;
    const j = await Promise.race([early || fetch(API + '/content?_=' + Date.now()).then(r => (r.ok ? r.json() : null)), sleep(3500).then(() => null)]);
    if (j && j.data) return merge(FALLBACK, j.data);
  } catch (e) { console.warn('content fetch failed — using built-in copy', e); }
  return FALLBACK;
}

/* ---------- sale pieces ---------- */
function items(C) {
  return ((C && C.saleItems) || []).filter(i => i && i.id && i.active !== false).map(i => {
    const mrp = Math.round(Number(i.originalPrice) || 0), off = Math.max(0, Math.min(99, Number(i.discountPct) || 0));
    const images = (Array.isArray(i.images) && i.images.length ? i.images : (i.photo ? [i.photo] : [])).map(imgUrl).filter(Boolean).map(abs);
    return {
      id: String(i.id), name: i.name || 'Sale piece', sku: i.sku || '', category: String(i.category || '').trim(),
      images, note: i.note || '', description: i.description || '',
      details: (i.details || []).filter(d => d && (d.label || d.value)),
      reviews: (i.reviews || []).filter(r => r && (r.text || r.name)),
      mrp, off, price: Math.round(mrp * (1 - off / 100)), stock: Math.max(0, Math.floor(Number(i.stock) || 0)),
    };
  });
}
const priceHtml = p => `<p class="price"><b>${inr(p.price)}</b>${p.off ? `<s>${inr(p.mrp)}</s><span class="off">${esc(p.off)}% off</span>` : ''}</p>`;
const productHref = p => 'product.html?id=' + encodeURIComponent(p.id);
function badges(p) {
  const out = p.stock <= 0, low = !out && p.stock <= 3;
  return `<div class="pc-badges">${p.off ? `<span class="badge sale">−${esc(p.off)}%</span>` : ''}${out ? '<span class="badge out">Sold out</span>' : low ? `<span class="badge low">Only ${p.stock} left</span>` : ''}</div>`;
}
function card(p, { eager = false } = {}) {
  const out = p.stock <= 0, href = productHref(p);
  const imgs = p.images.slice(0, 2).map((u, k) => `<img src="${esc(u)}" alt="" ${eager && !k ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />`).join('') || '<span class="ph-empty">Photo soon</span>';
  return `<article class="pc${out ? ' is-out' : ''}">
    <a class="pc-media" href="${href}" tabindex="-1" aria-hidden="true">${imgs}</a>${badges(p)}
    <div class="pc-body">${p.category ? `<p class="pc-cat">${esc(p.category)}</p>` : ''}
      <h3 class="pc-name"><a href="${href}" data-track="product:${esc(p.sku || p.id)}">${esc(p.name)}</a></h3>
      ${priceHtml(p)}</div>
    <button class="pc-add" type="button" data-add="${esc(p.id)}" ${out ? 'disabled' : ''} data-track="add-to-bag">${out ? 'Sold out' : 'Add to bag'}</button>
  </article>`;
}

/* ---------- contact links ---------- */
let C = FALLBACK;
const waNumber = () => digits(C.contact.whatsapp) || digits(C.contact.phone1);
const waHref = msg => 'https://wa.me/' + waNumber() + '?text=' + encodeURIComponent(msg || 'Hi Kamal Jewellers, I have an enquiry.');
const telHref = () => 'tel:' + String(C.contact.phone1 || '').replace(/[^0-9+]/g, '');
const mapHref = () => C.contact.mapUrl || FALLBACK.contact.mapUrl;
// Any page: data-wa (optional data-wa-msg), data-tel, data-map get their links.
function wireContact() {
  $$('[data-wa]').forEach(a => { a.href = waHref(a.dataset.waMsg); });
  $$('[data-tel]').forEach(a => { a.href = telHref(); });
  $$('[data-map]').forEach(a => { a.href = mapHref(); });
}

// Every page has the same footer: #fBrand, #fPhones, #fAddr, #fHours, #fInsta, #yr (any may be missing).
function fillFooter() {
  const c = C.contact, set = (id, f) => { const el = document.getElementById(id); if (el) f(el); };
  const tel = p => `<a href="tel:${esc(p.replace(/[^0-9+]/g, ''))}">${esc(p)}</a>`;
  set('fBrand', el => { el.textContent = c.footerBrand || ''; });
  set('fPhones', el => { el.innerHTML = [c.phone1, c.phone2].filter(Boolean).map(tel).join('') + (c.whatsapp ? `<a href="${esc(waHref())}" target="_blank" rel="noopener">WhatsApp ${esc(c.whatsapp)}</a>` : ''); });
  set('fAddr', el => { el.innerHTML = c.addressHtml || ''; });
  set('fHours', el => { el.textContent = (c.hours || '').trim(); });
  set('fInsta', el => { el.href = norm(C.instagram) === '#' ? mapHref() : norm(C.instagram); el.textContent = c.instaLabel || 'Instagram'; });
  set('yr', el => { el.textContent = new Date().getFullYear(); });
  if (ITEMS.length && shopOpen()) $$('[data-sale-link]').forEach(a => { a.hidden = false; });
  $$('[data-launch-link]').forEach(a => { a.hidden = shopOpen(); });
}

/* ---------- where the visitor came from ---------- */
(function remember() {
  try {
    if (sessionStorage.getItem('kj_land')) return;
    const q = new URLSearchParams(location.search), land = { landing: location.pathname + location.search };
    if (document.referrer && !document.referrer.startsWith(location.origin)) land.referrer = document.referrer;
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(k => { if (q.get(k)) land[k] = q.get(k).slice(0, 100); });
    sessionStorage.setItem('kj_land', JSON.stringify(land));
  } catch (e) {}
})();
function context() {
  let land = {};
  try { land = JSON.parse(sessionStorage.getItem('kj_land') || '{}'); } catch (e) {}
  return { ...land, page: location.pathname + location.search, device: matchMedia('(hover:none)').matches ? 'mobile' : 'desktop' };
}
async function post(payload) {
  const r = await fetch(API + '/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, context: context() }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const err = new Error(d.error || r.statusText); err.status = r.status; err.data = d; throw err; }
  return d;
}

/* ---------- dialogs + toast ---------- */
// Focus the dialog itself, not its first button: otherwise phones open every sheet with a focus ring on ×.
// Keyboard users are one Tab away from the first control.
function openDlg(d) {
  if (!d) return;
  if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
  d.tabIndex = -1; d.focus({ preventScroll: true });
  document.documentElement.style.overflow = 'hidden';
}
function closeDlg(d) { if (!d) return; if (d.close) d.close(); else d.removeAttribute('open'); }
function onDialogClose() { if (!$$('dialog[open]').length) document.documentElement.style.overflow = ''; }
function wireDialog(d) {
  d.addEventListener('close', onDialogClose);
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) closeDlg(d); });
}
let toastT;
function toast(msg, action, fn) {
  let t = $('#kjToast');
  if (!t) { t = document.createElement('div'); t.id = 'kjToast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.innerHTML = esc(msg) + (action ? `<button type="button">${esc(action)}</button>` : '');
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('on'); fn(); };
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200);
}

/* ---------- launch: the online shop stays covered until Studio opens it ---------- */
// Studio → Settings → Online shop launch writes C.launch { shopOpen, date, title, text }.
// No setting at all means covered: the online shop launches later. The physical shop, wholesale,
// the catalogue and enquiries all stay live meanwhile.
// ?preview=shop lifts the cover in this tab only, so the owner can check pages before launch day
// (the Worker still refuses reservations until it is really open). ?preview=off ends it.
let preview = false;
try {
  const q = location.search;
  if (/[?&]preview=shop\b/.test(q)) sessionStorage.setItem('kj_preview_shop', '1');
  if (/[?&]preview=off\b/.test(q)) sessionStorage.removeItem('kj_preview_shop');
  preview = sessionStorage.getItem('kj_preview_shop') === '1';
} catch (e) {}
const launch = () => Object.assign({ shopOpen: false, date: '', title: '', text: '' }, C.launch || {});
const isLive = () => launch().shopOpen === true;
const shopOpen = () => isLive() || preview;
// "2027-01-30" or "2027-01-30T11:00", in the shop's clock (IST). A bare date means 10 AM, when the shop opens.
function launchAt() {
  const d = String(launch().date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(d)) return null;
  const at = new Date(d.length <= 10 ? d + 'T10:00:00+05:30' : d.slice(0, 16) + ':00+05:30');
  return isNaN(at) ? null : at;
}
const joined = () => { try { return localStorage.getItem('kj_wait') === '1'; } catch (e) { return false; } };
const lastWord = s => esc(s).replace(/(\S+)\s*$/, '<em class="shine">$1</em>');
const shareUrl = medium => location.origin + '/?utm_source=whatsapp&utm_medium=' + medium + '&utm_campaign=launch';

// The board: what covers the online shop. opts.piece = a product name, when it covers one product.
function board(opts = {}) {
  const L = launch(), at = launchAt(), now = Date.now();
  const title = L.title ? lastWord(L.title) : 'Launching <em class="shine">soon.</em>';
  const text = L.text || (opts.piece
    ? `“${opts.piece}” is part of our online boutique, which opens soon. Ask about it on WhatsApp today, or join the launch list and we'll message you the moment it opens.`
    : 'We are bringing the Sadar Bazar shop online: browse, reserve from your phone and confirm on WhatsApp. Join the launch list and you hear first, before anyone else.');
  const cd = at && at > now
    ? `<div class="cd" data-cd="${at.getTime()}" role="timer" aria-label="Time until launch">${['days', 'hours', 'mins', 'secs'].map(u => `<span><b data-u="${u}">00</b><i>${u}</i></span>`).join('')}</div>`
    : at ? '<p class="cd-soon">Opening any day now</p>' : '';
  const when = at && at > now ? `<p class="board-date">${new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(at)}</p>` : '';
  const ask = opts.piece ? waHref(`Hi Kamal Jewellers, I saw “${opts.piece}” on your website. Is it available?`) : waHref('Hi Kamal Jewellers, I would like to know more about your jewellery.');
  return `<div class="board" data-board>
    <span class="board-glint" aria-hidden="true"></span><span class="sparkles" data-sparkle="8" aria-hidden="true"></span>
    <p class="eyebrow">${esc(opts.eyebrow || 'The online boutique · under wraps')}</p>
    <h2 class="display board-h">${title}</h2>${when}
    <p class="board-text">${esc(text)}</p>
    ${cd}
    <form class="wl" novalidate data-wl${joined() ? ' hidden' : ''}>
      <label class="field"><span class="sr">Your name</span><input name="name" autocomplete="name" required maxlength="120" placeholder="Your name" /></label>
      <label class="field"><span class="sr">WhatsApp number</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="40" pattern="${PHONE_PATTERN}" title="${PHONE_TITLE}" required placeholder="WhatsApp number" /></label>
      <button class="btn gold" type="submit" data-track="waitlist-submit">Join the launch list</button>
      <p class="note" role="status"></p>
    </form>
    <div class="wl-done" data-wl-done${joined() ? '' : ' hidden'}>
      <p class="wl-ok"><span aria-hidden="true">✦</span> You're on the launch list. We'll WhatsApp you first.</p>
      <p class="wl-save">One more step: say hi on WhatsApp and save our number. Our launch message can only reach phones that have it saved.</p>
      <div class="wl-act">
        <a class="btn gold" href="${esc(waHref('Hi Kamal Jewellers, I have joined your launch list. Please send me the link when the online boutique opens.'))}" target="_blank" rel="noopener" data-track="waitlist-hi">Say hi on WhatsApp</a>
        <a class="btn" href="https://wa.me/?text=${encodeURIComponent('Kamal Jewellers from Sadar Bazar is opening its online boutique. Join the launch list: ' + shareUrl('share'))}" target="_blank" rel="noopener" data-track="waitlist-share">Tell a friend</a>
      </div>
    </div>
    <p class="board-alt">The shop in Sadar Bazar is open today · <a href="${esc(ask)}" target="_blank" rel="noopener" data-track="board-whatsapp">${opts.piece ? 'Ask about this piece' : 'WhatsApp us'}</a> · <a href="/trade.html#visit">Visit us</a></p>
  </div>`;
}
let cdTimer = 0;
function tickCountdowns() {
  const all = $$('[data-cd]');
  if (!all.length) { clearInterval(cdTimer); cdTimer = 0; return; }
  all.forEach(el => {
    let s = Math.max(0, Math.floor((Number(el.dataset.cd) - Date.now()) / 1000));
    const v = { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, mins: Math.floor(s / 60) % 60, secs: s % 60 };
    $$('b[data-u]', el).forEach(b => {
      const nv = String(v[b.dataset.u]).padStart(2, '0');
      if (b.textContent !== nv) { b.textContent = nv; b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); }
    });
    if (s === 0) el.outerHTML = '<p class="cd-soon">Opening any moment</p>';
  });
}
function wireBoards(root = document) {
  if ($('[data-cd]', root) && !cdTimer) { tickCountdowns(); cdTimer = setInterval(tickCountdowns, 1000); }
  $$('[data-wl]', root).forEach(f => {
    if (f.dataset.wired) return; f.dataset.wired = '1';
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const note = $('.note', f), btn = $('button', f), b = f.closest('[data-board]');
      const name = f.name.value.trim(), phone = f.phone.value.trim();
      if (!name || !phone) { note.textContent = 'Please add your name and WhatsApp number.'; return; }
      if (!f.phone.checkValidity()) { note.textContent = PHONE_TITLE; return; }
      btn.disabled = true; note.textContent = 'Adding you…';
      const piece = f.closest('[data-piece-name]');
      try {
        await post({ kind: 'waitlist', name, phone, interest: 'Launch list',
                     message: 'Joined the launch list on the website' + (piece ? ` (was looking at “${piece.dataset.pieceName}”)` : '') });
        try { localStorage.setItem('kj_wait', '1'); localStorage.setItem('kj_lead_done', '1'); } catch (x) {}
        $$('[data-wl]').forEach(x => { x.hidden = true; });
        $$('[data-wl-done]').forEach(x => { x.hidden = false; });
        if (b) b.classList.add('joined');
      } catch (err) { console.warn(err); note.textContent = 'Could not add you right now. Please WhatsApp us instead.'; btn.disabled = false; }
    });
  });
  if (window.KJFX) window.KJFX.decorate(root);
}
// Gold satin crossing the covered pieces, like a wrapped gift. The horizontal one carries a moving line of text.
function ribbons() {
  const line = 'Launching soon ✦ Kamal Jewellers ✦ The online boutique ✦ '.repeat(4);
  return `<div class="ribbon h" aria-hidden="true"><span><b>${line}${line}</b></span></div><div class="ribbon v" aria-hidden="true"></div>`;
}
// Replace a page's main content with the board over a blurred, ribbon-wrapped glimpse of the pieces.
function coverPage(main, { images = [], piece = '', eyebrow } = {}) {
  const pics = images.filter(Boolean), tiles = pics.length ? Array.from({ length: 8 }, (_, i) => pics[i % pics.length]) : Array(8).fill('');
  main.innerHTML = `<section class="cover" data-loop${piece ? ` data-piece-name="${esc(piece)}"` : ''}>
    <div class="cover-bg${pics.length ? '' : ' ghost'}" aria-hidden="true">${tiles.map(u => u ? `<img src="${esc(u)}" alt="" decoding="async" />` : '<i></i>').join('')}</div>
    ${ribbons()}
    <div class="wrap cover-in">${board({ piece, eyebrow })}</div>
  </section>`;
  wireBoards(main);
}
function previewFlag() {
  if (!preview || isLive()) return;
  const el = document.createElement('a');
  el.className = 'preview-flag'; el.href = '?preview=off';
  el.innerHTML = 'Preview: visitors still see “launching soon”. <b>End preview</b>';
  document.body.appendChild(el);
}

/* ---------- the bag ---------- */
const BAG = 'kj_bag';
const listeners = [];
const bag = {
  get() { try { const b = JSON.parse(localStorage.getItem(BAG) || '[]'); return Array.isArray(b) ? b.filter(l => l && l.id && l.qty > 0) : []; } catch (e) { return []; } },
  set(lines) { try { localStorage.setItem(BAG, JSON.stringify(lines)); } catch (e) {} listeners.forEach(f => f()); },
  add(id, qty = 1, max = 99) {
    const lines = bag.get(), l = lines.find(x => x.id === id);
    if (l) l.qty = Math.min(max, l.qty + qty); else lines.push({ id, qty: Math.min(max, qty) });
    bag.set(lines);
  },
  qty(id, qty) { bag.set(bag.get().map(l => (l.id === id ? { ...l, qty } : l)).filter(l => l.qty > 0)); },
  remove(id) { bag.set(bag.get().filter(l => l.id !== id)); },
  count() { return bag.get().reduce((s, l) => s + l.qty, 0); },
  onChange(f) { listeners.push(f); },
};
window.addEventListener('storage', e => { if (e.key === BAG) listeners.forEach(f => f()); });   // another tab

let ITEMS = [], byId = new Map(), interests = ['General enquiry'];
function paintCount() { const n = bag.count(); $$('.bag-n').forEach(el => { el.textContent = n || ''; el.dataset.n = n; }); $$('[data-bag]').forEach(b => b.setAttribute('aria-label', `Your bag, ${n} piece${n === 1 ? '' : 's'}`)); }

function addToBag(id, qty = 1, btn) {
  if (!shopOpen()) return;
  const p = byId.get(id); if (!p || p.stock <= 0) return;
  const have = (bag.get().find(l => l.id === id) || {}).qty || 0;
  if (have >= p.stock) { toast(`All ${p.stock} in stock are already in your bag`, 'View bag', openBag); return; }
  bag.add(id, qty, p.stock);
  if (btn) { btn.classList.add('added'); const t = btn.textContent; btn.textContent = 'Added ✓'; setTimeout(() => { btn.classList.remove('added'); btn.textContent = t; }, 1600); }
  toast('Added to your bag', 'View bag', openBag);
}

const DRAWER = `<dialog class="drawer" id="bagDlg" aria-labelledby="bagH">
  <div class="dr-head"><h3 id="bagH">Your bag</h3><button class="x" type="button" data-close aria-label="Close">✕</button></div>
  <div class="dr-body" id="bagBody"></div>
  <div class="dr-foot" id="bagFoot"></div>
</dialog>`;
let step = 'list', lastOrder = null;
function openBag() { if (!shopOpen()) return; step = lastOrder ? 'done' : 'list'; renderBag(); openDlg($('#bagDlg')); }

function bagLines() {
  return bag.get().map(l => { const p = byId.get(l.id); return { ...l, p, ok: !!(p && p.stock > 0), qty: p ? Math.min(l.qty, Math.max(p.stock, 1)) : l.qty }; });
}
function renderBag() {
  const body = $('#bagBody'), foot = $('#bagFoot'); if (!body) return;
  const lines = bagLines(), ok = lines.filter(l => l.ok);
  const total = ok.reduce((s, l) => s + l.p.price * l.qty, 0), count = ok.reduce((s, l) => s + l.qty, 0);
  $('#bagH').textContent = step === 'done' ? 'Reserved' : step === 'form' ? 'Reserve' : `Your bag${count ? ` (${count})` : ''}`;

  if (step === 'done' && lastOrder) {
    const o = lastOrder;
    const msg = `Hi Kamal Jewellers, I've reserved on your website${o.ref ? ` — ref ${o.ref}` : ''}.\n` + o.items.map(l => `${l.qty} × ${l.name}${l.sku ? ` [${l.sku}]` : ''} @ ${inr(l.unit_price)}`).join('\n') + `\nTotal ${inr(o.total)}. Please confirm availability.`;
    body.innerHTML = `<div class="done"><p class="eyebrow">Thank you, ${esc(o.name)}</p>
      <h3 class="display" style="font-size:34px;margin:14px 0 6px">Your pieces are <em>reserved.</em></h3>
      ${o.ref ? `<span class="ref">${esc(o.ref)}</span>` : ''}
      <p class="muted">We'll confirm availability on WhatsApp${o.preference === 'delivery' ? ' and talk about delivery' : ' and keep them for you at the shop'}. Nothing has been charged.</p>
      ${o.dropped ? `<p class="muted" style="margin-top:10px">${o.dropped} piece${o.dropped === 1 ? ' was' : 's were'} sold out just now and ${o.dropped === 1 ? 'isn\'t' : 'aren\'t'} included.</p>` : ''}
      ${o.items.map(l => `<div class="line" style="grid-template-columns:1fr auto"><div><h4>${esc(l.qty)} × ${esc(l.name)}</h4>${l.sku ? `<p class="sku">${esc(l.sku)}</p>` : ''}</div><b class="tnum">${inr(l.line_total)}</b></div>`).join('')}
      <div class="dr-sum" style="margin-top:14px"><span>Total</span><b>${inr(o.total)}</b></div></div>`;
    foot.hidden = false;
    foot.innerHTML = `<a class="btn solid block" href="${esc(waHref(msg))}" target="_blank" rel="noopener" data-track="reserve-whatsapp">${ICON.wa}Also send on WhatsApp</a>
      <button class="skip" type="button" id="bagAgain" style="margin-top:8px">Keep browsing</button>`;
    $('#bagAgain').onclick = () => { lastOrder = null; step = 'list'; closeDlg($('#bagDlg')); };
    return;
  }

  if (!lines.length) {
    body.innerHTML = `<div class="dr-empty"><h4>Your bag is empty</h4><p>Add sale pieces to reserve them. Nothing is charged online — we confirm on WhatsApp.</p>
      <a class="btn solid" href="shop.html">Shop the sale</a></div>`;
    foot.innerHTML = ''; foot.hidden = true; return;
  }
  foot.hidden = false;

  if (step === 'form') {
    body.innerHTML = `<p class="muted" style="margin-top:16px">${count} piece${count === 1 ? '' : 's'} · <b class="tnum" style="color:var(--ink)">${inr(total)}</b>. Leave your details and we'll confirm availability on WhatsApp.</p>
      <form class="form" id="resF" novalidate>
        <label class="field">Your name<input name="name" autocomplete="name" required maxlength="120" /></label>
        <label class="field">Phone (WhatsApp)<input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="40" pattern="${PHONE_PATTERN}" title="${PHONE_TITLE}" required /></label>
        <fieldset class="field" style="border:0;padding:0;margin:0">How would you like them?
          <div class="choice"><label><input type="radio" name="pref" value="collect" checked />Collect from the shop</label><label><input type="radio" name="pref" value="delivery" />Ask about delivery</label></div>
        </fieldset>
        <label class="field">Anything else? <small>(optional)</small><textarea name="message" rows="2" maxlength="1000" placeholder="Colour, size, gift wrap…"></textarea></label>
        <p class="note" id="resNote" role="status"></p>
      </form>`;
    foot.innerHTML = `<button class="btn solid block" type="submit" form="resF" id="resGo" data-track="reserve-submit">Reserve ${count} piece${count === 1 ? '' : 's'}</button>
      <button class="skip" type="button" id="resBack" style="margin-top:6px">Back to bag</button>`;
    $('#resBack').onclick = () => { step = 'list'; renderBag(); };
    $('#resF').addEventListener('submit', submitReservation);
    setTimeout(() => { try { $('#resF').name.focus(); } catch (e) {} }, 50);
    return;
  }

  body.innerHTML = lines.map(l => {
    const p = l.p, img = p && p.images[0];
    return `<div class="line" data-line="${esc(l.id)}">
      ${img ? `<img src="${esc(img)}" alt="" loading="lazy" />` : '<span class="ph"></span>'}
      <div><h4>${p ? `<a href="${esc(productHref(p))}">${esc(p.name)}</a>` : 'A piece no longer on sale'}</h4>
        ${p && p.sku ? `<p class="sku">${esc(p.sku)}</p>` : ''}
        ${l.ok ? priceHtml(p) : '<p class="warn">No longer available — remove it to reserve the rest</p>'}</div>
      <div class="line-r">
        ${l.ok ? `<div class="qty" role="group" aria-label="Quantity"><button type="button" data-q="-1" aria-label="One fewer" ${l.qty <= 1 ? 'disabled' : ''}>−</button><output>${l.qty}</output><button type="button" data-q="1" aria-label="One more" ${l.qty >= p.stock ? 'disabled' : ''}>+</button></div>` : '<span></span>'}
        <button class="line-x" type="button" data-rm>Remove</button></div>
    </div>`;
  }).join('');
  foot.innerHTML = `<div class="dr-sum"><span>Subtotal</span><b>${inr(total)}</b></div>
    <p class="dr-fine">Nothing is charged online. We'll confirm availability and the total on WhatsApp.</p>
    <button class="btn solid block" type="button" id="bagNext" ${ok.length ? '' : 'disabled'} data-track="reserve-start">Reserve these pieces</button>`;
  $('#bagNext').onclick = () => { step = 'form'; renderBag(); };
}

async function submitReservation(e) {
  e.preventDefault();
  const f = e.target, note = $('#resNote'), go = $('#resGo');
  const name = f.name.value.trim(), phone = f.phone.value.trim();
  if (!name || !phone) { note.textContent = 'Please add your name and phone number.'; return; }
  if (!f.phone.checkValidity()) { note.textContent = PHONE_TITLE; return; }
  const lines = bagLines().filter(l => l.ok), said = f.message.value.trim(), pref = f.pref.value;
  // What the shop sees if the server can't price it (an older Worker): the same pieces, at the prices on screen.
  const local = lines.map(l => ({ qty: l.qty, name: l.p.name, sku: l.p.sku || null, unit_price: l.p.price, line_total: l.p.price * l.qty }));
  const localTotal = local.reduce((s, l) => s + l.line_total, 0);
  const summary = ['Reservation from the website bag', ...local.map(l => `${l.qty} × ${l.name}${l.sku ? ` [${l.sku}]` : ''} @ ${inr(l.unit_price)}`),
    `Total shown ${inr(localTotal)}`, pref === 'delivery' ? 'Wants to ask about delivery' : 'Will collect from the shop', ...(said ? ['Note: ' + said] : [])].join('\n');
  go.disabled = true; note.className = 'note'; note.textContent = 'Reserving…';
  try {
    const r = await post({ kind: 'reservation', name, phone, preference: pref, note: said, message: summary,
                           items: lines.map(l => ({ id: l.id, qty: l.qty })) });
    const priced = Array.isArray(r.items) && r.items.length;
    lastOrder = { ref: r.ref || '', items: priced ? r.items : local, total: priced ? r.total : localTotal, name, preference: pref, dropped: (r.dropped || []).length };
    step = 'done'; bag.set([]); renderBag();
  } catch (err) {
    console.warn(err);
    if (err.status === 403 && err.data && err.data.closed) {
      note.textContent = 'The online shop isn\'t open yet, so this was only a preview. Nothing was sent.';
      go.disabled = false; return;
    }
    if (err.status === 409) {
      (err.data && err.data.dropped || []).forEach(id => bag.remove(id));
      step = 'list'; renderBag(); toast('Those pieces just sold out — your bag is updated');
      return;
    }
    note.textContent = 'Could not reserve right now. Please try again, or message us on WhatsApp.';
    go.disabled = false;
  }
}

/* ---------- enquiry + wholesale sheets ---------- */
const SHEETS = `<dialog class="sheet" id="enq" aria-labelledby="enqH">
  <button class="x" type="button" data-close aria-label="Close">✕</button>
  <div id="enqForm">
    <p class="eyebrow">Enquire</p>
    <h3 id="enqH" class="display">Tell us what <em>you're after.</em></h3>
    <form class="form" id="enqF" novalidate>
      <div class="two"><label class="field">Your name<input name="name" autocomplete="name" required maxlength="120" /></label>
      <label class="field">Phone<input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="40" pattern="${PHONE_PATTERN}" title="${PHONE_TITLE}" required /></label></div>
      <label class="field">Interested in<select name="interest" id="enqInt"></select></label>
      <label class="field">Message<textarea name="message" rows="3" required maxlength="2000"></textarea></label>
      <button class="btn solid block" type="submit" id="enqGo" data-track="enquiry-submit">Send enquiry</button>
      <p class="note" id="enqNote" role="status"></p>
    </form>
  </div>
  <div class="done" id="enqDone" hidden><p class="eyebrow">Sent</p><h3 class="display">Thank you.</h3><p class="muted">We'll reach out shortly. For anything urgent, call <a data-tel class="enqPh"></a>.</p></div>
</dialog>
<dialog class="sheet" id="whs" aria-labelledby="whsH">
  <button class="x" type="button" data-close aria-label="Close">✕</button>
  <div id="whsForm">
    <p class="eyebrow">Wholesale</p>
    <h3 id="whsH" class="display">Buying for <em>your shop?</em></h3>
    <p class="lede">Tell us what you stock and roughly how much. We'll send current designs and rates on WhatsApp.</p>
    <form class="form" id="whsF" novalidate>
      <div class="two"><label class="field">Your name<input name="name" autocomplete="name" required maxlength="120" /></label>
      <label class="field">Phone (WhatsApp)<input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="40" pattern="${PHONE_PATTERN}" title="${PHONE_TITLE}" required /></label></div>
      <div class="two"><label class="field">Shop / business<input name="business" autocomplete="organization" maxlength="120" /></label>
      <label class="field">City<input name="city" autocomplete="address-level2" maxlength="80" /></label></div>
      <label class="field">What and how much? <small>(e.g. AD sets, 50 a month)</small><input name="volume" maxlength="160" /></label>
      <label class="field">GSTIN <small>(optional, for a GST bill)</small><input name="gst" maxlength="20" autocapitalize="characters" /></label>
      <label class="field">Anything else <small>(optional)</small><textarea name="message" rows="2" maxlength="2000"></textarea></label>
      <button class="btn solid block" type="submit" id="whsGo" data-track="wholesale-submit">Send to our wholesale desk</button>
      <p class="note" id="whsNote" role="status"></p>
    </form>
  </div>
  <div class="done" id="whsDone" hidden><p class="eyebrow">Sent</p><h3 class="display">Thank you.</h3><p class="muted">Our wholesale desk will message you on WhatsApp. Reference <b id="whsRef"></b>.</p></div>
</dialog>`;

let askPiece = null;
// opts: { interest, message, piece: { ref } }
function enquire(opts = {}) {
  const sel = $('#enqInt');
  const list = [...new Set([opts.interest, ...interests].filter(Boolean))];
  sel.innerHTML = list.map(i => `<option>${esc(i)}</option>`).join('');
  sel.value = opts.interest || list[0];
  $('#enqF').message.value = opts.message || '';
  askPiece = opts.piece || null;
  $('#enqForm').hidden = false; $('#enqDone').hidden = true; $('#enqGo').disabled = false; $('#enqNote').textContent = '';
  document.body.classList.remove('menu-open');
  openDlg($('#enq'));
}
function wholesale() {
  $('#whsForm').hidden = false; $('#whsDone').hidden = true; $('#whsGo').disabled = false; $('#whsNote').textContent = '';
  document.body.classList.remove('menu-open');
  openDlg($('#whs'));
}
function wireSheets() {
  ['enq', 'whs'].forEach(id => wireDialog($('#' + id)));
  $('#enqF').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, note = $('#enqNote'), btn = $('#enqGo');
    const p = { name: f.name.value.trim(), phone: f.phone.value.trim(), interest: f.interest.value, message: f.message.value.trim() };
    if (askPiece && askPiece.ref && p.message.includes(askPiece.ref) && /^KJ-[0-9A-F]{6}$/.test(askPiece.ref)) { p.piece = { ref: askPiece.ref }; p.kind = 'piece'; }
    if (!p.name || !p.phone || !p.message) { note.textContent = 'Please add your name, phone and a message.'; return; }
    if (!f.phone.checkValidity()) { note.textContent = PHONE_TITLE; return; }
    btn.disabled = true; note.textContent = 'Sending…';
    try { await post(p); $('#enqForm').hidden = true; $('#enqDone').hidden = false; }
    catch (err) { console.warn(err); note.textContent = 'Could not send right now. Please call ' + (C.contact.phone1 || 'us') + '.'; btn.disabled = false; }
  });
  $('#whsF').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, note = $('#whsNote'), btn = $('#whsGo');
    const name = f.name.value.trim(), phone = f.phone.value.trim();
    if (!name || !phone) { note.textContent = 'Please add your name and phone number.'; return; }
    if (!f.phone.checkValidity()) { note.textContent = PHONE_TITLE; return; }
    btn.disabled = true; note.textContent = 'Sending…';
    try {
      const business = { name: f.business.value.trim(), city: f.city.value.trim(), gst: f.gst.value.trim(), volume: f.volume.value.trim() };
      const said = f.message.value.trim();
      const summary = ['Wholesale enquiry', business.name && 'Business: ' + business.name, business.city && 'City: ' + business.city,
        business.gst && 'GSTIN: ' + business.gst, business.volume && 'Quantity: ' + business.volume, said && 'Message: ' + said].filter(Boolean).join('\n');
      const r = await post({ kind: 'wholesale', name, phone, note: said, message: summary, interest: 'Wholesale' + (business.name ? ' · ' + business.name : ''), business });
      $('#whsRef').textContent = r.ref || ''; $('#whsForm').hidden = true; $('#whsDone').hidden = false;
    } catch (err) { console.warn(err); note.textContent = 'Could not send right now. Please message us on WhatsApp.'; btn.disabled = false; }
  });
}

/* ---------- boot: call once per page with the loaded content ---------- */
function init(content, opts = {}) {
  C = content || FALLBACK;
  ITEMS = items(C); byId = new Map(ITEMS.map(p => [p.id, p]));
  if (opts.interests) interests = ['General enquiry', ...opts.interests, 'Custom / bespoke piece'];
  document.body.insertAdjacentHTML('beforeend', DRAWER + SHEETS);
  wireDialog($('#bagDlg')); wireSheets(); wireContact(); fillFooter();
  $$('.enqPh').forEach(a => { a.textContent = C.contact.phone1 || ''; });
  bag.onChange(() => { paintCount(); if ($('#bagDlg').open && step !== 'done') renderBag(); });
  paintCount();
  if (!shopOpen()) $$('[data-bag]').forEach(b => { b.hidden = true; });
  previewFlag();
  if (window.KJFX) window.KJFX.setLevel(C.motion);
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-track]'); if (t && window.kjTrack) window.kjTrack('tap', t.dataset.track);
  }, true);
  document.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) { e.preventDefault(); addToBag(add.dataset.add, Number(add.dataset.qty) || 1, add); return; }
    const line = e.target.closest('[data-line]');
    if (line) {
      const id = line.dataset.line;
      if (e.target.closest('[data-rm]')) { bag.remove(id); return; }
      const q = e.target.closest('[data-q]');
      if (q) { const l = bag.get().find(x => x.id === id), p = byId.get(id); if (l && p) bag.qty(id, Math.max(1, Math.min(p.stock, l.qty + Number(q.dataset.q)))); return; }
    }
    if (e.target.closest('[data-bag]')) { e.preventDefault(); openBag(); return; }
    if (e.target.closest('[data-enq]')) { e.preventDefault(); enquire(); return; }
    if (e.target.closest('[data-wholesale]')) { e.preventDefault(); wholesale(); }
  });
  // Menu (all pages share the header)
  const burger = $('#burger');
  if (burger) {
    const set = o => {
      // The announcement bar can sit above the header, so open the menu under wherever the header really ends.
      if (o) { const nav = $('.nav'); if (nav) document.documentElement.style.setProperty('--menu-top', Math.max(0, nav.getBoundingClientRect().bottom) + 'px'); }
      document.body.classList.toggle('menu-open', o); burger.setAttribute('aria-expanded', String(o));
    };
    burger.addEventListener('click', () => set(!document.body.classList.contains('menu-open')));
    $$('#menu a').forEach(a => a.addEventListener('click', () => set(false)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  }
  if (location.hash === '#bag') openBag();
  wireBoards();
}

window.KJ = { $, $$, esc, API, digits, abs, imgUrl, norm, inr, sleep, merge, load, items, card, priceHtml, badges, productHref,
  waHref, telHref, mapHref, wireContact, context, post, openDlg, closeDlg, wireDialog, toast, bag, addToBag, openBag,
  enquire, wholesale, init, ICON, FALLBACK, PHONE_PATTERN, PHONE_TITLE, get C() { return C; }, get ITEMS() { return ITEMS; },
  launch, launchAt, shopOpen, isLive, board, wireBoards, coverPage, ribbons, shareUrl };
})();
