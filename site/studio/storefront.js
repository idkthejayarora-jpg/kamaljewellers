/* Studio. The shop’s own photos. */
/* ── Store photos editor ────────────────────────────────────── */
function renderStore(){
  const gal=$('#storeGallery'); if(!gal) return;
  C.storeImages=C.storeImages||[];
  gal.innerHTML='';
  C.storeImages.forEach((im,i)=>{
    const fx=im.focal?.x??50, fy=im.focal?.y??22;
    const row=el('div','store-row');
    row.innerHTML=`
      <div class="store-thumb">
        <img src="${esc(im.url)}" alt="" style="object-position:${fx}% ${fy}%">
        <div class="st-btns">
          <div class="st-top">
            <button class="st-mv st-l" title="Move up"${i===0?' disabled':''}>↑</button>
            <button class="st-x" title="Remove">×</button>
          </div>
          <div class="st-bot">
            <button class="st-mv st-r" title="Move down"${i===C.storeImages.length-1?' disabled':''}>↓</button>
            <button class="st-frame" title="Adjust framing">⛶ Frame</button>
          </div>
        </div>
      </div>
      <div class="store-cap-col">
        <label>Caption (optional)</label>
        <input class="store-cap-inp" value="${esc(im.caption||'')}" placeholder="e.g. Our store · Sadar Bazar">
      </div>`;
    row.querySelector('.st-x').addEventListener('click',()=>{ C.storeImages.splice(i,1); markDirty(); renderStore(); });
    row.querySelector('.st-l').addEventListener('click',()=>{ if(i>0){ [C.storeImages[i-1],C.storeImages[i]]=[C.storeImages[i],C.storeImages[i-1]]; markDirty(); renderStore(); } });
    row.querySelector('.st-r').addEventListener('click',()=>{ if(i<C.storeImages.length-1){ [C.storeImages[i+1],C.storeImages[i]]=[C.storeImages[i],C.storeImages[i+1]]; markDirty(); renderStore(); } });
    row.querySelector('.st-frame').addEventListener('click',()=> openStoreFrame(im));
    row.querySelector('.store-cap-inp').addEventListener('input',e=>{ im.caption=e.target.value; markDirty(); });
    gal.appendChild(row);
  });
  const add=el('button','store-add','+ Add photo');
  add.addEventListener('click',()=> pickImageFor(url=>{ C.storeImages.push({url,focal:{x:50,y:22},caption:''}); markDirty(); renderStore(); }, 'store', 0.75));
  gal.appendChild(add);
}
/* Drag-to-frame modal — sets each store photo's focal point (object-position) */
let storeFrameItem=null;
function openStoreFrame(im){
  storeFrameItem=im;
  const ov=$('#storeFrameOv'), img=$('#storeFrameImg');
  img.src=im.url;
  const apply=()=>{ img.style.objectPosition=`${im.focal.x}% ${im.focal.y}%`; };
  apply();
  ov.classList.add('open');
}
(function initStoreFrame(){
  const stage=$('#storeFrameStage'), img=$('#storeFrameImg'), ov=$('#storeFrameOv');
  if(!stage) return;
  let dragging=false, sx, sy, fx0, fy0;
  stage.addEventListener('pointerdown',e=>{
    if(!storeFrameItem) return;
    dragging=true; stage.classList.add('grab'); stage.setPointerCapture(e.pointerId);
    sx=e.clientX; sy=e.clientY; fx0=storeFrameItem.focal.x; fy0=storeFrameItem.focal.y;
    e.preventDefault();
  });
  stage.addEventListener('pointermove',e=>{
    if(!dragging||!storeFrameItem) return;
    const r=stage.getBoundingClientRect();
    // drag right → reveal left of image → decrease x
    const nx=Math.max(0,Math.min(100, fx0 - (e.clientX-sx)/r.width*100));
    const ny=Math.max(0,Math.min(100, fy0 - (e.clientY-sy)/r.height*100));
    storeFrameItem.focal={x:Math.round(nx),y:Math.round(ny)};
    img.style.objectPosition=`${storeFrameItem.focal.x}% ${storeFrameItem.focal.y}%`;
    markDirty();
  });
  const end=()=>{ dragging=false; stage.classList.remove('grab'); };
  stage.addEventListener('pointerup',end);
  stage.addEventListener('pointercancel',end);
  $('#storeFrameReset').addEventListener('click',()=>{ if(storeFrameItem){ storeFrameItem.focal={x:50,y:50}; img.style.objectPosition='50% 50%'; markDirty(); } });
  $('#storeFrameDone').addEventListener('click',()=>{ ov.classList.remove('open'); storeFrameItem=null; renderStore(); });
  ov.addEventListener('click',e=>{ if(e.target===ov){ ov.classList.remove('open'); storeFrameItem=null; renderStore(); } });
})();
