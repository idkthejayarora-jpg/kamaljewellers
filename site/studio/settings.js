/* Studio. The settings drawer: launch, tiles, contact, Karamkaro, popup, password. */
/* ── Settings drawer ────────────────────────────────────────── */
function dfield(label,obj,key,ta){
  const f=el('div','fld'); f.appendChild(el('label',null,esc(label)));
  const inp= ta?el('textarea'):el('input'); if(!ta) inp.type='text'; inp.value=obj[key]||'';
  inp.addEventListener('input',()=>{ obj[key]=inp.value; markDirty(); });
  f.appendChild(inp); return f;
}
function renderDrawer(){
  const b=$('#drawerBody'); b.innerHTML='';
  // Online shop launch: the switch that removes the "launching soon" board
  if(!C.launch) C.launch={shopOpen:false,date:'',title:'',text:''};
  const L=C.launch;
  let lg=el('div','dgroup'); lg.appendChild(el('h3',null,'Online shop launch'));
  { const hint=el('p',null,'Until the box below is ticked, the sale, product pages and bag sit behind a “launching soon” board that collects launch-list sign-ups (they arrive in Leads as “Launch list”). The shop, wholesale and enquiries stay live. To check the shop before launch, open the site with <b>?preview=shop</b> on the address.');
    hint.style.cssText='font-size:.74rem;color:rgba(243,234,215,.6);line-height:1.65;margin-bottom:1rem'; lg.appendChild(hint); }
  const ocb=el('div','fld'); const olbl=el('label','cbx'); const obox=el('input'); obox.type='checkbox'; obox.checked=L.shopOpen===true;
  obox.addEventListener('change',()=>{ L.shopOpen=obox.checked; markDirty(); });
  olbl.appendChild(obox); olbl.appendChild(document.createTextNode('The online shop is open (removes the board)')); ocb.appendChild(olbl); lg.appendChild(ocb);
  const lf=el('div','fld'); lf.appendChild(el('label',null,'Launch date and time, India time (optional: shows a countdown)'));
  const lin=el('input'); lin.type='datetime-local';
  { const d=String(L.date||''); lin.value= d.length===10 ? d+'T10:00' : d.slice(0,16); }   // a bare date means 10 AM, when the shop opens
  lin.addEventListener('input',()=>{ L.date=lin.value; markDirty(); });
  lf.appendChild(lin); lg.appendChild(lf);
  { const tip=el('p',null,'Only set a date you are sure of. A countdown that has to be moved costs more trust than no countdown.');
    tip.style.cssText='font-size:.7rem;color:rgba(243,234,215,.45);margin:-.4rem 0 .8rem'; lg.appendChild(tip); }
  lg.appendChild(dfield('Board headline (optional, default “Launching soon.”)', L,'title'));
  lg.appendChild(dfield('Board text (optional)', L,'text',true));
  b.appendChild(lg);
  // Announcement
  if(!C.announcement) C.announcement={enabled:false,text:'',link:''};
  let g=el('div','dgroup'); g.appendChild(el('h3',null,'Announcement bar'));
  const cb=el('div','fld'); const lbl=el('label','cbx'); const box=el('input'); box.type='checkbox'; box.checked=!!C.announcement.enabled;
  box.addEventListener('change',()=>{ C.announcement.enabled=box.checked; markDirty(); });
  lbl.appendChild(box); lbl.appendChild(document.createTextNode('Show the bar on the site')); cb.appendChild(lbl); g.appendChild(cb);
  g.appendChild(dfield('Text', C.announcement,'text'));
  g.appendChild(dfield('Link when clicked (optional)', C.announcement,'link'));
  b.appendChild(g);
  // Welcome popup
  if(!C.leadPopup) C.leadPopup={enabled:true,delaySec:1,frequency:'once'};
  g=el('div','dgroup'); g.appendChild(el('h3',null,'Welcome popup'));
  const lp=C.leadPopup;
  const ecb=el('div','fld'); const elbl=el('label','cbx'); const ebox=el('input'); ebox.type='checkbox'; ebox.checked=lp.enabled!==false;
  ebox.addEventListener('change',()=>{ lp.enabled=ebox.checked; markDirty(); });
  elbl.appendChild(ebox); elbl.appendChild(document.createTextNode('Show the welcome popup')); ecb.appendChild(elbl); g.appendChild(ecb);
  // delay
  const df=el('div','fld'); df.appendChild(el('label',null,'Delay before it appears (seconds)'));
  const din=el('input'); din.type='number'; din.min='0'; din.max='60'; din.step='0.5'; din.value=(lp.delaySec!=null?lp.delaySec:1);
  din.addEventListener('input',()=>{ lp.delaySec=Math.max(0,Number(din.value)||0); markDirty(); });
  df.appendChild(din); g.appendChild(df);
  // frequency
  const ff=el('div','fld'); ff.appendChild(el('label',null,'How often to show each visitor'));
  const fsel=el('select');
  [['once','Once per visitor (recommended)'],['day','Once per day'],['week','Once per week'],['session','Once per browsing session'],['always','Every page load']]
    .forEach(([v,t])=>{ const o=el('option',null,t); o.value=v; if((lp.frequency||'once')===v) o.selected=true; fsel.appendChild(o); });
  fsel.addEventListener('change',()=>{ lp.frequency=fsel.value; markDirty(); });
  ff.appendChild(fsel); g.appendChild(ff);
  g.appendChild(dfield('Eyebrow (small line at top)', lp,'eyebrow'));
  g.appendChild(dfield('Heading', lp,'heading'));
  g.appendChild(dfield('Intro text', lp,'intro',true));
  g.appendChild(dfield('Button label', lp,'btnLabel'));
  b.appendChild(g);
  // ── Collection tiles ───────────────────────────────────────
  if(!C.tileStyle) C.tileStyle={};
  const ts=C.tileStyle;
  g=el('div','dgroup'); g.appendChild(el('h3',null,'Collection tiles'));
  { const hint=el('p',null,'Changes preview live on the tile grid — scroll up to see them.'); hint.style.cssText='font-size:.72rem;color:rgba(243,234,215,.5);margin-bottom:.8rem'; g.appendChild(hint); }

  // helper: two-col grid wrapper
  function ts2col(){ const d=el('div'); d.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:.6rem'; return d; }
  function tsFld(label, inp){ const f=el('div','fld'); f.appendChild(el('label',null,label)); f.appendChild(inp); return f; }
  function tsColorPicker(label, initVal, key){
    const f=el('div','fld'); f.appendChild(el('label',null,label));
    const inp=el('input'); inp.type='color'; inp.value=initVal;
    inp.style.cssText='width:100%;height:42px;padding:.2rem;border-radius:8px;border:1px solid rgba(216,178,94,.3);background:rgba(255,255,255,.1);cursor:pointer';
    inp.addEventListener('input',()=>{
      ts[key]=inp.value;
      // Picking a heading colour while the gradient is on used to do nothing
      // at all — the gradient paints straight over it. Choosing a colour is a
      // clear statement of intent, so honour it and switch the gradient off.
      if(key==='headingColor' && ts.headingGradient!==false){
        ts.headingGradient=false;
        const box=$('#tsGradBox'); if(box) box.checked=false;
        const note=$('#tsGradNote');
        if(note) note.textContent='Gradient off — the heading colour below is used.';
        toast('Gold gradient switched off so your colour shows');
      }
      markDirty(); applyTileStyle(C);
    });
    f.appendChild(inp); return f;
  }
  function tsTextInp(label, placeholder, key){
    const inp=el('input'); inp.type='text'; inp.placeholder=placeholder; inp.value=ts[key]||'';
    inp.addEventListener('input',()=>{ ts[key]=inp.value.trim(); markDirty(); applyTileStyle(C); });
    return tsFld(label, inp);
  }
  function tsNumInp(label, min, max, step, key){
    const inp=el('input'); inp.type='number'; inp.min=min; inp.max=max; inp.step=step;
    inp.value=ts[key]??'';
    inp.addEventListener('input',()=>{ ts[key]=parseFloat(inp.value); markDirty(); applyTileStyle(C); });
    return tsFld(label, inp);
  }

  // Font family
  { const f=el('div','fld'); f.appendChild(el('label',null,'Heading font'));
    const s=el('select');
    [['Cormorant Garamond','Cormorant Garamond (serif — default)'],['Jost','Jost (modern sans-serif)']].forEach(([v,t])=>{
      const o=el('option',null,t); o.value=v; if((ts.headingFont||'Cormorant Garamond')===v) o.selected=true; s.appendChild(o);
    });
    s.addEventListener('change',()=>{ ts.headingFont=s.value; markDirty(); applyTileStyle(C); });
    f.appendChild(s); g.appendChild(f); }

  // Font weight + size
  { const row=ts2col();
    { const f=el('div','fld'); f.appendChild(el('label',null,'Weight'));
      const s=el('select');
      [[100,'Thin 100'],[200,'Extra Light 200'],[300,'Light 300'],[400,'Regular 400'],[500,'Medium 500'],[600,'Semi Bold 600']].forEach(([v,t])=>{
        const o=el('option',null,t); o.value=v; if((ts.headingWeight??300)==v) o.selected=true; s.appendChild(o);
      });
      s.addEventListener('change',()=>{ ts.headingWeight=Number(s.value); markDirty(); applyTileStyle(C); });
      f.appendChild(s); row.appendChild(f); }
    { const inp=el('input'); inp.type='text'; inp.placeholder='auto'; inp.value=ts.headingSize||'';
      inp.addEventListener('input',()=>{ ts.headingSize=inp.value.trim(); markDirty(); applyTileStyle(C); });
      row.appendChild(tsFld('Size (e.g. 2rem)', inp)); }
    g.appendChild(row); }

  // Gold gradient switch — while it's on it paints over the heading colour,
  // so the picker below would silently do nothing without this control.
  { const f=el('div','fld'); const lbl=el('label','cbx'); const box=el('input'); box.type='checkbox';
    box.id='tsGradBox';
    box.checked = ts.headingGradient !== false;
    box.addEventListener('change',()=>{
      ts.headingGradient=box.checked; markDirty(); applyTileStyle(C);
      const note=$('#tsGradNote');
      if(note) note.textContent = box.checked
        ? 'Gradient is on — the heading colour below is ignored.'
        : 'Gradient off — the heading colour below is used.';
    });
    lbl.appendChild(box); lbl.appendChild(document.createTextNode('Shimmering gold gradient on headings'));
    f.appendChild(lbl);
    const note=el('p',null, ts.headingGradient!==false
      ? 'Gradient is on — the heading colour below is ignored.'
      : 'Gradient off — the heading colour below is used.');
    note.id='tsGradNote';
    note.style.cssText='font-size:.7rem;color:rgba(243,234,215,.45);margin-top:.35rem';
    f.appendChild(note);
    g.appendChild(f); }

  // Heading color + num color
  { const row=ts2col();
    row.appendChild(tsColorPicker('Heading colour', ts.headingColor||'#f3ead7', 'headingColor'));
    row.appendChild(tsColorPicker('"Explore →" colour', ts.enterColor||'#f4d784', 'enterColor'));
    g.appendChild(row); }

  // Num label color (rgba — text input)
  g.appendChild(tsTextInp('Number label colour (rgba / hex)', 'rgba(255,255,255,0.5)', 'numColor'));

  // Border
  { const row=ts2col();
    row.appendChild(tsNumInp('Border width (px)', 0, 10, 1, 'borderWidth'));
    row.appendChild(tsNumInp('Border radius (px)', 0, 60, 2, 'borderRadius'));
    g.appendChild(row); }
  g.appendChild(tsTextInp('Border colour (rgba / hex)', 'rgba(255,255,255,0.12)', 'borderColor'));

  // Opacities
  { const row=ts2col();
    row.appendChild(tsNumInp('Background opacity (0–1)', 0, 1, 0.01, 'glassOpacity'));
    row.appendChild(tsNumInp('Overlay darkness (0–1)', 0, 1, 0.05, 'overlayStrength'));
    g.appendChild(row); }

  // Reset button
  { const rb=el('button','mini-ed','↺ Reset to defaults');
    rb.addEventListener('click',()=>{
      const def=window.KAMAL_DEFAULTS.tileStyle||{};
      C.tileStyle=Object.assign({},def);
      markDirty(); applyTileStyle(C); openDrawer(true); toast('Tile style reset to defaults');
    });
    const rw=el('div'); rw.style.cssText='margin-top:.6rem;text-align:right'; rw.appendChild(rb); g.appendChild(rw); }

  b.appendChild(g);
  // Contact
  g=el('div','dgroup'); g.appendChild(el('h3',null,'Contact & links'));
  g.appendChild(dfield('Phone 1', C.contact,'phone1'));
  g.appendChild(dfield('Phone 2', C.contact,'phone2'));
  g.appendChild(dfield('WhatsApp number', C.contact,'whatsapp'));
  g.appendChild(dfield('Instagram / Linktree', C,'instagram'));
  g.appendChild(dfield('Instagram label', C.contact,'instaLabel'));
  g.appendChild(dfield('Google Maps link', C.contact,'mapUrl'));
  g.appendChild(dfield('"See Catalogue" button label', C,'catalogueLabel'));
  g.appendChild(dfield('"See Catalogue" URL (blank = Instagram link)', C,'catalogueUrl'));
  b.appendChild(g);
  // SEO
  if(!C.seo) C.seo={title:'',description:''};
  g=el('div','dgroup'); g.appendChild(el('h3',null,'Google text for the trade page'));
  { const n=el('p',null,'Only for /trade.html. The homepage has its own under Google preview.'); n.style.cssText='font-size:.8rem;color:rgba(243,234,215,.6);margin-bottom:.8rem'; g.appendChild(n); }
  g.appendChild(dfield('Page title', C.seo,'title'));
  g.appendChild(dfield('Meta description', C.seo,'description',true));
  b.appendChild(g);
  // Private connection settings, separate from public site content.
  g=el('div','dgroup'); g.appendChild(el('h3',null,'Karamkaro lead connection'));
  {
    const hint=el('p',null,'Send new website leads to your Karamkaro app. Enter its HTTPS receiving URL and connection token.');
    hint.style.cssText='font-size:.74rem;color:rgba(243,234,215,.6);line-height:1.65;margin-bottom:1rem';
    g.appendChild(hint);

    const nOn=el('div','fld'); const nLbl=el('label','cbx'); const nBox=el('input'); nBox.type='checkbox';
    nLbl.appendChild(nBox); nLbl.appendChild(document.createTextNode('Send every new lead to Karamkaro'));
    nOn.appendChild(nLbl); g.appendChild(nOn);

    const pf2=el('div','fld'); pf2.appendChild(el('label',null,'Karamkaro receiving URL'));
    const pIn=el('input'); pIn.type='url'; pIn.placeholder='https://your-app.example/api/leads'; pf2.appendChild(pIn); g.appendChild(pf2);

    const kf=el('div','fld'); kf.appendChild(el('label',null,'Connection token'));
    const kIn=el('input'); kIn.type='password'; kIn.placeholder='Connection token'; kf.appendChild(kIn); g.appendChild(kf);

    const row=el('div'); row.style.cssText='display:flex;gap:.5rem;flex-wrap:wrap';
    const saveB=el('button','mini-ed','Save alerts');
    const testB=el('button','mini-ed','Send test');
    row.appendChild(saveB); row.appendChild(testB); g.appendChild(row);
    const note=el('div'); note.style.cssText='font-size:.72rem;color:rgba(243,234,215,.5);margin-top:.6rem;min-height:1em';
    g.appendChild(note);

    // Load the saved config (separate authenticated endpoint, not site content)
    api('/notify').then(({data})=>{
      if(!data) return;
      nBox.checked=!!data.enabled; pIn.value=data.url||''; kIn.value=data.apiKey||'';
    }).catch(()=>{ note.textContent='Could not load current settings.'; });

    async function saveNotify(){
      saveB.disabled=true; note.textContent='Saving…';
      try{
        await api('/notify',{method:'POST',body:{data:{enabled:nBox.checked,url:pIn.value,apiKey:kIn.value}}});
        note.textContent='Saved ✓'; toast('Lead alerts saved');
      }catch(e){ note.textContent='Failed: '+e.message; }
      saveB.disabled=false;
    }
    saveB.addEventListener('click',saveNotify);

    // Older leads were only ever in the inbox. This sends them across in small batches (the Worker caps
    // each call), newest first. Karamkaro de-duplicates by lead id, so running it twice is harmless.
    const bfRow=el('div'); bfRow.style.cssText='margin-top:1rem;padding-top:1rem;border-top:1px solid rgba(216,178,94,.15)';
    const bfB=el('button','mini-ed','Send older leads to Karamkaro');
    const bfNote=el('div'); bfNote.style.cssText='font-size:.72rem;color:rgba(243,234,215,.5);margin-top:.6rem;line-height:1.6';
    bfNote.textContent='Copies leads from the last 90 days that Karamkaro hasn\'t received yet.';
    bfRow.appendChild(bfB); bfRow.appendChild(bfNote);
    bfB.addEventListener('click',async()=>{
      bfB.disabled=true; const tot={processed:0,sent:0,waiting:0,refused:0}; let before=null;
      try{
        for(let i=0;i<40;i++){                       // 40 × 15 = 600 leads; stops long before that in practice
          const r=await api('/notify/backfill',{method:'POST',body:{days:90,...(before?{before}:{})}});
          for(const k in tot) tot[k]+=r[k]||0;
          bfNote.textContent=`Sent ${tot.sent} of ${tot.processed} so far…`;
          if(!r.next) break; before=r.next;
        }
        bfNote.textContent=tot.processed
          ? `Done. ${tot.sent} sent`+(tot.waiting?`, ${tot.waiting} waiting (will retry automatically)`:'')+(tot.refused?`, ${tot.refused} refused — see the leads inbox`:'')+'.'
          : 'Nothing to send — Karamkaro already has every lead from the last 90 days.';
        toast('Backfill finished');
      }catch(e){
        bfNote.textContent=/Turn on/i.test(e.message)?'Save the connection with the box ticked first.':'Stopped: '+e.message+(tot.sent?` (${tot.sent} were sent before it stopped)`:'');
      }
      bfB.disabled=false;
    });
    g.appendChild(bfRow);

    testB.addEventListener('click',async()=>{
      testB.disabled=true; note.textContent='Saving, then sending a test…';
      try{
        // Save first so the test uses exactly what's on screen
        await api('/notify',{method:'POST',body:{data:{enabled:nBox.checked,url:pIn.value,apiKey:kIn.value}}});
        await api('/notify/test',{method:'POST',body:{}});
        note.textContent='Test accepted by Karamkaro.'; toast('Test sent ✓');
      }catch(e){
        note.textContent=/disabled/i.test(e.message)
          ? 'Tick the box above first, then send a test.'
          : 'Failed: '+e.message;
      }
      testB.disabled=false;
    });
  }
  b.appendChild(g);

  // Password
  g=el('div','dgroup'); g.appendChild(el('h3',null,'Change password'));
  const pf=el('div','fld'); pf.appendChild(el('label',null,'New password (min 6 chars)'));
  const pin=el('input'); pin.type='password'; pin.placeholder='••••••'; pf.appendChild(pin); g.appendChild(pf);
  const pbtn=el('button','mini-ed','Save password');
  pbtn.addEventListener('click',async()=>{ const v=pin.value.trim(); if(v.length<6){ toast('At least 6 characters'); return; }
    pbtn.disabled=true; try{ await api('/password',{method:'POST',body:{newPassword:v}}); toast('Password changed ✓'); pin.value=''; }catch(e){ toast('Failed: '+e.message); } pbtn.disabled=false; });
  g.appendChild(pbtn); b.appendChild(g);
}
function openDrawer(v){ $('#drawer').classList.toggle('open',v); $('#drawerOv').classList.toggle('open',v); if(v) renderDrawer(); }
$('#settingsBtn').addEventListener('click',()=>openDrawer(true));
$('#drawerClose').addEventListener('click',()=>openDrawer(false));
$('#drawerOv').addEventListener('click',()=>openDrawer(false));
