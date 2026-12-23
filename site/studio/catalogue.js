/* Studio. The catalogue: its words, each variety’s Instagram page, and the varieties with their photos. */
$('#jumpLinksBtn').addEventListener('click',()=>{
  document.getElementById('linkTreeEdit').scrollIntoView({behavior:'smooth',block:'start'});
});

/* ── Link-in-bio page editor ───────────────────────────────── */
// A variety's Instagram page is kept under its name, so it moves along when the name changes, unless another
// variety still goes by the old one
const varietyKey=n=>KJTypes.plain(n)||String(n).toLowerCase();
async function varietyRenamed(was,now){
  const I=C.linkTree&&C.linkTree.insta, a=varietyKey(was), b=varietyKey(now); if(a===b||!window.KJTypes) return;
  if(I&&I[a]&&!I[b]&&!KJTypes.join(C,await feedOnce()).all.some(t=>t.key===a)){ I[b]=I[a]; delete I[a]; markDirty(); }
  renderInsta();
}
// one box per variety, whichever place the variety comes from
async function renderInsta(){
  const box=$('#igList'); if(!box||!window.KJTypes) return; const F=await feedOnce(), L=C.linkTree, all=KJTypes.join(C,F).all; if(!L.insta||typeof L.insta!=='object') L.insta={};
  if(box.contains(document.activeElement)) return;
  box.innerHTML=''; all.forEach((t,i)=>{
    const row=el('div','ig-row'), l=el('label',null,esc(t.name)+' <small>'+t.pieces.length+(t.pieces.length===1?' photo':' photos')+'</small>'), inp=el('input'), a=el('a',null,'Open'); inp.type='text'; inp.id='ig'+i; l.htmlFor=inp.id; inp.value=L.insta[t.key]||''; inp.placeholder=(!L.insta[t.key]&&KJTypes.handle(t.insta))||'@page.name'; inp.autocapitalize='off'; inp.spellcheck=false; a.target='_blank'; a.rel='noopener';
    const show=()=>{ const u=KJTypes.insta(inp.value), bad=inp.value.trim()&&!u; a.style.visibility=u?'visible':'hidden'; if(u) a.href=u; inp.setAttribute('aria-invalid',bad?'true':'false'); inp.style.borderColor=bad?'#f0a878':''; };
    inp.addEventListener('input',()=>{ const v=inp.value.trim(); if(v) L.insta[t.key]=v; else delete L.insta[t.key]; markDirty(); show(); }); show(); row.append(l,inp,a); box.append(row);
  });
  if(!all.length) box.innerHTML='<p class="vs-note">Add a variety below first.</p>';
}
function renderLinkTree(){
  const list=$('#linkTreeList'); if(!list) return;
  if(!C.linkTree) C.linkTree={links:[]};
  const links=C.linkTree.links=C.linkTree.links||[];
  if(C.linkTree.sub==='Pick a type to see the designs. Save the ones you like and send them to us together.') C.linkTree.sub=DEFAULTS.linkTree.sub;   // an earlier default that a save had kept
  bindInput('ltTitle',C.linkTree,'title'); bindInput('ltSub',C.linkTree,'sub'); bindInput('ltSamples',C.linkTree,'samples'); renderInsta();
  list.innerHTML='';
  if(!links.length){
    list.innerHTML='<p style="text-align:center;color:rgba(243,234,215,.35);font-size:.75rem;padding:1.8rem 0">Nothing here yet. Press + Add a type to start.</p>';
    return;
  }
  links.forEach((lnk,idx)=>{
    // upgrade older single-image saves in place
    if(!lnk.images){ lnk.images=lnk.image?[lnk.image]:[]; delete lnk.image; }
    const row=el('div','lt-row');
    const thumbsHtml = lnk.images.map((img,ii)=>`
      <div class="lt-thumb" data-ii="${ii}" title="Photo ${ii+1}">
        <img src="${esc(img)}" alt="">
        <span class="lt-thumb-x" title="Remove photo">✕</span>
      </div>`).join('')
      + `<div class="lt-thumb lt-thumb-add" title="Add a photo"><span class="lt-thumb-cam">+</span></div>`;
    row.innerHTML=`
      <div class="lt-thumbs">${thumbsHtml}</div>
      <div class="lt-row-inputs">
        <input type="text" placeholder="Label — e.g. Bridal Collection" class="lt-label-inp" value="${esc(lnk.label||'')}">
        <input type="url" placeholder="https://…" class="lt-url-inp" value="${esc(lnk.url||'')}">
      </div>
      <div class="lt-row-acts">
        <button class="lt-up" title="Move up"${idx===0?' disabled':''}>↑</button>
        <button class="lt-down" title="Move down"${idx===links.length-1?' disabled':''}>↓</button>
        <button class="lt-del" title="Delete">✕</button>
      </div>`;
    { const inp=row.querySelector('.lt-label-inp'); let was=lnk.label||''; inp.addEventListener('input',e=>{ lnk.label=e.target.value; markDirty(); }); inp.addEventListener('change',()=>{ varietyRenamed(was,lnk.label); was=lnk.label; }); }
    row.querySelector('.lt-url-inp').addEventListener('input',e=>{ lnk.url=e.target.value.trim(); markDirty(); });
    row.querySelector('.lt-up').addEventListener('click',()=>{ if(idx>0){ [links[idx-1],links[idx]]=[links[idx],links[idx-1]]; markDirty(); renderLinkTree(); } });
    row.querySelector('.lt-down').addEventListener('click',()=>{ if(idx<links.length-1){ [links[idx+1],links[idx]]=[links[idx],links[idx+1]]; markDirty(); renderLinkTree(); } });
    row.querySelector('.lt-del').addEventListener('click',()=>{ links.splice(idx,1); markDirty(); renderLinkTree(); });
    row.querySelectorAll('.lt-thumb-x').forEach(x=>{
      x.addEventListener('click',ev=>{
        ev.stopPropagation();
        const ii=Number(x.closest('.lt-thumb').dataset.ii);
        lnk.images.splice(ii,1); markDirty(); renderLinkTree();
      });
    });
    row.querySelector('.lt-thumb-add').addEventListener('click',()=>{
      pickImageFor(url=>{ lnk.images.push(url); markDirty(); renderLinkTree(); }, 'linktree', 0.85);
    });
    list.appendChild(row);
  });
}
$('#addLinkBtn').addEventListener('click',()=>{
  if(!C.linkTree) C.linkTree={links:[]};
  C.linkTree.links.push({id:'lt-'+Date.now(), label:'New Link', url:'', images:[]});
  markDirty(); renderLinkTree();
  setTimeout(()=>{
    const inps=document.querySelectorAll('#linkTreeList .lt-label-inp');
    inps[inps.length-1]?.focus();
  },50);
});
$('#copyLinkBtn').addEventListener('click',async()=>{
  try{ await navigator.clipboard.writeText('https://kamaljewellers.shop/catalogue'); toast('Link copied — paste it in your Instagram bio'); }
  catch(e){ toast('Could not copy — long-press the link above instead'); }
});
