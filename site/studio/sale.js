/* Studio. The flash sale: items, photos, prices, stock. */
/* ── Sale editor (Shopify-style SKU cards) ──────────────────── */
const saleOpen=new Set(); // ids of expanded cards (preserved across re-render)
// Suggest the categories already in use, so "Earrings" doesn't also turn up as "earring" and "Ear rings".
function saleCatList(){
  let dl=document.getElementById('saleCats');
  if(!dl){ dl=el('datalist'); dl.id='saleCats'; document.body.appendChild(dl); }
  const cats=[...new Set((C.saleItems||[]).map(i=>(i.category||'').trim()).filter(Boolean))].sort();
  dl.innerHTML=cats.map(c=>`<option value="${esc(c)}"></option>`).join('');
}
function salePrice(it){ return Math.round((it.originalPrice||0)*(1-(it.discountPct||0)/100)); }
function renderSale(){
  const list=$('#saleItemList'); if(!list) return;
  C.saleItems=C.saleItems||[];
  list.innerHTML='';
  if(!C.saleItems.length){
    list.innerHTML='<p style="text-align:center;color:rgba(243,234,215,.35);font-size:.75rem;padding:1.8rem 0">No sale items yet — click + Add sale item to get started.</p>';
    return;
  }
  C.saleItems.forEach((item,idx)=> list.appendChild(buildSaleCard(item,idx)) );
}
function buildSaleCard(item, idx){
  const sp=salePrice(item);
  const cover=item.images&&item.images[0];
  const open=saleOpen.has(item.id);
  const card=el('div','si-card'+(open?' open':''));
  card.innerHTML=`
    <div class="si-head">
      <div class="si-head-thumb">${cover?`<img src="${esc(cover)}" alt="">`:'<span>no<br>image</span>'}</div>
      <div class="si-head-info">
        <div class="si-head-name">${esc(item.name||'Untitled item')}</div>
        <div class="si-head-meta">
          ${item.discountPct?`<span class="si-tag-off">−${item.discountPct}%</span>`:''}
          <span>₹${sp.toLocaleString('en-IN')}</span>
          <span class="si-head-stock${item.stock<=0?' out':(item.stock<=3?' low':'')}">${item.stock<=0?'Sold out':item.stock+' in stock'}</span>
          ${item.active?'':'<span class="si-head-hidden">Hidden</span>'}
        </div>
      </div>
      <div class="si-reorder">
        <button class="si-mv si-mv-up" title="Move up"${idx===0?' disabled':''}>↑</button>
        <button class="si-mv si-mv-down" title="Move down"${idx===C.saleItems.length-1?' disabled':''}>↓</button>
      </div>
      <button class="si-expand" title="Expand / collapse">${open?'▲':'▼'}</button>
    </div>
    <div class="si-body">
      <!-- Images -->
      <div class="si-section">
        <div class="si-sec-lbl">Images <small>· first is the cover · use ◀ ▶ to reorder, ★ to make cover</small></div>
        <div class="si-gallery"></div>
      </div>
      <!-- Core fields -->
      <div class="si-grid">
        <label class="si-field"><span>Name</span><input class="si-name" value="${esc(item.name||'')}" placeholder="Bangle Set No. 4"></label>
        <label class="si-field"><span>SKU / code <small>(optional)</small></span><input class="si-sku" value="${esc(item.sku||'')}" placeholder="KJ-BNG-004"></label>
        <label class="si-field si-span2"><span>Category <small>(optional · becomes a filter on the sale page)</small></span><input class="si-cat" value="${esc(item.category||'')}" placeholder="Necklace sets" list="saleCats"></label>
        <label class="si-field si-span2"><span>Short tagline</span><input class="si-note" value="${esc(item.note||'')}" placeholder="Shown under the name"></label>
        <label class="si-field si-span2"><span>Description</span><textarea class="si-desc" rows="3" placeholder="Tell the story of this piece…">${esc(item.description||'')}</textarea></label>
        <label class="si-field"><span>Original price ₹</span><input class="si-inp" type="number" min="0" step="50" value="${item.originalPrice||0}" data-f="originalPrice"></label>
        <label class="si-field"><span>Discount %</span><input class="si-inp" type="number" min="0" max="99" step="5" value="${item.discountPct||0}" data-f="discountPct"></label>
      </div>
      <div class="si-price-line">Sale price: <b>₹${sp.toLocaleString('en-IN')}</b>${item.discountPct?` <span class="si-strike">₹${(item.originalPrice||0).toLocaleString('en-IN')}</span>`:''}</div>
      <div class="si-row2">
        <span class="si-sec-lbl" style="margin:0">Stock</span>
        <div class="si-stock-ctrl">
          <button class="si-stock-btn si-dec" title="Mark 1 sold">−</button>
          <span class="si-stock-n">${item.stock??0}</span>
          <button class="si-stock-btn si-inc" title="Add 1 to stock">+</button>
        </div>
        <label class="si-active"><input type="checkbox" class="si-toggle" ${item.active?'checked':''}> Show on live site</label>
      </div>
      <!-- Product details / specs -->
      <div class="si-section">
        <div class="si-sec-lbl">Product details <small>· e.g. Material → 22k gold-plated</small></div>
        <div class="si-detail-rows"></div>
        <button class="mini-ed si-add-detail">+ Add detail</button>
      </div>
      <!-- Reviews -->
      <div class="si-section">
        <div class="si-sec-lbl">Customer reviews <small>· shown under this product's page</small></div>
        <div class="si-review-rows"></div>
        <button class="mini-ed si-add-review">+ Add review</button>
      </div>
      <div class="si-footer">
        <a class="mini-ed si-view" href="product.html?id=${encodeURIComponent(item.id)}" target="_blank">View product page ↗</a>
        <button class="si-del" title="Delete item">🗑 Delete item</button>
      </div>
    </div>`;

  /* expand / collapse */
  const toggleOpen=()=>{
    if(saleOpen.has(item.id)) saleOpen.delete(item.id); else saleOpen.add(item.id);
    card.classList.toggle('open');
    card.querySelector('.si-expand').textContent = card.classList.contains('open')?'▲':'▼';
  };
  card.querySelector('.si-head').addEventListener('click',e=>{ if(e.target.closest('a,button')&&!e.target.closest('.si-expand')) return; toggleOpen(); });

  /* reorder this item within the list */
  card.querySelector('.si-mv-up').addEventListener('click',ev=>{ ev.stopPropagation(); const i=C.saleItems.indexOf(item); if(i>0){ [C.saleItems[i-1],C.saleItems[i]]=[C.saleItems[i],C.saleItems[i-1]]; markDirty(); renderSale(); } });
  card.querySelector('.si-mv-down').addEventListener('click',ev=>{ ev.stopPropagation(); const i=C.saleItems.indexOf(item); if(i<C.saleItems.length-1){ [C.saleItems[i+1],C.saleItems[i]]=[C.saleItems[i],C.saleItems[i+1]]; markDirty(); renderSale(); } });

  /* ---- gallery ---- */
  const gal=card.querySelector('.si-gallery');
  const renderGallery=()=>{
    gal.innerHTML='';
    const imgs=item.images||[];
    imgs.forEach((url,i)=>{
      const tile=el('div','si-img-tile'+(i===0?' cover':''));
      tile.innerHTML=`<img src="${esc(url)}" alt="">
        ${i===0?'<span class="si-cover-badge">Cover</span>':'<button class="si-mk-cover" title="Make cover">★</button>'}
        <button class="si-img-x" title="Remove">×</button>
        <div class="si-img-move">
          <button class="si-img-l" title="Move left"${i===0?' disabled':''}>◀</button>
          <button class="si-img-r" title="Move right"${i===imgs.length-1?' disabled':''}>▶</button>
        </div>`;
      tile.querySelector('.si-img-x').addEventListener('click',ev=>{ ev.stopPropagation(); item.images.splice(i,1); markDirty(); renderGallery(); refreshHead(); });
      const mk=tile.querySelector('.si-mk-cover');
      if(mk) mk.addEventListener('click',ev=>{ ev.stopPropagation(); const [m]=item.images.splice(i,1); item.images.unshift(m); markDirty(); renderGallery(); refreshHead(); });
      tile.querySelector('.si-img-l').addEventListener('click',ev=>{ ev.stopPropagation(); if(i>0){ [item.images[i-1],item.images[i]]=[item.images[i],item.images[i-1]]; markDirty(); renderGallery(); refreshHead(); } });
      tile.querySelector('.si-img-r').addEventListener('click',ev=>{ ev.stopPropagation(); if(i<item.images.length-1){ [item.images[i+1],item.images[i]]=[item.images[i],item.images[i+1]]; markDirty(); renderGallery(); refreshHead(); } });
      gal.appendChild(tile);
    });
    const add=el('button','si-img-add','+ Add image');
    add.addEventListener('click',()=> pickImageFor(url=>{ item.images=item.images||[]; item.images.push(url); markDirty(); renderGallery(); refreshHead(); }, 'sale', 0.8));
    gal.appendChild(add);
  };
  renderGallery();

  /* refresh collapsed header summary */
  const refreshHead=()=>{
    const c2=item.images&&item.images[0];
    card.querySelector('.si-head-thumb').innerHTML=c2?`<img src="${esc(c2)}" alt="">`:'<span>no<br>image</span>';
    card.querySelector('.si-head-name').textContent=item.name||'Untitled item';
    const sp2=salePrice(item);
    card.querySelector('.si-head-meta').innerHTML=
      `${item.discountPct?`<span class="si-tag-off">−${item.discountPct}%</span>`:''}`+
      `<span>₹${sp2.toLocaleString('en-IN')}</span>`+
      `<span class="si-head-stock${item.stock<=0?' out':(item.stock<=3?' low':'')}">${item.stock<=0?'Sold out':item.stock+' in stock'}</span>`+
      `${item.active?'':'<span class="si-head-hidden">Hidden</span>'}`;
    const pl=card.querySelector('.si-price-line');
    pl.innerHTML=`Sale price: <b>₹${sp2.toLocaleString('en-IN')}</b>${item.discountPct?` <span class="si-strike">₹${(item.originalPrice||0).toLocaleString('en-IN')}</span>`:''}`;
  };

  /* ---- text fields ---- */
  card.querySelector('.si-name').addEventListener('input',e=>{ item.name=e.target.value; markDirty(); refreshHead(); });
  card.querySelector('.si-sku').addEventListener('input',e=>{ item.sku=e.target.value; markDirty(); });
  card.querySelector('.si-cat').addEventListener('input',e=>{ item.category=e.target.value; markDirty(); });
  card.querySelector('.si-cat').addEventListener('focus',()=>saleCatList());
  card.querySelector('.si-note').addEventListener('input',e=>{ item.note=e.target.value; markDirty(); });
  card.querySelector('.si-desc').addEventListener('input',e=>{ item.description=e.target.value; markDirty(); });
  card.querySelectorAll('.si-inp[data-f]').forEach(inp=>{
    inp.addEventListener('input',()=>{ item[inp.dataset.f]=Number(inp.value)||0; markDirty(); refreshHead(); });
  });

  /* ---- stock ---- */
  const stockN=card.querySelector('.si-stock-n');
  card.querySelector('.si-dec').addEventListener('click',()=>{ item.stock=Math.max(0,(item.stock||0)-1); stockN.textContent=item.stock; markDirty(); refreshHead(); });
  card.querySelector('.si-inc').addEventListener('click',()=>{ item.stock=(item.stock||0)+1; stockN.textContent=item.stock; markDirty(); refreshHead(); });
  card.querySelector('.si-toggle').addEventListener('change',e=>{ item.active=e.target.checked; markDirty(); refreshHead(); });

  /* ---- details ---- */
  const drows=card.querySelector('.si-detail-rows');
  const renderDetails=()=>{
    drows.innerHTML='';
    (item.details||[]).forEach((d,i)=>{
      const row=el('div','si-detail-row');
      row.innerHTML=`<input class="dl" value="${esc(d.label||'')}" placeholder="Label (Material)">
        <input class="dv" value="${esc(d.value||'')}" placeholder="Value (22k gold-plated)">
        <button class="si-row-x" title="Remove">×</button>`;
      row.querySelector('.dl').addEventListener('input',e=>{ d.label=e.target.value; markDirty(); });
      row.querySelector('.dv').addEventListener('input',e=>{ d.value=e.target.value; markDirty(); });
      row.querySelector('.si-row-x').addEventListener('click',()=>{ item.details.splice(i,1); markDirty(); renderDetails(); });
      drows.appendChild(row);
    });
  };
  renderDetails();
  card.querySelector('.si-add-detail').addEventListener('click',()=>{ item.details=item.details||[]; item.details.push({label:'',value:''}); markDirty(); renderDetails(); });

  /* ---- reviews ---- */
  const rrows=card.querySelector('.si-review-rows');
  const renderReviewRows=()=>{
    rrows.innerHTML='';
    (item.reviews||[]).forEach((r,i)=>{
      const row=el('div','si-review-row');
      row.innerHTML=`
        <div class="si-rev-top">
          <input class="rn" value="${esc(r.name||'')}" placeholder="Customer name">
          <select class="rr">${[5,4,3,2,1].map(n=>`<option value="${n}" ${Number(r.rating)===n?'selected':''}>${'★'.repeat(n)}</option>`).join('')}</select>
          <button class="si-row-x" title="Remove">×</button>
        </div>
        <textarea class="rt" rows="2" placeholder="What they said…">${esc(r.text||'')}</textarea>`;
      row.querySelector('.rn').addEventListener('input',e=>{ r.name=e.target.value; markDirty(); });
      row.querySelector('.rr').addEventListener('change',e=>{ r.rating=Number(e.target.value); markDirty(); });
      row.querySelector('.rt').addEventListener('input',e=>{ r.text=e.target.value; markDirty(); });
      row.querySelector('.si-row-x').addEventListener('click',()=>{ item.reviews.splice(i,1); markDirty(); renderReviewRows(); });
      rrows.appendChild(row);
    });
  };
  renderReviewRows();
  card.querySelector('.si-add-review').addEventListener('click',()=>{ item.reviews=item.reviews||[]; item.reviews.push({name:'',rating:5,text:''}); markDirty(); renderReviewRows(); });

  /* ---- delete (two-tap) ---- */
  const delBtn=card.querySelector('.si-del'); let delTimer;
  delBtn.addEventListener('click',()=>{
    if(delBtn.dataset.confirming){ clearTimeout(delTimer); const i=C.saleItems.indexOf(item); if(i>-1)C.saleItems.splice(i,1); saleOpen.delete(item.id); markDirty(); renderSale(); }
    else{ delBtn.dataset.confirming='1'; delBtn.textContent='Tap again to delete'; delTimer=setTimeout(()=>{ delete delBtn.dataset.confirming; delBtn.textContent='🗑 Delete item'; },2500); }
  });

  return card;
}
$('#addSaleItem').addEventListener('click',()=>{
  C.saleItems=C.saleItems||[];
  const it={id:crypto.randomUUID(),name:'New Item',sku:'',category:'',images:[],note:'',description:'',details:[],originalPrice:5000,discountPct:20,stock:5,active:true,reviews:[]};
  C.saleItems.push(it); saleOpen.add(it.id);
  markDirty(); renderSale();
  setTimeout(()=>document.querySelector('.si-card.open')?.scrollIntoView({behavior:'smooth',block:'center'}),50);
});
$('#jumpSaleBtn').addEventListener('click',()=>{
  document.getElementById('saleSecEdit').scrollIntoView({behavior:'smooth',block:'start'});
});
