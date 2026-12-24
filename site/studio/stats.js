/* Studio. Stats: visits, taps, cities. Also the bars and lines Taste uses. */
$('#jumpStatsBtn').addEventListener('click',()=>{
  document.getElementById('statsEdit').scrollIntoView({behavior:'smooth',block:'start'});
});
/* ── Stats ──────────────────────────────────────────────────── */
let statsDays = 30;

// Tidy up the machine-readable labels the tracker sends
function prettyLabel(l){
  if(!l) return '—';
  if(l.startsWith('collection:')){
    const id=l.slice(11);
    const c=(C.collections||[]).find(x=>x.id===id);
    return (c?c.name:id)+' (collection)';
  }
  if(l.startsWith('catalogue:')) return l.slice(10);
  if(l.startsWith('want:')) return 'Picked the variety: '+l.slice(5);
  if(l==='for:wholesale') return 'Chose wholesale'; if(l==='for:retail') return 'Chose retail';
  if(l.startsWith('home:')) return l.slice(5)+' (homepage)';
  if(l.startsWith('menu:'))      return l.slice(5)+' (menu)';
  { const [k,a='']=l.split(':'), v=()=>{ const t=window.KJTypes&&KJTypes.join(C,null).all.find(t=>t.id===a); return t?t.name:a; };   // the catalogue's taste notes; the full picture is in Taste
    if(k==='shown') return 'Samples shown: '+v(); if(k==='like') return 'Liked: '+v(); if(k==='unlike') return 'Like taken back: '+v();
    if(k==='exit') return ({whatsapp:'To WhatsApp',directions:'To directions',instagram:'To Instagram',call:'To a call',number:'Left a number'}[a]||'Left for '+a);
    if(k==='taste'){ const [q,s]=a.split('='), n=SAID[q]; return n?n[0]+': '+(n[1][s]||s):l; } }
  if(l==='video:youtube')  return 'YouTube video';
  if(l==='video:reel')     return 'Instagram reel';
  if(l==='whatsapp')       return 'WhatsApp button';
  if(l==='enquire')        return 'Enquire button';
  if(l==='catalogue-pill') return 'Catalogue pill';
  if(l==='sale-item')      return 'Sale item';
  return l;
}

function barList(rows, labelKey, valKey, mapLabel){
  if(!rows || !rows.length) return '<p class="st-empty">Nothing yet in this period.</p>';
  const max=Math.max(...rows.map(r=>r[valKey]))||1;
  return '<div class="st-bars">'+rows.map(r=>{
    const label=mapLabel?mapLabel(r[labelKey],r):r[labelKey];
    const pct=Math.round((r[valKey]/max)*100);
    return `<div class="st-bar">
      <span class="lbl">${esc(label||'—')}</span><span class="n">${r[valKey]}</span>
      <span class="track"><span class="fill" style="width:${pct}%"></span></span>
    </div>`;
  }).join('')+'</div>';
}

// Small hand-drawn SVG line chart — avoids pulling in a charting library
// for what is ultimately one sparkline.
function lineChart(daily){
  if(!daily || daily.length<2) return '<p class="st-empty">Needs a couple of days of data to draw a trend.</p>';
  const w=700, h=150, pad=8;
  const max=Math.max(...daily.map(d=>d.views))||1;
  const step=(w-pad*2)/(daily.length-1);
  const pts=daily.map((d,i)=>[pad+i*step, h-pad-((d.views/max)*(h-pad*2))]);
  const line=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  const area=line+` L ${pts[pts.length-1][0].toFixed(1)} ${h-pad} L ${pts[0][0].toFixed(1)} ${h-pad} Z`;
  const first=daily[0].day.slice(5), last=daily[daily.length-1].day.slice(5);
  return `<svg viewBox="0 0 ${w} ${h+18}" role="img" aria-label="Daily views">
    <defs><linearGradient id="stg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="rgba(224,175,61,.42)"/><stop offset="100%" stop-color="rgba(224,175,61,0)"/>
    </linearGradient></defs>
    <path d="${area}" fill="url(#stg)"/>
    <path d="${line}" fill="none" stroke="#ffd966" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="${pad}" y="${h+14}" class="st-axis" font-size="11">${esc(first)}</text>
    <text x="${w-pad}" y="${h+14}" class="st-axis" font-size="11" text-anchor="end">${esc(last)}</text>
    <text x="${w/2}" y="${h+14}" class="st-axis" font-size="11" text-anchor="middle">peak ${max}/day</text>
  </svg>`;
}

async function renderStats(){
  const body=$('#statsBody'); if(!body) return;
  body.innerHTML='<p class="st-msg">Loading…</p>';
  let s;
  try{ s=await api('/stats?days='+statsDays); }
  catch(e){
    // A 404 here has exactly one cause and one fix, so say it plainly rather
    // than pointing at a commit message nobody is going to go and read.
    const is404=/404/.test(e.message);
    body.innerHTML = is404
      ? '<div class="st-msg" style="max-width:520px;margin:0 auto;text-align:left">'
        + '<p style="text-align:center;margin-bottom:1rem"><b>Stats aren\'t switched on yet.</b></p>'
        + '<p>The counting code lives in <code>worker/worker.js</code>, which GitHub can\'t '
        + 'publish — it has to be deployed once by hand:</p>'
        + '<ol style="margin:.8rem 0 0 1.1rem;line-height:1.9">'
        + '<li>Cloudflare dashboard → <b>Workers &amp; Pages</b> → your worker</li>'
        + '<li><b>Edit code</b> → select all → paste in <code>worker/worker.js</code> → <b>Deploy</b></li>'
        + '<li>Then <b>Storage &amp; Databases → D1</b> → your database → <b>Console</b> '
        + '→ paste <code>worker/schema.sql</code> and run it</li>'
        + '</ol>'
        + '<p style="margin-top:1rem;opacity:.75">Full steps are in <code>docs/DEPLOY.md</code>. '
        + 'Numbers start from the deploy onwards — past visits aren\'t backfilled.</p>'
        + '</div>'
      : '<p class="st-msg">Couldn\'t load stats.<br>'+esc(e.message)+'</p>';
    return;
  }
  const mobile=(s.devices||[]).find(d=>d.device==='mobile');
  const desktop=(s.devices||[]).find(d=>d.device==='desktop');
  const t=s.totals||{};

  if(!t.views){
    body.innerHTML='<p class="st-msg">No visits recorded yet in this period.<br>'+
      'Numbers start appearing as soon as people land on the site.</p>';
    return;
  }

  body.innerHTML=`
    <div class="st-kpis">
      <div class="st-kpi"><b>${t.visitors||0}</b><span>Visitors</span></div>
      <div class="st-kpi"><b>${t.views||0}</b><span>Page views</span></div>
      <div class="st-kpi"><b>${mobile?mobile.n:0}</b><span>On phone</span></div>
      <div class="st-kpi"><b>${desktop?desktop.n:0}</b><span>On desktop</span></div>
    </div>
    <div class="st-card"><h4>Visits over time</h4>${lineChart(s.daily)}</div>
    <div class="st-card"><h4>Most demand — collections</h4>
      ${barList(s.collections,'label','n',prettyLabel)}</div>
    <div class="st-card"><h4>What people tap</h4>
      ${barList(s.taps,'label','n',prettyLabel)}</div>
    <div class="st-card"><h4>Where they're from</h4>
      ${barList(s.cities,'city','n',(city,row)=>city+(row.region?' · '+row.region:''))}</div>
  `;
}

$('#stRange')?.addEventListener('click',e=>{
  const b=e.target.closest('button[data-d]'); if(!b) return;
  statsDays=Number(b.dataset.d);
  $('#stRange').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
  renderStats();
});
