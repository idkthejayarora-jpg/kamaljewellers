/* ============================================================
   KAMAL JEWELLERS — homepage
   Reads the same Studio content as always (/api/content) and the Karamkaro
   feed (/api/feed). Sections with no content hide themselves.
   Shared shop code (bag, sheets, cards, contact links) is in store.js.
   ============================================================ */
(function () {
'use strict';
const { $, $$, esc, API, sleep, norm, abs, imgUrl, ICON } = window.KJ;

/* Latest designs, ranges and videos from Karamkaro (worker.js /api/feed). Null when the app has it
   switched off or cannot be reached; those sections then stay hidden. Started at once so it loads
   alongside the Studio content. */
const feedP = Promise.race([
  fetch(API + '/feed').then(r => (r.ok ? r.json() : null)).catch(() => null),
  sleep(4000).then(() => null),
]).then(f => (f && f.enabled ? f : null));

let C, F = null, links = [];
const show = sel => $$(sel).forEach(a => { a.hidden = false; });
function ytId(u) { const m = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/); return m ? m[1] : null; }
function shopStatus() {
  if (C.motion && C.motion.openNow === false) return null;
  const K = window.KJMotion; if (!K || !K.parseHours || !K.statusAt) return null;
  const h = K.parseHours(C.contact.hours); if (!h) return null;
  const n = K.shopNow(); return K.statusAt(h, n.day, n.mins);
}
const addressLine = () => String(C.contact.addressHtml || '').split(/<br\s*\/?>/i)[0].replace(/<[^>]+>/g, '').replace(/,\s*$/, '').trim();

/* ---------- hero, SEO, trust strip, footer ---------- */
function renderBasics() {
  const h = { eyebrow: 'Sadar Bazar · Delhi', title: 'Jewellery for', titleEm: 'every occasion.',
              sub: 'Handcrafted artificial jewellery for celebrations and everyday wear — for you, and for your shop.' };
  const c = C.contact, seo = C.seo || {};
  if (seo.title) { document.title = seo.title; $('#ogTitle').content = seo.title; }
  if (seo.description) { $('#metaDesc').content = seo.description; $('#ogDesc').content = seo.description; }
  const ld = { '@context': 'https://schema.org', '@type': 'JewelryStore', name: 'Kamal Jewellers', description: seo.description || '',
    image: 'https://kamaljewellers.shop/site/images/storefront.jpg', logo: 'https://kamaljewellers.shop/site/images/logo.png', url: 'https://kamaljewellers.shop', telephone: c.phone1 || '',
    address: { '@type': 'PostalAddress', streetAddress: (c.addressHtml || '').replace(/<br\s*\/?>/gi, ', '), addressLocality: 'Delhi', postalCode: '110006', addressCountry: 'IN' },
    sameAs: [norm(C.instagram)].filter(u => u && u !== '#') };
  if ((c.hours || '').trim()) ld.openingHours = c.hours.trim();
  $('#ldJson').textContent = JSON.stringify(ld);

  const active = typeof nextFestival === 'function' ? nextFestival() : null;
  if (active) {
    const [date, name, theme, picks] = active;
    $('#top').dataset.festival = theme;
    const label = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(date));
    Object.assign(h, { eyebrow: 'Festive collection · ' + label, title: 'Jewellery for', titleEm: name + '.', sub: 'Discover ' + picks.toLowerCase() + ' for the celebration.' });
  }
  $('#hT1').textContent = h.title; $('#hT2').textContent = h.titleEm; $('#hSub').textContent = h.sub;
  $('#hKick').textContent = h.eyebrow;
  // the pill above it carries Studio's announcement, when there is one
  const a = C.announcement || {}, pill = $('#hPill');
  pill.hidden = !(a.enabled && a.text);
  if (!pill.hidden) pill.innerHTML = a.link ? `<a href="${esc(a.link)}">${esc(a.text)}</a>` : esc(a.text);
  fitTitle();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitle);
  let fr = 0; addEventListener('resize', () => { cancelAnimationFrame(fr); fr = requestAnimationFrame(fitTitle); });
  // the real photo of the shop sits with the address; the hero shows the model of it
  const store = (C.storeImages || []).map(imgUrl).filter(Boolean);
  if (store[0]) $('#visitImg').src = abs(store[0]);

  paintLive(); setInterval(paintLive, 60000);
}
// The occasion is set large in script. A long one (Guru Nanak Jayanti, every occasion) shrinks to its
// column rather than wrapping into two giant lines; past 55% it is allowed to wrap instead.
function fitTitle() {
  const em = $('#hT2'); if (!em) return;
  em.style.setProperty('--fit', '1'); em.style.whiteSpace = 'nowrap';
  const avail = em.parentElement.clientWidth, need = em.scrollWidth;
  const k = need > avail + 1 ? Math.max(.55, avail / need) : 1;
  em.style.setProperty('--fit', k.toFixed(3));
  if (k === .55) em.style.whiteSpace = '';
}
function paintLive() {
  const s = shopStatus(), hours = (C.contact.hours || '').trim();
  const el = $('#sLive'); el.hidden = !s;
  if (s) { el.classList.toggle('closed', !s.open); el.lastElementChild.textContent = s.label; }
  // the caption under the emblem says whether the shop is open right now
  const cap = $('#heroCap');
  cap.classList.toggle('closed', !!s && !s.open);
  cap.children[1].textContent = s ? s.label : 'Main Road, Sadar Bazar';
  const when = s ? `<span class="${s.open ? '' : 'closed'}" style="display:flex;align-items:center"><i class="live-dot"></i>${esc(s.label)}</span>` : esc(hours ? 'Open ' + hours : 'Open daily');
  const at = KJ.launchAt(), online = KJ.shopOpen() ? 'Reserve online, nothing charged'
    : at && at > Date.now() ? 'Boutique opens ' + new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(at)
    : 'Boutique launching soon';
  $('#trust').innerHTML = [
    [ICON.store, 'The shop', 'Retail &amp; wholesale'],
    [ICON.bag, 'Online', online],
    [ICON.clock, 'Today', when],
    [ICON.pin, 'Find us', esc(addressLine() || 'Sadar Bazar, Delhi')],
  ].map(([i, k, t]) => `<li>${i}<span><small>${k}</small>${t}</span></li>`).join('');
}

/* ---------- launch: the board over a glimpse of what's coming (until Studio opens the shop) ---------- */
function glimpse() {
  // real pieces if there are any: sale photos first, then the newest photographed designs, then the collections
  const fromSale = KJ.ITEMS.map(p => p.images[0]);
  const fromFeed = ((F && F.sections) || []).flatMap(s => (s.items || []).map(i => i.photo));
  const fromLinks = links.flatMap(l => l.images);
  return [...new Set([...fromSale, ...fromFeed, ...fromLinks].filter(Boolean))].slice(0, 8);
}
function renderLaunch() {
  if (KJ.shopOpen()) { $('#launch').hidden = true; return; }
  const pics = glimpse(), tiles = pics.length ? Array.from({ length: 8 }, (_, i) => pics[i % pics.length]) : Array(8).fill('');
  $('#launchStage').innerHTML = `<div class="launch-window" aria-hidden="true" inert>${tiles.map(u => u ? `<img src="${esc(u)}" alt="" loading="lazy" decoding="async" />` : '<i></i>').join('')}</div>
    ${KJ.ribbons()}${KJ.board()}`;
  KJ.wireBoards($('#launch'));
}
function renderPublicity() {
  // the marquee: the collection names, or the ranges we are known for
  const words = links.map(l => l.label).filter(Boolean);
  const list = (words.length >= 3 ? words : ['American Diamond', '1g Gold', 'Moissanite', 'Jadau', 'Antique Gold', 'Kundan', 'Bridal']).slice(0, 10);
  const one = `<span>${list.map(w => `<b>${esc(w)}</b><i>✦</i>`).join('')}</span>`;
  $('#mqTrack').innerHTML = one + one;
  // follow the reveal
  const ig = norm(C.instagram);
  const igOk = ig && ig !== '#';
  if (igOk) $('#followIg').href = ig; else $('#followIg').remove();
  const pitch = KJ.shopOpen() ? 'Kamal Jewellers from Sadar Bazar now has an online boutique: ' : 'Kamal Jewellers from Sadar Bazar is opening an online boutique. Join the launch list: ';
  $('#followShare').href = 'https://wa.me/?text=' + encodeURIComponent(pitch + KJ.shareUrl('share'));
  // the hero and the closing call to action follow the launch state
  const opens = KJ.launchAt() && KJ.launchAt() > Date.now()
    ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(KJ.launchAt()) : '';
  if (KJ.shopOpen()) {
    $('#closeH').innerHTML = 'The boutique is <em class="shine">open.</em>';
    $('#closeText').textContent = 'Browse, reserve from your phone and confirm on WhatsApp. Nothing is charged online.';
    Object.assign($('#closeMain'), { href: 'shop.html', textContent: 'Shop the boutique' });
  } else if (opens) {
    $('#closeEy').textContent = 'Opening ' + opens;
  }
}

/* ---------- sale ---------- */
function renderSale() {
  if (!KJ.shopOpen()) return;
  const items = KJ.ITEMS.filter(p => p.stock > 0);
  if (!items.length) return;
  const hd = C.saleHead || {};
  if (hd.title) $('#saleH').textContent = hd.title;
  $('#saleRow').innerHTML = items.slice(0, 8).map(p => KJ.card(p)).join('');
  $('#saleAll').textContent = `Shop all ${KJ.ITEMS.length} sale piece${KJ.ITEMS.length === 1 ? '' : 's'} →`;
  $('#sale').hidden = false;
  show('[data-sale-link]');
  Object.assign($('#heroMain'), { href: 'shop.html', textContent: 'Shop the sale' });
}

/* ---------- collections (Studio → link tree) ---------- */
function renderCatalogue() {
  const eb = C.catalogueBox || {};
  if (eb.cta) $('#catAll').textContent = eb.cta + ' →';
  if (eb.url) $('#catAll').href = eb.url;
  $('#catGrid').innerHTML = links.map((l, i) => {
    const [a, b] = l.images;
    return `<a class="cc" data-r="${i % 4}" href="${esc(norm(l.url))}" target="_blank" rel="noopener" data-track="catalogue:${esc(l.label)}">
      <div class="cc-in">${a ? `<img src="${esc(a)}" alt="" loading="lazy" decoding="async" />` : ''}${b ? `<img src="${esc(b)}" alt="" loading="lazy" decoding="async" />` : ''}</div>
      <div class="cc-lab"><small>${String(i + 1).padStart(2, '0')}</small><span>${esc(l.label)}</span><b aria-hidden="true">↗</b></div></a>`;
  }).join('');
  if (!links.length) $('#catalogue').hidden = true;
}

/* ---------- latest designs: the newest photographed pieces of each chosen variety. No prices. ---------- */
let askPiece = null;
function renderLatest() {
  const sections = ((F && F.sections) || []).filter(s => s && s.items && s.items.some(i => i.photo));
  if (!sections.length) return;
  const sec = $('#latest');
  const reel = s => s.post && /^https:\/\//.test(s.post.url)
    ? `<a class="video-link" href="${esc(s.post.url)}" target="_blank" rel="noopener" data-track="latest-reel:${esc(s.title)}">${s.post.kind === 'youtube' ? 'Watch the latest video' : 'Watch the latest reel'} ↗</a>` : '';
  sec.innerHTML = `<div class="wrap">
    <div class="sec-head" data-r><div><h2 class="display" id="latestH">Latest <em>designs</em></h2></div>
      <p class="muted" style="max-width:36ch">Tap a design to ask about colours, sets and availability.</p></div>
    ${sections.map((s, si) => `<div class="lt-block" data-r>
      <div class="lt-head"><h3>${esc(s.title)}</h3>${reel(s)}</div>
      <div class="lt-row">${s.items.filter(i => i.photo).map((it, ii) => `<button class="lt" type="button" data-piece="${si}:${ii}" data-track="latest:${esc(s.title)}" aria-label="${esc(s.title)} design ${esc(it.ref)}: ask about it">
        <img src="${esc(it.photo)}" alt="${esc(s.title)} design ${esc(it.ref)}" loading="lazy" decoding="async" /><span class="ask" aria-hidden="true">Ask</span></button>`).join('')}</div>
    </div>`).join('')}</div>`;
  sec.hidden = false;
  show('a[href="#latest"]');
  sec.addEventListener('click', e => {
    const b = e.target.closest('[data-piece]'); if (!b) return;
    const [si, ii] = b.dataset.piece.split(':').map(Number);
    openPiece(sections[si], sections[si].items.filter(i => i.photo)[ii]);
  });
}
function openPiece(section, item) {
  if (!section || !item) return;
  askPiece = { ref: item.ref, variety: section.title };
  $('#pieceEy').textContent = 'New in · ' + section.title;
  $('#pieceH').textContent = section.title;
  $('#pieceImg').src = item.photo; $('#pieceImg').alt = section.title + ' design ' + item.ref;
  $('#pieceRef').textContent = item.ref;
  $('#pieceWa').href = KJ.waHref(`Hi Kamal Jewellers, I'd like to know about design ${item.ref} (${section.title}) from your website.`);
  KJ.openDlg($('#piece'));
}

/* ---------- our ranges: typed in Karamkaro ---------- */
function renderRanges() {
  const list = ((F && F.ranges) || []).filter(r => r && (r.title || r.text));
  if (!list.length) return;
  const sec = $('#ranges');
  sec.innerHTML = `<div class="wrap"><div class="sec-head" data-r><div><h2 class="display" id="rangesH">Our <em>ranges</em></h2></div></div>
    <div class="rg-grid">${list.map((r, i) => `<article class="rg" data-r="${i % 4}">${r.title ? `<h3>${esc(r.title)}</h3>` : ''}${r.text ? `<p>${esc(r.text)}</p>` : ''}</article>`).join('')}</div></div>`;
  sec.hidden = false;
}

/* ---------- videos: the content calendar's newest posts take the place of Studio's links ---------- */
function videosFromFeed() {
  const fv = F && F.videos;
  if (!fv || (!fv.youtube && !fv.instagram)) return;
  const v = Object.assign({}, C.videoSection || {}, { enabled: true });
  if (fv.youtube && ytId(fv.youtube.url)) Object.assign(v, { youtubeUrl: fv.youtube.url, youtubeClip: '', youtubeCaption: fv.youtube.caption || v.youtubeCaption });
  if (fv.instagram && /^https:\/\//.test(fv.instagram.url)) {
    // An Instagram reel has no public thumbnail, so it shows the newest piece of its own variety.
    const own = (F.sections || []).find(s => s.post && s.post.url === fv.instagram.url) || (F.sections || [])[0];
    const thumb = own && (own.items || []).map(i => i.photo).find(Boolean);
    Object.assign(v, { reelUrl: fv.instagram.url, reelClip: '', reelCaption: fv.instagram.caption || v.reelCaption, ...(thumb ? { reelThumb: thumb } : {}) });
  }
  C.videoSection = v;
}
function renderReel() {
  const v = C.videoSection || {}, yid = ytId(v.youtubeUrl);
  const reelUrl = /^https?:\/\//i.test(v.reelUrl || '') ? v.reelUrl : '';
  const hasFilm = !!(yid || v.youtubeClip), hasReel = !!(v.reelClip || reelUrl);
  if (v.enabled === false || (!hasFilm && !hasReel)) return;
  const sec = $('#reel');
  const youtube = yid ? 'https://www.youtube.com/watch?v=' + yid : '';
  const thumbnail = yid ? 'https://i.ytimg.com/vi/' + yid + '/hqdefault.jpg' : '';
  const link = (url, label, channel) => url ? `<a class="video-link" href="${esc(url)}" target="_blank" rel="noopener" data-track="video:${channel}">${label} ↗</a>` : '';
  const player = (src, poster, title) => `<video src="${esc(src)}" ${poster ? `poster="${esc(poster)}"` : ''} aria-label="${esc(title)}" controls playsinline preload="metadata"></video>`;
  const filmTitle = v.youtubeCaption || 'Collection video', reelTitle = v.reelCaption || 'Instagram reel';
  const film = hasFilm ? `<figure class="video-card">
    ${v.youtubeClip ? player(v.youtubeClip, thumbnail, filmTitle) :
      `<a class="yt" href="${youtube}" target="_blank" rel="noopener" data-track="video:youtube" aria-label="Watch the collection video on YouTube"><img src="${thumbnail}" alt="" loading="lazy" /><span class="pl" aria-hidden="true">▶</span></a>`}
    <figcaption><span>${esc(filmTitle)}</span>${link(youtube, 'YouTube', 'youtube')}</figcaption></figure>` : '';
  const reel = hasReel ? `<figure class="video-card video-portrait">
    ${v.reelClip ? player(v.reelClip, v.reelThumb, reelTitle) :
      v.reelThumb ? `<a class="reel-thumb" href="${esc(reelUrl)}" target="_blank" rel="noopener" data-track="video:reel"><img src="${esc(v.reelThumb)}" alt="Watch the reel on Instagram" loading="lazy" /><span class="pl" aria-hidden="true">▶</span></a>` : ''}
    <figcaption><span>${esc(reelTitle)}</span>${link(reelUrl, 'Instagram', 'reel')}</figcaption></figure>` : '';
  sec.innerHTML = `<div class="wrap"><div class="sec-head" data-r><div><h2 class="display" id="reelH">Watch the <em>pieces move</em></h2></div></div>
    <div class="video-grid${hasFilm && hasReel ? ' pair' : ''}" data-r="1">${film}${reel}</div></div>`;
  sec.hidden = false;
  $$('video', sec).forEach(video => video.addEventListener('play', () => window.kjTrack?.('tap', 'video:play')));
}

/* ---------- visit + reviews ---------- */
function renderVisit() {
  const c = C.contact, rows = [];
  const tel = p => `<a href="tel:${esc(p.replace(/[^0-9+]/g, ''))}">${esc(p)}</a>`;
  rows.push(['Address', c.addressHtml || '']);
  if ((c.hours || '').trim()) rows.push(['Hours', esc(c.hours.trim())]);
  rows.push(['Call', [c.phone1, c.phone2].filter(Boolean).map(tel).join('<br>')]);
  if (c.whatsapp) rows.push(['WhatsApp', `<a href="${esc(KJ.waHref())}" target="_blank" rel="noopener" data-track="whatsapp">${esc(c.whatsapp)}</a>`]);
  if (c.instaLabel) rows.push(['Instagram', `<a href="${esc(norm(C.instagram) === '#' ? KJ.mapHref() : norm(C.instagram))}" target="_blank" rel="noopener">${esc(c.instaLabel)}</a>`]);
  $('#rows').innerHTML = rows.map(([k, v]) => `<div class="row"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');
}
function renderReviews() {
  const list = (C.reviews || []).filter(r => r && r.t);
  if (!list.length) return;
  $('#reviews').hidden = false;
  let index = 0;
  const showR = step => {
    index = (index + step + list.length) % list.length;
    $('#quotes blockquote').textContent = list[index].t;
    $('#quotes figcaption').textContent = list[index].w || '';
  };
  $('.rev-ctl').hidden = list.length < 2;
  $('#rPrev').onclick = () => showR(-1);
  $('#rNext').onclick = () => showR(1);
  showR(0);
}

/* ---------- piece sheet + welcome popup ---------- */
function wireDialogs() {
  const piece = $('#piece'), lead = $('#lead');
  KJ.wireDialog(piece); KJ.wireDialog(lead);
  // "Ask about this design": the enquiry form, already about that piece; the app shows which one.
  $('#pieceAsk').addEventListener('click', () => {
    if (!askPiece) return;
    KJ.closeDlg(piece);
    KJ.enquire({ interest: 'Latest designs · ' + askPiece.variety, piece: { ref: askPiece.ref },
                 message: `I'd like to know more about design ${askPiece.ref} (${askPiece.variety}).` });
  });
  $('#leadInt').innerHTML = '<option>Just browsing</option>' + links.map(l => `<option>${esc(l.label)}</option>`).join('') + '<option>Wholesale / for my shop</option><option>Custom / bespoke piece</option>';
  $('#leadF').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, note = $('#leadNote'), btn = $('#leadGo');
    const name = f.name.value.trim(), contact = f.contact.value.trim(), interest = f.interest.value;
    if (!name || !contact) { note.textContent = 'Please add your name and a phone number.'; return; }
    if (!f.contact.checkValidity()) { note.textContent = KJ.PHONE_TITLE; return; }
    btn.disabled = true; note.textContent = 'Saving…';
    try {
      await KJ.post({ kind: 'popup', name, phone: contact, interest: 'Welcome popup · ' + interest,
                      message: `New lead from the welcome popup. Looking for: ${interest}. Reach them at: ${contact}.` });
      try { localStorage.setItem('kj_lead_done', '1'); } catch (x) {}
      $('#leadForm').hidden = true; $('#leadDone').hidden = false; setTimeout(() => KJ.closeDlg(lead), 2200);
    } catch (err) { console.warn(err); note.textContent = 'Could not save right now. Please try again.'; btn.disabled = false; }
  });
}
// same frequency rules as before: once | day | week | session | always
function maybeLead() {
  const cfg = C.leadPopup || {}; if (cfg.enabled === false) return;
  if (/^#(wholesale|launch)\b/.test(location.hash)) return;      // they came for something: don't cover it
  const freq = cfg.frequency || 'once';
  try {
    if (localStorage.getItem('kj_lead_done') === '1') return;
    if (freq === 'session' && sessionStorage.getItem('kj_lead_seen') === '1') return;
    if (freq === 'day' || freq === 'week') { const last = +localStorage.getItem('kj_lead_ts') || 0; if (Date.now() - last < (freq === 'week' ? 7 : 1) * 864e5) return; }
  } catch (e) {}
  setTimeout(() => {
    if ($$('dialog[open]').length) return;
    if (cfg.eyebrow) $('#leadEy').textContent = cfg.eyebrow;
    if (cfg.heading) $('#leadH').textContent = cfg.heading;
    if (cfg.intro) $('#leadIntro').textContent = cfg.intro;
    if (cfg.btnLabel) $('#leadGo').textContent = cfg.btnLabel;
    KJ.openDlg($('#lead'));
    try { if (freq === 'session') sessionStorage.setItem('kj_lead_seen', '1'); else if (freq === 'once') localStorage.setItem('kj_lead_done', '1'); else if (freq !== 'always') localStorage.setItem('kj_lead_ts', String(Date.now())); } catch (e) {}
  }, Math.max(0, (cfg.delaySec != null ? cfg.delaySec : 1) * 1000) + 600);
}

/* ---------- boot ---------- */
(async function boot() {
  [C, F] = await Promise.all([KJ.load(), feedP]);
  links = ((C.linkTree && C.linkTree.links) || []).filter(l => l && l.label).map(l => ({ ...l, images: (l.images || []).filter(Boolean) }));
  KJ.init(C, { interests: links.map(l => l.label) });
  const safe = f => { try { f(); } catch (e) { console.warn('section failed', f.name, e); } };
  [renderBasics, renderLaunch, renderSale, renderPublicity, videosFromFeed, renderLatest, renderCatalogue, renderRanges, renderReel, renderVisit, renderReviews, wireDialogs].forEach(safe);
  if (window.KJFX) window.KJFX.decorate(document);
  new IntersectionObserver(([entry]) => { $('#dock').classList.toggle('on', !entry.isIntersecting); }).observe($('#top'));
  maybeLead();
})();
})();
