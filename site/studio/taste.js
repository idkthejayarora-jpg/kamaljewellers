/* Studio. Taste: what people like in the catalogue, from the Worker’s /api/taste. */
/* ── Taste: likes in the catalogue, from the Worker's /api/taste ─ */
const SAID={who:['Who it is for',{me:'Themselves',gift:'A gift',shop:'Their shop'}],occasion:['Occasion',{'own-wedding':'Their own wedding','family-wedding':'A family wedding',wedding:'A wedding gift',birthday:'Birthday or anniversary',festival:'A festival',party:'A party or function',everyday:'Everyday wear',none:'No occasion'}],when:['When they need it',{week:'This week',month:'This month',later:'Later',looking:'Just looking'}]};
const ENOUGH=20;      // fewer showings than this and a like rate means nothing yet
async function renderTaste(){
  const body=$('#tasteBody'); if(!body) return; body.innerHTML='<p class="st-msg">Loading…</p>'; let s;
  try{ s=await api('/taste?days=30'); }
  catch(e){ body.innerHTML=/404/.test(e.message)?'<div class="st-msg" style="max-width:560px;margin:0 auto;text-align:left"><p><b>One step left.</b> People’s likes are already being counted. To see them here, update the Worker once:</p><ol style="margin:.8rem 0 0 1.1rem;line-height:1.9"><li>Cloudflare dashboard → <b>Workers &amp; Pages</b> → your worker</li><li><b>Edit code</b> → select all → paste in <code>worker/worker.js</code> → <b>Deploy</b></li></ol></div>':'<p class="st-msg">Couldn’t load this.<br>'+esc(e.message)+'</p>'; return; }
  const P=s.people||{}, all=window.KJTypes?KJTypes.join(C,await feedOnce()).all:[], T=id=>all.find(t=>t.id===id), name=id=>(T(id)||{name:id}).name;
  if(!P.saw){ body.innerHTML='<p class="st-msg">Nobody has gone through the samples yet.<br>This fills up as people open a variety in the catalogue.</p>'; return; }
  const rated=s.designs.filter(d=>d.shown>=ENOUGH).sort((a,b)=>b.liked/b.shown-a.liked/a.shown).slice(0,12), early=!rated.length, top=early?s.designs.filter(d=>d.liked).slice(0,12):rated;
  const bars=(o,names)=>barList(Object.entries(o||{}).map(([k,n])=>({k,n})).sort((a,b)=>b.n-a.n),'k','n',k=>names[k]||k), pct=(a,b)=>Math.round(a/Math.max(1,b)*100)+'%';
  body.innerHTML=`
    <div class="st-kpis"><div class="st-kpi"><b>${P.saw}</b><span>Looked at samples</span></div><div class="st-kpi"><b>${P.liked}</b><span>Liked something</span></div><div class="st-kpi"><b>${P.whatsapp}</b><span>Went to WhatsApp</span></div><div class="st-kpi"><b>${P.instagram}</b><span>Went to Instagram</span></div><div class="st-kpi"><b>${P.number}</b><span>Left a number</span></div><div class="st-kpi"><b>${s.answers.who.shop||0}</b><span>Buying for a shop</span></div></div>
    <div class="st-card"><h4>${early?'Liked so far':'Most liked designs'}</h4><p class="ts-note">${early?`Too early to rank: no design has been shown to ${ENOUGH} people yet. Treat these as a first hint.`:`Out of everyone who was shown the design. Only designs shown to ${ENOUGH} people or more are ranked.`}</p>
      <div class="ts-pics">${top.map(d=>{ const t=T(d.type), x=t&&t.pieces.find(y=>y.id===d.id); return `<div>${x?`<img src="${esc(x.photo)}" alt="" loading="lazy">`:'<i></i>'}<b>${early?d.liked+(d.liked===1?' like':' likes'):pct(d.liked,d.shown)}</b><small>${esc(name(d.type))}${x&&(x.title||x.ref)?'<br>'+esc(x.title||x.ref):''}<br>${d.liked} of ${d.shown}</small></div>`; }).join('')||'<p class="ts-note">No likes yet.</p>'}</div></div>
    <div class="ts-two"><div class="st-card"><h4>Varieties people like</h4>${barList(s.types.filter(t=>t.liked).slice(0,10),'type','liked',(id,o)=>name(id)+' ('+pct(o.liked,o.shown)+' of those who looked)')}</div>
    ${Object.entries(SAID).map(([k,[h,n]])=>`<div class="st-card"><h4>${h}</h4>${bars(s.answers[k],n)}</div>`).join('')}
    <div class="st-card"><h4>By city</h4>${barList(s.cities,'city','n',(c,o)=>c+' · '+name(o.type))}</div></div>`;
}
