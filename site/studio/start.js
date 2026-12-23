/* Studio. The menu on the left, drawing every section, and starting up. Loads last. */
/* ── Section rail: jump + scroll-spy ────────────────────────── */
const railBtns=[...document.querySelectorAll('.rail [data-jump]')];
railBtns.forEach(b=>{
  if(b.id) return;   // the four with their own ids already have a jump handler
  b.addEventListener('click',()=>document.getElementById(b.dataset.jump).scrollIntoView({behavior:'smooth',block:'start'}));
});
document.getElementById('jumpLinksBtn').closest('.rail').addEventListener('click',e=>{   // keep the active chip in view on phones
  const b=e.target.closest('button'); if(b) b.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});
});
let spyRaf=0, spyCur=null;
function railSpy(){
  spyRaf=0;
  let cur=null;
  for(const b of railBtns){ const t=document.getElementById(b.dataset.jump); if(t && t.getBoundingClientRect().top<=innerHeight*.35) cur=b; }
  if(cur===spyCur) return;
  spyCur=cur; railBtns.forEach(b=>b.classList.toggle('on',b===cur));
}
addEventListener('scroll',()=>{ if(!spyRaf) spyRaf=requestAnimationFrame(railSpy); },{passive:true});

/* ── Boot ───────────────────────────────────────────────────── */
function renderAll(){ renderHomeEditor(); renderChrome(); renderGrid(); renderReviews(); renderSale(); renderVideoEditor(); renderCatBoxEditor(); renderLinkTree(); renderStore(); renderMotionEditor(); applyTileStyle(C); }
function tokenExpired(token){
  try{
    const p=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    return p.exp < Math.floor(Date.now()/1000);
  }catch{ return true; }
}
async function checkSession(){
  if(!TOKEN) return;
  if(tokenExpired(TOKEN)){ TOKEN=null; sessionStorage.removeItem('kj_token'); return; }
  try{ await api('/content'); enterStudio(); }
  catch(e){ if(/401|unauthorized/i.test(e.message)){ TOKEN=null; sessionStorage.removeItem('kj_token'); } }
}
/* Nobody logs in to half a Studio: if a file didn't arrive, say so instead of opening without that section.
   The login button starts switched off in the page and is switched on here. */
const PARTS=[()=>renderHomeEditor,()=>renderChrome,()=>renderGrid,()=>renderReviews,()=>renderSale,()=>renderVideoEditor,()=>renderLinkTree,()=>renderStore,()=>renderMotionEditor,()=>renderStats,()=>renderTaste,()=>renderDrawer,()=>renderLeads,()=>pickPhoto,()=>KJTypes.join,()=>KJMotion.parseHours,()=>DEFAULTS.brand.open];
if(PARTS.every(f=>{ try{ return !!f(); }catch{ return false; } })){ $('#loginBtn').disabled=false; $('#loginMsg').textContent=PREVIEW?'This is a preview. Type anything to look around. Nothing you change here is saved.':''; checkSession(); }
else $('#loginMsg').textContent='The Studio didn’t load completely. Check your connection and reload the page.';
