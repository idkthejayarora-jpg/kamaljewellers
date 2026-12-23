/* Studio. Collections: the grid, and each one’s photos, stories and framing. */
/* ── Render: collections grid ───────────────────────────────── */
function renderGrid(){
  const grid=$('#grid'); grid.innerHTML='';
  $('#footCols').querySelectorAll('a').forEach(a=>a.remove());
  C.collections.forEach((c,i)=>{
    const n=String(i+1).padStart(2,'0');
    const cover=(c.images&&c.images.length)?imgUrl(c.images[0]):null;
    const swatch = cover ? `background:#0d0f12 url('${cover}') center/cover no-repeat` : `background:transparent`;
    const tile=el('button','tile');
    tile.innerHTML=`<div class="swatch" style="${swatch}"></div><span class="num">${n}</span><h4>${esc(c.name)}</h4><span class="enter">Edit →</span>`;
    tile.addEventListener('click',()=>openCollection(c.id));
    grid.appendChild(tile);
    const fa=el('a',null,esc(c.name)); $('#footCols').appendChild(fa);
  });
}

/* ── Render: a collection's detail + feature stack ──────────── */
function applyFtextPos(panel, entry){
  const ft=panel.querySelector('.ftext'); if(!ft) return;
  const p = device==='mob' ? (entry.posMobile||{x:50,y:80}) : (entry.pos||{x:50,y:80});
  ft.style.setProperty('--fp-x',p.x+'%');
  ft.style.setProperty('--fp-y',p.y+'%');
  ft.style.left=p.x+'%'; ft.style.top=p.y+'%';
}
function makeFtextDraggable(panel, entry){
  const ft=panel.querySelector('.ftext');
  const grip=panel.querySelector('.drag-grip');
  const coord=panel.querySelector('.drag-coord');
  const dirs=panel.querySelector('.drag-dirs');
  if(!ft||!grip) return;
  let dragging=false, ox=0, oy=0;

  grip.addEventListener('pointerdown',e=>{
    dragging=true;
    grip.classList.add('dragging');
    grip.setPointerCapture(e.pointerId);
    if(coord) coord.classList.add('show');
    if(dirs) dirs.classList.add('show');
    // offset: where inside the panel the card centre currently sits vs pointer
    const r=panel.getBoundingClientRect();
    const fr=ft.getBoundingClientRect();
    ox=(fr.left+fr.width/2) - e.clientX;
    oy=(fr.top+fr.height/2) - e.clientY;
    e.preventDefault(); e.stopPropagation();
  });
  grip.addEventListener('pointermove',e=>{
    if(!dragging) return;
    const r=panel.getBoundingClientRect();
    const x=Math.round(Math.max(5,Math.min(95,((e.clientX+ox-r.left)/r.width)*100)));
    const y=Math.round(Math.max(5,Math.min(95,((e.clientY+oy-r.top)/r.height)*100)));
    const key=device==='mob'?'posMobile':'pos';
    entry[key]={x,y};
    ft.style.left=x+'%'; ft.style.top=y+'%';
    ft.style.setProperty('--fp-x',x+'%'); ft.style.setProperty('--fp-y',y+'%');
    if(coord) coord.textContent=`x: ${x}% · y: ${y}%`;
    markDirty();
  });
  const endDrag=()=>{
    dragging=false;
    grip.classList.remove('dragging');
    if(coord) coord.classList.remove('show');
    if(dirs) dirs.classList.remove('show');
    panel._syncProps?.();
  };
  grip.addEventListener('pointerup',endDrag);
  grip.addEventListener('pointercancel',endDrag);
}

function applyFtextSize(panel, entry){
  const ft=panel.querySelector('.ftext'); if(!ft) return;
  const mob=device==='mob';
  const w=mob?(entry.cardWm??entry.cardW):entry.cardW;
  const h=mob?(entry.cardHm??entry.cardH):entry.cardH;
  if(w!=null){ft.style.width=w+'%';ft.style.setProperty('--fs-w',w+'%');}
  else{ft.style.width='';ft.style.removeProperty('--fs-w');}
  if(h!=null){ft.style.minHeight=h+'px';ft.style.setProperty('--fs-h',h+'px');}
  else{ft.style.minHeight='';ft.style.removeProperty('--fs-h');}
}
function makeFtextResizable(panel, entry){
  const ft=panel.querySelector('.ftext');
  const rc=panel.querySelector('.resize-coord');
  if(!ft) return;
  panel.querySelectorAll('.crn').forEach(crn=>{
    const xDir=parseInt(crn.dataset.xd), yDir=parseInt(crn.dataset.yd);
    let dragging=false;
    let oppAbsX, oppAbsY; // opposite corner in ABSOLUTE screen coords — stable across scroll
    crn.addEventListener('pointerdown',e=>{
      dragging=true; crn.classList.add('active');
      crn.setPointerCapture(e.pointerId);
      const fr=ft.getBoundingClientRect();
      const cx=fr.left+fr.width/2;
      const cy=fr.top+fr.height/2;
      oppAbsX=cx - xDir*(fr.width/2);
      oppAbsY=cy - yDir*(fr.height/2);
      if(rc) rc.classList.add('show');
      e.preventDefault(); e.stopPropagation();
    });
    crn.addEventListener('pointermove',e=>{
      if(!dragging) return;
      const pr=panel.getBoundingClientRect(); // refresh each frame — handles scroll
      const panW=pr.width, panH=pr.height;
      const oppX=oppAbsX-pr.left, oppY=oppAbsY-pr.top;
      const curX=e.clientX-pr.left, curY=e.clientY-pr.top;
      const rawW=xDir*(curX-oppX), rawH=yDir*(curY-oppY);
      const newW=Math.max(1, rawW);
      const newH=Math.max(1, rawH);
      const newCX=oppX + xDir*newW/2;
      const newCY=oppY + yDir*newH/2;
      const posX=Math.round(newCX/panW*100);
      const posY=Math.round(newCY/panH*100);
      const pctW=Math.max(1, Math.round(newW/panW*100));
      const pxH=Math.max(1, Math.round(newH));
      const mob=device==='mob';
      if(mob){ entry.posMobile={x:posX,y:posY}; entry.cardWm=pctW; entry.cardHm=pxH; }
      else   { entry.pos     ={x:posX,y:posY}; entry.cardW =pctW; entry.cardH =pxH; }
      ft.style.left=posX+'%'; ft.style.top=posY+'%';
      ft.style.setProperty('--fp-x',posX+'%'); ft.style.setProperty('--fp-y',posY+'%');
      ft.style.width=pctW+'%'; ft.style.minHeight=pxH+'px';
      if(rc) rc.textContent=`${pctW}% × ${pxH}px`;
      panel._syncProps?.();
      markDirty();
    });
    const end=()=>{
      dragging=false; crn.classList.remove('active');
      if(rc) rc.classList.remove('show');
      panel._syncProps?.();
    };
    crn.addEventListener('pointerup',end);
    crn.addEventListener('pointercancel',end);
    crn.addEventListener('dblclick',e=>{
      e.preventDefault(); e.stopPropagation();
      const mob=device==='mob';
      if(mob){entry.cardWm=null;entry.cardHm=null;}else{entry.cardW=null;entry.cardH=null;}
      applyFtextSize(panel,entry);
      panel._syncProps?.();
      if(rc){rc.textContent='↺ auto';rc.classList.add('show');setTimeout(()=>rc.classList.remove('show'),900);}
      markDirty(); toast('Card size reset to auto');
    });
  });
}

function setupCardProps(panel, entry){
  const wIn=panel.querySelector('.cp-w');
  const hIn=panel.querySelector('.cp-h');
  const xIn=panel.querySelector('.cp-x');
  const yIn=panel.querySelector('.cp-y');
  if(!wIn) return;

  function sync(){
    const ae=document.activeElement;
    if(ae===wIn||ae===hIn||ae===xIn||ae===yIn) return; // don't clobber active input
    const mob=device==='mob';
    const w=mob?(entry.cardWm??entry.cardW):entry.cardW;
    const h=mob?(entry.cardHm??entry.cardH):entry.cardH;
    const p=mob?(entry.posMobile||{x:50,y:80}):(entry.pos||{x:50,y:80});
    wIn.value=w!=null?w:''; hIn.value=h!=null?h:'';
    xIn.value=p.x??50; yIn.value=p.y??80;
  }

  function apply(){
    const mob=device==='mob';
    const w=wIn.value===''?null:Math.max(1,Math.min(100,Math.round(parseFloat(wIn.value))||1));
    const h=hIn.value===''?null:Math.max(1,Math.round(parseFloat(hIn.value))||1);
    const xv=parseFloat(xIn.value); const yv=parseFloat(yIn.value);
    const x=Math.max(0,Math.min(100,Math.round(isNaN(xv)?50:xv)));
    const y=Math.max(0,Math.min(100,Math.round(isNaN(yv)?80:yv)));
    if(mob){entry.cardWm=w;entry.cardHm=h;entry.posMobile={x,y};}
    else   {entry.cardW =w;entry.cardH =h;entry.pos      ={x,y};}
    applyFtextPos(panel,entry);
    applyFtextSize(panel,entry);
    markDirty();
  }

  [wIn,hIn,xIn,yIn].forEach(inp=>{
    inp.addEventListener('input',apply);
    inp.addEventListener('keydown',e=>{
      if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        e.preventDefault();
        const d=e.shiftKey?10:1;
        const v=parseFloat(inp.value)||0;
        inp.value=e.key==='ArrowUp'?v+d:Math.max(0,v-d);
        apply();
      }
    });
  });

  panel._syncProps=sync;
  sync();
}

function applyCardVisibility(panel, entry){
  const hidden = entry.showCard === false;
  panel.classList.toggle('card-hidden', hidden);
  const btn = panel.querySelector('[data-a="toggleCard"]');
  if(btn) btn.textContent = hidden ? '👁 Show' : '🚫 Hide';
}
function applyTextVisibility(panel, entry){
  const eyEl=panel.querySelector('.ft-eyebrow');
  const txEl=panel.querySelector('.ft-p');
  if(eyEl) eyEl.style.display = entry.showEyebrow===false ? 'none' : '';
  if(txEl) txEl.style.display = entry.showText===false ? 'none' : '';
  const eyBtn=panel.querySelector('[data-a="toggleEy"]');
  const txBtn=panel.querySelector('[data-a="toggleTx"]');
  if(eyBtn) eyBtn.textContent = entry.showEyebrow===false ? '👁 Eyebrow' : '🚫 Eyebrow';
  if(txBtn) txBtn.textContent = entry.showText===false ? '👁 Body' : '🚫 Body';
}
function enterCardRepo(panel, entry){
  panel.classList.add('card-repo');
  const ft=panel.querySelector('.ftext');
  const dirs=panel.querySelector('.drag-dirs');
  if(dirs) dirs.classList.add('show');
  hint('Drag the glass card to reposition it · tap Done when happy');
  let dragging=false, ox=0, oy=0;
  const onDown=e=>{
    if(e.target.closest('[contenteditable]')||e.target.closest('.resize-grip')) return;
    dragging=true; ft.setPointerCapture(e.pointerId); ft.classList.add('grabbing');
    const r=panel.getBoundingClientRect();
    const fr=ft.getBoundingClientRect();
    ox=(fr.left+fr.width/2)-e.clientX;
    oy=(fr.top+fr.height/2)-e.clientY;
    e.preventDefault(); e.stopPropagation();
  };
  const onMove=e=>{
    if(!dragging) return;
    const r=panel.getBoundingClientRect();
    const x=Math.round(Math.max(5,Math.min(95,((e.clientX+ox-r.left)/r.width)*100)));
    const y=Math.round(Math.max(5,Math.min(95,((e.clientY+oy-r.top)/r.height)*100)));
    entry[device==='mob'?'posMobile':'pos']={x,y};
    ft.style.left=x+'%'; ft.style.top=y+'%';
    ft.style.setProperty('--fp-x',x+'%'); ft.style.setProperty('--fp-y',y+'%');
    markDirty();
  };
  const onUp=()=>{ dragging=false; ft.classList.remove('grabbing'); };
  ft._repo={onDown,onMove,onUp};
  ft.addEventListener('pointerdown',onDown);
  ft.addEventListener('pointermove',onMove);
  ft.addEventListener('pointerup',onUp);
  ft.addEventListener('pointercancel',onUp);
}
function exitCardRepo(panel){
  panel.classList.remove('card-repo');
  const ft=panel.querySelector('.ftext');
  const dirs=panel.querySelector('.drag-dirs');
  if(dirs) dirs.classList.remove('show');
  if(ft._repo){
    ft.removeEventListener('pointerdown',ft._repo.onDown);
    ft.removeEventListener('pointermove',ft._repo.onMove);
    ft.removeEventListener('pointerup',ft._repo.onUp);
    ft.removeEventListener('pointercancel',ft._repo.onUp);
    delete ft._repo;
  }
  hint(''); toast('Card repositioned — hit Save to keep it');
  panel._syncProps?.();
}
function applyFocalPos(panel, entry){
  const fimg=panel.querySelector('.fimg');
  const dot=panel.querySelector('.focal-dot');
  if(!fimg) return;
  const fkey=device==='mob'?'focalMobile':'focal';
  const f=entry[fkey]||{x:50,y:50};
  fimg.style.setProperty('--fi-x',f.x+'%');
  fimg.style.setProperty('--fi-y',f.y+'%');
  fimg.style.backgroundPosition=f.x+'% '+f.y+'%';
  if(dot){ dot.style.left=f.x+'%'; dot.style.top=f.y+'%'; }
}
function enterReframe(panel, entry){
  panel.classList.add('reframing');
  applyFocalPos(panel, entry);
  hint('Drag the photo to pan · tap Done when happy');
}
function exitReframe(panel){
  panel.classList.remove('reframing');
  hint('');
  toast('Frame saved — hit Save to keep it');
}
function makeImgDraggable(panel, entry){
  const fimg=panel.querySelector('.fimg');
  const dot=panel.querySelector('.focal-dot');
  if(!fimg) return;
  let dragging=false, startX, startY, startFx, startFy;
  fimg.addEventListener('pointerdown',e=>{
    if(!panel.classList.contains('reframing')) return;
    const fkey=device==='mob'?'focalMobile':'focal';
    const f=entry[fkey]||{x:50,y:50};
    startX=e.clientX; startY=e.clientY;
    startFx=f.x; startFy=f.y;
    dragging=true;
    fimg.setPointerCapture(e.pointerId);
    fimg.classList.add('grabbing');
    e.preventDefault();
  });
  fimg.addEventListener('pointermove',e=>{
    if(!dragging) return;
    const dx=e.clientX-startX, dy=e.clientY-startY;
    // drag right → show left side → decrease x; sensitivity ~0.1% per px
    const x=Math.round(Math.max(0,Math.min(100,startFx-dx*0.1)));
    const y=Math.round(Math.max(0,Math.min(100,startFy-dy*0.1)));
    const fkey=device==='mob'?'focalMobile':'focal';
    entry[fkey]={x,y};
    fimg.style.backgroundPosition=x+'% '+y+'%';
    if(dot){ dot.style.left=x+'%'; dot.style.top=y+'%'; }
    markDirty();
  });
  const end=()=>{ dragging=false; fimg.classList.remove('grabbing'); };
  fimg.addEventListener('pointerup',end);
  fimg.addEventListener('pointercancel',end);
}

function buildFeature(c, entry, idx){
  const url=imgUrl(entry);
  const bg = url ? `background-image:url('${url}')` : `background:linear-gradient(${130+idx*30}deg,${c.c1},${c.c2})`;
  const panel=el('div','feature placing');
  const fimgStyle = bg + (url ? `;--fi-x:${entry.focal?.x??50}%;--fi-y:${entry.focal?.y??50}%;--fi-xm:${entry.focalMobile?.x??entry.focal?.x??50}%;--fi-ym:${entry.focalMobile?.y??entry.focal?.y??50}%` : '');
  panel.innerHTML=`
    <div class="fimg" style="${fimgStyle}"><span class="veil"></span></div>
    <div class="focal-dot"></div>
    <div class="reframe-bar">
      <div>
        <div class="rf-hint">↕↔ Drag photo to reframe</div>
        <div class="rf-sub">Dragging pans the image inside its frame</div>
      </div>
      <button class="ph-btn rfDone">✓ Done</button>
    </div>
    <div class="repo-bar">
      <div>
        <div class="rf-hint">✥ Drag card to reposition</div>
        <div class="rf-sub">Moves the glass card on this photo only</div>
      </div>
      <button class="ph-btn repoDone">✓ Done</button>
    </div>
    <div class="ftext">
      <div class="drag-grip" title="Drag to reposition card">⠿</div>
      <div class="drag-coord"></div>
      <div class="crn crn-tl" data-xd="-1" data-yd="-1"></div>
      <div class="crn crn-tr" data-xd="1"  data-yd="-1"></div>
      <div class="crn crn-bl" data-xd="-1" data-yd="1"></div>
      <div class="crn crn-br" data-xd="1"  data-yd="1"></div>
      <div class="resize-coord"></div>
      <div class="card-hidden-badge">Card hidden on site</div>
      <div class="eyebrow ft-eyebrow"></div>
      <h3 class="ft-h"></h3>
      <p class="ft-p"></p>
    </div>
    <div class="drag-dirs">
      <div class="da da-n">↑</div>
      <div class="da da-s">↓</div>
      <div class="da da-w">←</div>
      <div class="da da-e">→</div>
    </div>
    <div class="ph-bar">
      <div class="ph-row">
        <span class="ph-label">${device==='mob'?'📱':'🖥'} ${idx+1}</span>
        <div class="ph-btns">
          <button class="ph-btn" data-a="adjust">🖼 Adjust</button>
          <button class="ph-btn" data-a="moveCard">✥ Move</button>
          <button class="ph-btn" data-a="toggleCard">🚫 Hide</button>
          <button class="ph-btn" data-a="toggleEy">🚫 Eyebrow</button>
          <button class="ph-btn" data-a="toggleTx">🚫 Body</button>
          <button class="ph-btn" data-a="up">↑</button>
          <button class="ph-btn" data-a="down">↓</button>
          <button class="ph-btn" data-a="replace">🔄 Replace</button>
          <button class="ph-btn" data-a="link">🔗 Link</button>
          <button class="ph-btn del" data-a="del">🗑</button>
        </div>
      </div>
      <div class="card-props">
        <label class="cp-label">W <input class="cp-w" type="number" min="1" max="100" step="1" placeholder="auto">%</label>
        <label class="cp-label">H <input class="cp-h" type="number" min="1" max="2000" step="1" placeholder="auto">px</label>
        <div class="cp-div"></div>
        <label class="cp-label">X <input class="cp-x" type="number" min="0" max="100" step="1">%</label>
        <label class="cp-label">Y <input class="cp-y" type="number" min="0" max="100" step="1">%</label>
        <div class="cp-div"></div>
        <button class="ph-btn" data-a="resetSize" style="padding:.2rem .4rem;font-size:.46rem">↺ auto</button>
      </div>
    </div>`;
  // editable eyebrow / heading / description
  const defaultEy=`Look ${String(idx+1).padStart(2,'0')} · ${c.tag}`;
  const ey=panel.querySelector('.ft-eyebrow');
  ey.textContent = entry.eyebrow || defaultEy;
  ey.setAttribute('data-ed',''); ey.contentEditable='true'; ey.spellcheck=false;
  ey.addEventListener('focus',()=>hint('Eyebrow label · clear to reset to "Look 01 · Tag"'));
  ey.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); ey.blur(); } });
  ey.addEventListener('input',()=>{ entry.eyebrow=ey.textContent.trim(); markDirty(); });
  ey.addEventListener('blur',()=>{ entry.eyebrow=ey.textContent.trim(); if(!entry.eyebrow) ey.textContent=defaultEy; hint(''); });

  const h=panel.querySelector('.ft-h'), p=panel.querySelector('.ft-p');
  h.textContent = entry.title || c.name;
  bindText(h, entry, 'title', {hint:'Heading — blank uses the collection name'});
  p.textContent = entry.text || '';
  bindText(p, entry, 'text', {multiline:true, hint:'Short description under the heading'});
  // tools
  const ci=C.collections.indexOf(c), ii=c.images.indexOf(entry);
  panel.querySelector('[data-a="replace"]').addEventListener('click',ev=>{ ev.stopPropagation(); pickPhoto(ci,ii); });
  { const delBtn=panel.querySelector('[data-a="del"]'); let delTimer;
    delBtn.addEventListener('click',ev=>{ ev.stopPropagation();
      if(delBtn.dataset.confirming){ clearTimeout(delTimer); delete delBtn.dataset.confirming; delBtn.textContent='🗑'; removePhoto(ci,ii); }
      else{ delBtn.dataset.confirming='1'; delBtn.textContent='Sure?'; delTimer=setTimeout(()=>{ delete delBtn.dataset.confirming; delBtn.textContent='🗑'; },2500); }
    }); }
  panel.querySelector('[data-a="up"]').addEventListener('click',ev=>{ ev.stopPropagation(); move(ci,ii,-1); });
  panel.querySelector('[data-a="down"]').addEventListener('click',ev=>{ ev.stopPropagation(); move(ci,ii,1); });
  panel.querySelector('[data-a="link"]').addEventListener('click',ev=>{ ev.stopPropagation();
    const v=prompt('Tap-through link for this photo (WhatsApp / Instagram / catalogue). Blank = no link:', entry.link||'');
    if(v!==null){ entry.link=v.trim(); markDirty(); toast(entry.link?'Link set ✓':'Link cleared'); }
  });
  panel.querySelector('[data-a="adjust"]').addEventListener('click',ev=>{ ev.stopPropagation(); enterReframe(panel, entry); });
  panel.querySelector('.rfDone').addEventListener('click',ev=>{ ev.stopPropagation(); exitReframe(panel); });
  panel.querySelector('[data-a="moveCard"]').addEventListener('click',ev=>{ ev.stopPropagation(); enterCardRepo(panel, entry); });
  panel.querySelector('.repoDone').addEventListener('click',ev=>{ ev.stopPropagation(); exitCardRepo(panel); });
  panel.querySelector('[data-a="toggleCard"]').addEventListener('click',ev=>{
    ev.stopPropagation();
    entry.showCard = entry.showCard === false ? true : false;
    applyCardVisibility(panel, entry);
    markDirty();
    toast(entry.showCard === false ? 'Card hidden on live site' : 'Card visible on live site');
  });
  panel.querySelector('[data-a="toggleEy"]').addEventListener('click',ev=>{
    ev.stopPropagation();
    entry.showEyebrow = entry.showEyebrow === false ? true : false;
    applyTextVisibility(panel, entry); markDirty();
    toast(entry.showEyebrow === false ? 'Eyebrow hidden' : 'Eyebrow visible');
  });
  panel.querySelector('[data-a="toggleTx"]').addEventListener('click',ev=>{
    ev.stopPropagation();
    entry.showText = entry.showText === false ? true : false;
    applyTextVisibility(panel, entry); markDirty();
    toast(entry.showText === false ? 'Body text hidden' : 'Body text visible');
  });
  panel.querySelector('[data-a="resetSize"]').addEventListener('click',ev=>{ ev.stopPropagation();
    const mob=device==='mob';
    if(mob){entry.cardWm=null;entry.cardHm=null;}else{entry.cardW=null;entry.cardH=null;}
    applyFtextSize(panel,entry); panel._syncProps?.(); markDirty(); toast('Card size reset to auto');
  });
  makeFtextDraggable(panel, entry);
  makeImgDraggable(panel, entry);
  makeFtextResizable(panel, entry);
  setupCardProps(panel, entry);
  setTimeout(()=>{ applyFtextPos(panel, entry); applyFtextSize(panel, entry); applyCardVisibility(panel, entry); applyTextVisibility(panel, entry); panel._syncProps?.(); },0);
  return panel;
}

let openId=null;
function openCollection(id){
  openId=id;
  const c=C.collections.find(x=>x.id===id); if(!c) return;
  document.body.classList.add('viewing');
  $('#deviceSeg').style.display='inline-flex';
  const panels=$('#panels'); panels.innerHTML='';
  const sec=el('section','collection active'); sec.id='c-'+id;
  const n=String(C.collections.findIndex(x=>x.id===id)+1).padStart(2,'0');
  sec.innerHTML=`
    <div class="topline">
      <a class="back" id="backBtn">← All collections</a>
      <button class="coll-del" id="collDelBtn">🗑 Delete collection</button>
      <span class="eyebrow">${n} / ${C.collections.length}</span>
    </div>
    <div class="eyebrow" data-ed id="cTag"></div>
    <h2 data-ed id="cName"></h2>
    <p class="lede" data-ed id="cLede"></p>
    <div class="coll-meta">
      <span class="coll-clr">Panel gradient top<input type="color" id="cClr1" value="${c.c1||'#2a2217'}"></span>
      <span class="coll-clr">Bottom<input type="color" id="cClr2" value="${c.c2||'#0d0907'}"></span>
    </div>
    <div class="coll-cta-row">
      <label class="coll-cta-lbl">Catalogue button label</label>
      <input class="coll-cta-inp" id="cCtaLabel" type="text" placeholder="Check Catalogue" value="${c.catalogueCta||''}">
      <label class="coll-cta-lbl" style="margin-top:.5rem">Catalogue URL <span style="opacity:.45">(leave blank to use global Instagram link)</span></label>
      <input class="coll-cta-inp" id="cCtaUrl" type="url" placeholder="https://…" value="${c.catalogueUrl||''}">
    </div>
    <div class="showcase-stack studio-stack" id="stack"></div>`;
  panels.appendChild(sec);
  bindText(sec.querySelector('#cTag'),  c,'tag');
  bindText(sec.querySelector('#cName'), c,'name',{hint:'Collection name — shown on the tile and as the heading'});
  { let was=c.name; sec.querySelector('#cName').addEventListener('blur',()=>{ varietyRenamed(was,c.name); was=c.name; }); }
  bindText(sec.querySelector('#cLede'), c,'lede',{multiline:true});
  sec.querySelector('#backBtn').addEventListener('click',closeCollection);

  // gradient colour pickers
  const clr1=sec.querySelector('#cClr1'), clr2=sec.querySelector('#cClr2');
  clr1.addEventListener('input',()=>{ c.c1=clr1.value; markDirty(); });
  clr2.addEventListener('input',()=>{ c.c2=clr2.value; markDirty(); });

  // per-collection catalogue CTA
  const ctaLabel=sec.querySelector('#cCtaLabel'), ctaUrl=sec.querySelector('#cCtaUrl');
  ctaLabel.addEventListener('input',()=>{ c.catalogueCta=ctaLabel.value.trim(); markDirty(); });
  ctaUrl.addEventListener('input',()=>{ c.catalogueUrl=ctaUrl.value.trim(); markDirty(); });

  // delete (two-tap confirm)
  const delBtn=sec.querySelector('#collDelBtn'); let delTimer;
  delBtn.addEventListener('click',()=>{
    if(delBtn.dataset.confirm){
      clearTimeout(delTimer);
      C.collections=C.collections.filter(x=>x.id!==id);
      markDirty(); closeCollection(); renderGrid();
      toast('Collection deleted');
    } else {
      delBtn.dataset.confirm='1'; delBtn.textContent='Tap again to confirm delete';
      delTimer=setTimeout(()=>{ delete delBtn.dataset.confirm; delBtn.textContent='🗑 Delete collection'; },2500);
    }
  });

  const stack=sec.querySelector('#stack');
  stack.classList.toggle('mob', device==='mob');
  (c.images||[]).forEach((entry,idx)=> stack.appendChild(buildFeature(c, entry, idx)) );
  const add=el('div','add-feature','<span class="plus">+</span><span>Add photo</span>');
  add.addEventListener('click',()=>pickPhoto(C.collections.indexOf(c), null));
  stack.appendChild(add);
  window.scrollTo(0,0);
}
function closeCollection(){
  openId=null; document.body.classList.remove('viewing');
  $('#deviceSeg').style.display='none';
  $('#panels').innerHTML='';
  window.scrollTo(0,0);
}

/* device toggle */
$('#deviceSeg').addEventListener('click',e=>{
  const b=e.target.closest('[data-dev]'); if(!b) return;
  device=b.dataset.dev;
  $('#deviceSeg').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
  if(openId) openCollection(openId);
});
