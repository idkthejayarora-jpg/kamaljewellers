/* Studio. The motion and opening-hours panel. */
/* ── Tile style (live CSS injection — same logic as index.html) ─ */
/* ── Motion panel ───────────────────────────────────────────── */
// C.motion = { level: full|calm|off, ribbon, openNow } — read by the homepage (off), and by site/trade/fx.js.
function moHoursNote(){
  const n=$('#moHours'); if(!n) return;
  const txt=(C.contact&&C.contact.hours||'').trim();
  const h=KJMotion.parseHours(txt);
  const on=$('#moOpen').checked;
  n.classList.toggle('warn',on&&!h);
  n.textContent = !on ? '' : h ? 'Reads your hours as: '+txt+(h.days.length===7?' — every day (write days like Mon – Sat if you close one).':'.')+' The badge shows Open now, or when you next open.'
    : txt ? 'Couldn’t read “'+txt+'” — the badge stays hidden. Write it like: Mon – Sat · 11 AM – 8 PM'
          : 'No hours set (Storefront section above) — the badge stays hidden until there are.';
}
function renderMotionEditor(){
  if(!$('#motionEdit')) return;
  const m = C.motion || (C.motion={level:'full',ribbon:true,openNow:true});
  const demo=$('#moDemo'), h=$('#moDemoH');
  const paint=()=>{
    $('#moLevels').querySelectorAll('[data-level]').forEach(b=>{
      const on=b.dataset.level===m.level; b.classList.toggle('on',on); b.setAttribute('aria-checked',on); });
    demo.classList.toggle('static', m.level==='off');
  };
  $('#moLevels').onclick=e=>{ const b=e.target.closest('[data-level]'); if(!b) return; m.level=b.dataset.level; markDirty(); paint(); replay(); };
  for(const [id,key] of [['moOpen','openNow']]){
    const i=$('#'+id); i.checked=m[key]!==false;
    i.onchange=()=>{ m[key]=i.checked; markDirty(); moHoursNote(); };
  }
  KJMotion.split(h);
  const replay=()=>{ demo.classList.remove('play'); void demo.offsetWidth; demo.classList.add('play'); };
  $('#moReplay').onclick=replay;
  if(!demo.dataset.io){   // first view of the panel plays the demo and re-reads the hours (they may have been edited above)
    demo.dataset.io='1';
    new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ moHoursNote(); replay(); } }),{threshold:.6}).observe(demo);
  }
  moHoursNote(); paint();
}
