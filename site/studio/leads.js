/* Studio. The leads inbox and its badge. */
/* ── Leads inbox ────────────────────────────────────────────── */
function waLink(phone){
  const digits=String(phone||'').replace(/[^\d]/g,'');
  if(!digits) return null;
  return 'https://wa.me/'+(digits.length===10?'91'+digits:digits);
}
function leadDate(iso){
  const d=new Date(iso); if(isNaN(d)) return '';
  const days=Math.floor((Date.now()-d)/864e5);
  if(days===0) return 'Today '+d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'});
  if(days===1) return 'Yesterday';
  if(days<7) return days+' days ago';
  return d.toLocaleDateString('en-IN',{day:'numeric',month:'short'});
}
const LEAD_KINDS={reservation:'Reservation',wholesale:'Wholesale',waitlist:'Launch list',piece:'Design enquiry',popup:'Welcome popup',enquiry:'Enquiry'};
const ERP_STATES={
  sent:['In Karamkaro','ok'], waiting:['Waiting to send','warn'],
  refused:['Karamkaro refused','bad'], off:['Not sent (connection off)','mute']};
function erpBadge(r){
  const s=ERP_STATES[r.erp_status]; if(!s) return '';
  const tip=r.erp_error?` title="${esc(r.erp_error)}"`:'';
  return `<span class="lead-erp e-${s[1]}"${tip}>${s[0]}</span>`;
}
// Where a lead came from: the tagged link's source / medium (e.g. "store · qr" from the counter QR),
// else the site that sent them, else "direct". The launch plan reads its numbers from this.
function leadSource(d){
  const c=(d&&d.context)||{};
  if(c.utm_source) return c.utm_source+(c.utm_medium?' · '+c.utm_medium:'');
  const h=String(c.referrer||'').replace(/^(www|l|lm|m)\./,'');
  if(h&&!/kamaljewellers\.shop$/.test(h)) return h;
  return 'direct';
}
function leadTally(rows){
  const list=rows.filter(r=>r.kind==='waitlist'); if(!list.length) return '';
  const by={}; list.forEach(r=>{ const k=leadSource(r.details); by[k]=(by[k]||0)+1; });
  const week=list.filter(r=>Date.now()-new Date(r.created_at)<7*864e5).length;
  return `<div class="lead-tally"><b>Launch list: ${list.length}</b> · ${week} this week<br>${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<span>${esc(k)} <b>${n}</b></span>`).join('')}</div>`;
}
function leadExtra(d){
  if(!d) return '';
  const inr=n=>'₹'+Number(n||0).toLocaleString('en-IN');
  let h='';
  if(Array.isArray(d.items)&&d.items.length){
    h+=`<ul class="lead-lines">${d.items.map(l=>`<li><span>${esc(String(l.qty))} × ${esc(l.name||'')}${l.sku?` <small>${esc(l.sku)}</small>`:''}</span><b>${inr(l.line_total)}</b></li>`).join('')}`+
       `<li class="tot"><span>Total${d.preference==='delivery'?' · wants delivery':d.preference==='collect'?' · collecting':''}</span><b>${inr(d.total)}</b></li></ul>`;
  }
  const b=d.business;
  if(b&&(b.name||b.city||b.gst||b.volume)){
    h+=`<div class="lead-biz">${[b.name,b.city].filter(Boolean).map(esc).join(' · ')}${b.volume?`<br>${esc(b.volume)}`:''}${b.gst?`<br>GSTIN ${esc(b.gst)}`:''}</div>`;
  }
  return h;
}
// Reservations and wholesale enquiries arrive with a message the Worker composed from the structured fields
// (so Karamkaro's v1 inbox can read it). The card already shows those fields, so show only what the customer typed.
function leadNote(r){
  const m=r.message||'', d=r.details;
  if(!d||!(d.items||d.business)) return m;
  const extra=(m.match(/^.*no longer available.*$/m)||[])[0]||'';
  const i=m.search(/^(Note|Message): /m);
  return [extra, i<0?'':m.slice(i).replace(/^(Note|Message): /,'')].filter(Boolean).join('\n');
}
async function renderLeads(){
  const body=$('#leadsBody');
  body.innerHTML='<p class="leads-loading">Loading…</p>';
  let rows;
  try{ ({data:rows}=await api('/enquiries')); }
  catch(e){ body.innerHTML='<p class="leads-empty">Could not load leads — '+esc(e.message)+'</p>'; return; }
  if(!rows||!rows.length){
    body.innerHTML='<p class="leads-empty">No leads yet.<br>They\'ll appear here when someone fills the welcome popup or enquiry form.</p>';
    updateLeadsBadge(0); return;
  }
  updateLeadsBadge(rows.filter(r=>r.status!=='done').length);
  body.innerHTML=leadTally(rows);
  rows.forEach(r=>{
    const card=el('div','lead-card'+(r.status==='done'?' done':''));
    const phone=r.phone||''; const wa=waLink(phone);
    const isPhone=/^[+\d\s()-]{7,}$/.test(phone);
    card.innerHTML=`
      <div class="lead-top"><span class="lead-name">${esc(r.name||'—')}</span><span class="lead-date">${leadDate(r.created_at)}</span></div>
      <div class="lead-meta">${r.kind?`<span class="lead-kind k-${esc(r.kind)}">${esc(LEAD_KINDS[r.kind]||r.kind)}</span>`:''}${r.ref?`<span class="lead-ref">${esc(r.ref)}</span>`:''}${r.details&&r.details.context?`<span class="lead-src">from ${esc(leadSource(r.details))}</span>`:''}${erpBadge(r)}</div>
      ${r.interest?`<div class="lead-int">${esc(r.interest)}</div>`:''}
      ${leadExtra(r.details)}
      <div class="lead-msg">${esc(leadNote(r))}</div>
      <div class="lead-acts">
        ${isPhone?`<a class="lead-call" href="tel:${esc(phone.replace(/\s/g,''))}">📞 Call</a>`:''}
        ${(isPhone&&wa)?`<a class="lead-wa" href="${wa}" target="_blank" rel="noopener">WhatsApp</a>`:''}
        ${(!isPhone&&phone)?`<a class="lead-call" href="mailto:${esc(phone)}">✉️ Email</a>`:''}
        <button class="lead-done-btn">${r.status==='done'?'↩ Reopen':'✓ Done'}</button>
        <button class="lead-del">🗑</button>
      </div>`;
    card.querySelector('.lead-done-btn').addEventListener('click',async()=>{
      try{ await api('/enquiries/'+r.id,{method:'PATCH',body:{status:r.status==='done'?'new':'done'}}); renderLeads(); }
      catch(e){ toast('Could not update — '+e.message); }
    });
    const del=card.querySelector('.lead-del'); let delT;
    del.addEventListener('click',async()=>{
      if(del.dataset.c){ clearTimeout(delT);
        try{ await api('/enquiries/'+r.id,{method:'DELETE'}); renderLeads(); toast('Lead deleted'); }
        catch(e){ toast('Could not delete — '+e.message); }
      } else { del.dataset.c='1'; del.textContent='Sure?'; delT=setTimeout(()=>{ delete del.dataset.c; del.textContent='🗑'; },2200); }
    });
    body.appendChild(card);
  });
}
function updateLeadsBadge(n){
  const b=$('#leadsBadge');
  $('#leadsBtn').setAttribute('aria-label', n + ' pending leads');
  if(n>0){ b.textContent=n + ' pending'; b.style.display='inline-flex'; }
  else b.style.display='none';
}
function openLeads(v){
  $('#leadsDrawer').classList.toggle('open',v);
  $('#leadsOv').classList.toggle('open',v);
  if(v) renderLeads();
}
$('#leadsBtn').addEventListener('click',()=>openLeads(true));
$('#leadsClose').addEventListener('click',()=>openLeads(false));
$('#leadsOv').addEventListener('click',()=>openLeads(false));
setInterval(() => { if (!document.hidden) refreshLeadsBadge(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshLeadsBadge(); });
// badge count on entry
async function refreshLeadsBadge(){
  try{ const {data}=await api('/enquiries'); updateLeadsBadge((data||[]).filter(r=>r.status!=='done').length); }
  catch(e){ /* silent — badge is a nicety */ }
}
