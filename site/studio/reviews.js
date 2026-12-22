/* Studio. Customer reviews on the trade page. */
/* ── Reviews ────────────────────────────────────────────────── */
function renderReviews(){
  const field=$('#reviewField'); field.innerHTML='';
  (C.reviews||[]).forEach((r,i)=>{
    const d=el('div','gcard');
    d.innerHTML=`<div class="stars">★ ★ ★ ★ ★</div><p class="rv-t"></p><div class="who rv-w"></div>
      <button class="mini-ed danger rv-del">✕ Remove</button>`;
    bindText(d.querySelector('.rv-t'), r,'t',{multiline:true});
    bindText(d.querySelector('.rv-w'), r,'w');
    d.querySelector('.rv-del').addEventListener('click',()=>{ C.reviews.splice(i,1); markDirty(); renderReviews(); });
    field.appendChild(d);
  });
}
$('#addReview').addEventListener('click',()=>{ C.reviews=C.reviews||[]; C.reviews.push({t:'A lovely new review…',w:'Verified Customer'}); markDirty(); renderReviews(); });

$('#addCollectionBtn').addEventListener('click',()=>{
  const id='coll-'+Date.now();
  const n=C.collections.length+1;
  C.collections.push({
    id, name:'New Collection '+n, tag:'Your tagline here',
    desc:'', lede:'New collection description.',
    c1:'#2a2217', c2:'#0d0907', images:[]
  });
  normalizePhotos(); markDirty(); renderGrid();
  openCollection(id);
});
