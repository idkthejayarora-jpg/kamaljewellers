/* Kamal Jewellers: what counts as one variety of jewellery. Shared by the catalogue and Studio (window.KJTypes).

   Varieties come from three places, joined when their names mean the same ("Bridal Collection" and "Bridal"):
     Studio → Catalogue (content.linkTree.links)   a name, photos, and optionally a page elsewhere
     Studio → Collections (content.collections)    a name and photos
     Karamkaro (/api/feed)                         the newest designs, each with its reference
   Each can have its own Instagram page: content.linkTree.insta, keyed by the plain name. */
(function () {
'use strict';
const web = u => (/^https?:\/\//i.test(u || '') ? u : /^[\w-]+(\.[\w-]+)+/.test(u || '') ? 'https://' + u : ''), pic = x => { const u = x && (typeof x === 'string' ? x : x.url); return !u ? '' : /^(https?:|\/)/.test(u) ? u : '/' + u; };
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

const place = u => (/wa\.me|whatsapp\.com/i.test(u) ? 'WhatsApp' : /instagram\.com|instagr\.am/i.test(u) ? 'Instagram' : /linktr\.ee/i.test(u) ? 'Linktree' : /drive\.google|photos\.(app|google)/i.test(u) ? 'Google Photos' : /youtu/i.test(u) ? 'YouTube' : /kamaljewellers\.shop|^\//i.test(u) ? '' : 'another page');
const general = l => /\b(website|whats ?app|visit|contact|instagram|location|directions|maps?|call us)\b|^(the |our )(shop|store)$|^(explore |see |view |open )?(all|full|the full)\b|^catalogue$/i.test(l.label || '') || /google\.[a-z.]+\/maps|goo\.gl\/maps|maps\.app/i.test(l.url || '');
// "@kamal.bridal", "kamal.bridal", "instagram.com/kamal.bridal" or the whole address: all the same page
function insta(v) { const s = String(v || '').trim(); if (!s) return ''; if (/instagram\.com|instagr\.am/i.test(s)) return web(s.replace(/^\/+/, '')); const h = s.replace(/^@/, ''); return /^[\w.]{1,30}$/.test(h) ? 'https://www.instagram.com/' + h : web(s); }
const handle = u => { const m = /instagram\.com\/([\w.]+)\/?(?:[?#].*)?$/i.exec(u || ''); return m && !/^(stories|reel|reels|p|explore)$/i.test(m[1]) ? '@' + m[1] : ''; };
const TAKEN = ['tell', 'done'];      // addresses the catalogue uses itself
function join(C, F) {
  C = C || {}; const all = [], by = new Map(), extra = [], L = C.linkTree || {}, pages = L.insta || {};
  const get = name => { const k = plain(name) || String(name).toLowerCase(); if (!by.has(k)) { const t = { key: k, name: String(name).trim(), id: slug(name).slice(0, 32), pieces: [], seen: new Set(), url: '', text: '' }; while (TAKEN.includes(t.id) || all.some(o => o.id === t.id)) t.id += '-2'; by.set(k, t); all.push(t); } return by.get(k); };
  const add = (t, p, front) => { if (!p.photo || t.seen.has(p.photo)) return; t.seen.add(p.photo); p.id = p.ref || mark(p.photo); t.pieces[front ? 'unshift' : 'push'](p); };
  (L.links || []).forEach(l => {
    if (!l || !(l.label || '').trim()) return; const photos = (l.images && l.images.length ? l.images : l.image ? [l.image] : []).map(pic).filter(Boolean), url = web(l.url);
    if (general(l) && photos.length < 3) { if (url) extra.push([l.label.trim(), url]); return; }
    const t = get(l.label); if (!t.url && url && !/^https?:\/\/(www\.)?kamaljewellers\.shop\/?$/i.test(url)) t.url = url; photos.forEach(photo => add(t, { photo }));
  });
  (C.collections || []).forEach(c => { if (!c || !(c.name || '').trim()) return; const t = get(c.name); (c.images || []).forEach(x => add(t, { photo: pic(x), title: ((x && x.title) || '').trim() })); });
  if (F && F.enabled) {
    (F.sections || []).forEach(s => { if (!s || !(s.title || '').trim()) return; const t = get(s.title); (s.items || []).slice().reverse().forEach(i => add(t, { photo: pic(i.photo), ref: /^[\w-]{3,40}$/.test(i.ref || '') ? i.ref : '', title: (i.title || i.name || '').trim() }, true)); });
    (F.ranges || []).forEach(x => { const t = x && by.get(plain(x.title || '')); if (t && x.text) t.text = x.text; });
  }
  all.forEach(t => { t.insta = insta(pages[t.key]) || (place(t.url) === 'Instagram' ? t.url : ''); t.words = (t.name + ' ' + known(t.name).map(k => k[0] + ' ' + k[2]).join(' ')).toLowerCase(); });
  return { all, extra };
}
window.KJTypes = { join, insta, handle, plain, art, place, web, pic };
})();
