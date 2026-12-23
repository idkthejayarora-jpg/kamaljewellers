/* Retail or wholesale (window.KJTone). Asked once in a small window, remembered on this phone, changed any time with
   the switch in the header. The page is one page either way: html[data-for] picks the colours (tone.css) and
   [data-only] the sections.

   A link can choose too: kamaljewellers.shop/?for=wholesale (or /trade, /wholesale) opens the brown side without
   asking. Each page sets data-for in its <head>, before the first paint, so nothing flashes. */
(function () {
'use strict';
const H = document.documentElement, $ = s => document.querySelector(s), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const tidy = v => (v === 'wholesale' || v === 'retail' ? v : ''), GROUND = { retail: '#FFFCF7', wholesale: '#2A180C' };
const inUrl = tidy((location.search.match(/[?&]for=(\w+)/) || [])[1]), read = () => { try { return tidy(localStorage.getItem('kj_for')); } catch (e) { return ''; } };
const now = () => (H.dataset.for === 'wholesale' ? 'wholesale' : 'retail'), hear = [];
const keep = v => { try { localStorage.setItem('kj_for', v); } catch (e) {} };
if (inUrl) keep(inUrl);

function paint(v) {
  H.dataset.for = v; const m = $('meta[name=theme-color]'); if (m) m.content = GROUND[v];
  document.querySelectorAll('.side button').forEach(b => b.setAttribute('aria-pressed', b.dataset.to === v));
}
function turn(v) { const was = now(); paint(v); if (was !== v) hear.forEach(f => f(v)); }
let busy = false;
async function choose(v, from, how) {      // from: where they tapped
  if (busy) return; keep(v); if (inUrl) { const u = new URL(location.href); u.searchParams.delete('for'); history.replaceState(history.state, '', u); } if (window.kjTrack) window.kjTrack('tap', `for:${v}`); const ask = $('#ask'), same = v === now();
  if (still || !H.animate || (same && !(ask && ask.open))) { if (ask && ask.open) ask.close(); turn(v); return; }
  busy = true; const w = document.createElement('div'), r = from && from.getBoundingClientRect(); w.className = 'wash'; w.setAttribute('aria-hidden', 'true'); w.style.setProperty('--to', GROUND[v]);
  w.innerHTML = '<i></i><img src="' + ask.dataset[v] + '" alt="" />'; const [dot, logo] = w.children; dot.style.left = (r ? r.left + r.width / 2 : innerWidth / 2) + 'px'; dot.style.top = (r ? r.top + r.height / 2 : innerHeight / 2) + 'px';
  document.body.append(w); if (w.showPopover) { w.popover = 'manual'; w.showPopover(); } else if (ask.open) ask.close();      // above the question too
  const done = a => a.finished.catch(() => {});
  try {
    logo.animate([{ opacity: 0, transform: 'scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 230, easing: 'ease-out', fill: 'forwards' });
    await done(dot.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 680, easing: 'cubic-bezier(.55,.05,.3,1)', fill: 'forwards' }));
    if (ask.open) ask.close(); turn(v); await new Promise(f => setTimeout(f, 260));
    await done(w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 620, easing: 'ease-in-out', fill: 'forwards' }));
  } finally { w.remove(); busy = false; if (how !== 'switch') { const h = [...document.querySelectorAll('h1')].find(x => x.offsetHeight); if (h) { h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); } } }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-to]'); if (!b) return; e.preventDefault();
  choose(b.dataset.to, b, b.closest('.side') ? 'switch' : '');
});
const ask = $('#ask');
if (ask) {
  ask.addEventListener('cancel', () => keep('retail'));      // Escape means "just looking"
  ask.addEventListener('click', e => { if (e.target === ask) { ask.close(); keep('retail'); } });
}
paint(now());
window.KJTone = {
  now, turn, onChange: f => hear.push(f),
  // ask only somebody who hasn't said yet; wait until the first screen has been seen
  askOnce(ms = 900) { if (read() || inUrl || !ask || !ask.showModal) return; setTimeout(() => { if (!read() && !document.querySelector('dialog[open]')) ask.showModal(); }, ms); },
};
})();
