/* Studio. What every section uses: logging in, loading, saving, and small helpers. Loads first. */
/* ============================================================
   KAMAL JEWELLERS STUDIO — visual editor
   Same token auth + /api endpoints as admin.html.
   ============================================================ */
const DEFAULTS = window.KAMAL_DEFAULTS || {};
const API = (window.KAMAL_CONFIG || {}).API_BASE || '/api';
const $ = s => document.querySelector(s);
const el = (t,c,h)=>{ const n=document.createElement(t); if(c)n.className=c; if(h!=null)n.innerHTML=h; return n; };
const esc = s => (s==null?'':String(s)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const imgUrl = x => (x==null ? null : (typeof x==='string' ? x : x.url||null));
const telDigits = p => (p||'').replace(/[^0-9+]/g,'');
const waDigits  = n => (n||'').replace(/[^0-9]/g,'');
function toast(m){ const t=$('#toast'); t.textContent=m; t.classList.add('show'); clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove('show'),2800); }
function deepMerge(base, over){
  if(Array.isArray(over)) return over;
  if(over && typeof over==='object'){ const o=Object.assign({},base); for(const k in over) o[k]=deepMerge(base?base[k]:undefined, over[k]); return o; }
  return over===undefined?base:over;
}

let C = JSON.parse(JSON.stringify(DEFAULTS));
let dirty=false, device='desk';
const PREVIEW=location.hostname.endsWith('.pages.dev');   // a branch's own address: it shows what is saved, and can't save (functions/api)
function markDirty(){ dirty=true; $('#state').textContent='Unsaved'; document.body.classList.add('is-dirty'); }
function hint(msg){ const h=$('#edHint'); if(!msg){ h.classList.remove('show'); return; } h.textContent=msg; h.classList.add('show'); clearTimeout(h._t); h._t=setTimeout(()=>h.classList.remove('show'),2200); }

/* ── API + auth ─────────────────────────────────────────────── */
let TOKEN = sessionStorage.getItem('kj_token');
async function api(path, opts={}){
  const headers={ ...(opts.headers||{}) };
  if(TOKEN) headers['Authorization']='Bearer '+TOKEN;
  const isForm = opts.body instanceof FormData;
  if(!isForm && opts.body && typeof opts.body!=='string'){ opts={...opts, body:JSON.stringify(opts.body)}; headers['Content-Type']='application/json'; }
  // Beat the cache on reads with a throwaway query param rather than
  // cache:'no-store'. Safari fails outright ("Load failed") on fetches
  // carrying no-store — it broke every Save — and the option is pointless on
  // a POST anyway, since POST responses are never cached to begin with.
  const method=(opts.method||'GET').toUpperCase();
  let url=API+path;
  if(method==='GET') url += (url.includes('?')?'&':'?') + '_=' + Date.now();

  let res;
  try{ res = await fetch(url, {...opts, headers}); }
  catch(e){ throw new Error('Network error — cannot reach '+API+path+' ('+e.message+')'); }
  const text = await res.text().catch(()=>'');
  let data = {}; try{ data=JSON.parse(text); }catch{}
  if(!res.ok) throw new Error('[HTTP '+res.status+'] '+(data.error||text.slice(0,120)||res.statusText));
  return data;
}

$('#loginForm').addEventListener('submit', async e=>{
  e.preventDefault();
  const pw=$('#pw').value, btn=$('#loginBtn'), msg=$('#loginMsg');
  if(!pw) return;
  btn.disabled=true; msg.textContent='Checking…';
  try{
    const { token } = await api('/auth',{method:'POST',body:{password:pw}});
    TOKEN=token; sessionStorage.setItem('kj_token',token); enterStudio();
  }catch(err){ msg.textContent = /401/.test(err.message)?'Wrong password. Try again.':'Error: '+err.message; btn.disabled=false; }
});
$('#logoutBtn').addEventListener('click',()=>{
  if(dirty && !confirm('You have unsaved changes. Log out anyway?')) return;
  TOKEN=null; sessionStorage.removeItem('kj_token'); location.reload();
});

function normalizePhotos(){
  (C.collections||[]).forEach(c=>{
    c.images=(c.images||[]).map(e=> typeof e==='string'
      ? {url:e,title:'',text:'',side:'',link:'',eyebrow:'',showCard:true,showEyebrow:true,showText:true,
         pos:{x:50,y:80},posMobile:{x:50,y:80},focal:{x:50,y:50},focalMobile:{x:50,y:50},
         cardW:null,cardWm:null,cardH:null,cardHm:null}
      : {url:e.url,title:e.title||'',text:e.text||'',side:e.side||'',link:e.link||'',
         eyebrow:e.eyebrow||'',showCard:e.showCard!==false,
         showEyebrow:e.showEyebrow!==false, showText:e.showText!==false,
         pos:e.pos||{x:50,y:80}, posMobile:e.posMobile||{x:50,y:80},
         focal:e.focal||{x:50,y:50}, focalMobile:e.focalMobile||{x:50,y:50},
         cardW:e.cardW??null, cardWm:e.cardWm??null,
         cardH:e.cardH??null, cardHm:e.cardHm??null});
  });
  normalizeSale();
  normalizeStore();
}
/* Normalize store photos (carousel on the home page). */
function normalizeStore(){
  C.storeImages=(C.storeImages||[]).filter(x=>x&&(typeof x==='string'?x:x.url)).map(x=>{
    if(typeof x==='string') return {url:x, focal:{x:50,y:22}, caption:''};
    return {url:x.url, focal:{x:x.focal?.x??50, y:x.focal?.y??22}, caption:x.caption||''};
  });
}
/* Upgrade sale items to the rich SKU model (multi-image, specs, reviews). */
function normalizeSale(){
  C.saleItems=(C.saleItems||[]).map(it=>{
    const images = Array.isArray(it.images) && it.images.length ? it.images.slice()
                 : (it.photo ? [it.photo] : []);
    return {
      id: it.id || (crypto.randomUUID ? crypto.randomUUID() : 's'+Date.now()+Math.random().toString(36).slice(2)),
      name: it.name||'', sku: it.sku||'', category: it.category||'',
      images,
      note: it.note||'', description: it.description||'',
      details: Array.isArray(it.details) ? it.details.map(d=>({label:d.label||'',value:d.value||''})) : [],
      originalPrice: Number(it.originalPrice)||0,
      discountPct: Number(it.discountPct)||0,
      stock: it.stock==null?0:Number(it.stock)||0,
      active: it.active!==false,
      reviews: Array.isArray(it.reviews) ? it.reviews.map(r=>({name:r.name||'',rating:Number(r.rating)||5,text:r.text||''})) : []
    };
  });
}
async function loadContent(){
  try{ const { data } = await api('/content'); C = deepMerge(DEFAULTS, data||{}); }
  catch(e){ console.warn(e); toast('Could not load saved content — showing defaults.'); }
  normalizePhotos();
}

async function enterStudio(){
  $('#login').style.display='none';
  $('#ebar').style.display='flex';
  document.body.classList.add('studio-on');
  await loadContent();
  renderAll();
  refreshLeadsBadge();
  renderStats();   // one network call on entry, not on every re-render
  renderTaste();
}

/* ── Save ───────────────────────────────────────────────────── */
$('#saveBtn').addEventListener('click', saveContent);
if(PREVIEW){ $('#saveBtn').disabled=true; $('#saveBtn').textContent='Preview: can’t save'; }
async function saveContent(){
  if(PREVIEW){ toast('This is a preview. Nothing is saved here.'); return; }
  const btn=$('#saveBtn'); btn.disabled=true; $('#state').textContent='Saving…';
  try{
    await api('/content',{method:'POST',body:{data:C}});
    dirty=false; document.body.classList.remove('is-dirty'); $('#state').textContent='Saved'; toast('Saved — live site updated.');
  }catch(e){
    console.error('Save error:', e);
    const msg = e.message||String(e);
    if(/401/i.test(msg)){
      TOKEN=null; sessionStorage.removeItem('kj_token');
      $('#state').textContent='Session expired';
      toast('Session expired — please log in again.');
      setTimeout(()=>{ $('#ebar').style.display='none'; document.body.classList.remove('studio-on'); $('#login').style.display=''; },1400);
    } else {
      $('#state').textContent='Save error';
      // Show full error in a prompt so user can read + copy it
      alert('Save failed:\n\n'+msg);
    }
  }
  btn.disabled=false;
}
window.addEventListener('beforeunload',e=>{ if(dirty){ e.preventDefault(); e.returnValue=''; } });

/* ── Inline text editing ────────────────────────────────────── */
// Bind an element as an editable text field writing obj[key].
function bindText(elm, obj, key, opts={}){
  if(!elm) return;
  elm.setAttribute('data-ed','');
  elm.textContent = obj[key]||'';
  elm.contentEditable = 'true';
  elm.spellcheck=false;
  elm.addEventListener('focus',()=>hint(opts.hint||'Type to edit · click away to keep'));
  elm.addEventListener('keydown',e=>{ if(e.key==='Enter' && !opts.multiline){ e.preventDefault(); elm.blur(); } });
  elm.addEventListener('input',()=>{ obj[key]=elm.textContent.trim(); markDirty(); });
  elm.addEventListener('blur',()=>{ obj[key]=elm.textContent.trim(); hint(''); });
}

// Small helper: keep an <input> in sync with a field on a content object.
// Uses .oninput (not addEventListener) so re-rendering replaces the handler
// instead of stacking a second one — renderAll runs twice on every load.
function bindInput(id, obj, key, onChange){
  const el=$('#'+id); if(!el) return;
  el.value = obj[key]==null ? '' : obj[key];
  el.oninput=()=>{ obj[key]=el.value.trim(); markDirty(); onChange&&onChange(); };
}
let hpFeed=null; const feedOnce=()=>hpFeed||(hpFeed=api('/feed').catch(()=>null));
