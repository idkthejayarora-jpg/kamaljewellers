/* Studio. Choosing, cropping and uploading photos, for every section. */
/* ── Photos: crop + upload (mirrors admin.html) ─────────────── */
function keyFromUrl(u){ const m=(u||'').match(/\/photos\/(.+)$/); return m?m[1]:null; }
let cropper=null, cropColl=null, cropReplace=null, cropOnDone=null, cropUploadColl='sale';
/* Generic cropper entry point — pick a file, crop, then hand the uploaded URL
   to `onDone(url)`. Used by the sale-item editor (collections use pickPhoto). */
function pickImageFor(onDone, coll='sale', ratio=0.8){
  cropOnDone=onDone; cropUploadColl=coll; cropColl=null; cropReplace=null;
  const inp=el('input'); inp.type='file'; inp.accept='image/*'; inp.style.cssText='position:fixed;left:-9999px';
  document.body.appendChild(inp);
  inp.onchange=()=>{ const f=inp.files[0]; inp.remove(); if(!f) return; openCropper(URL.createObjectURL(f), ratio); };
  inp.click();
}
/* Video can't go through the image cropper, so clips upload straight to R2.
   Kept short on purpose — these are silent teasers, not the actual film. */
async function pickClipFor(onDone, coll='videos'){
  const inp=el('input'); inp.type='file'; inp.accept='video/*';
  inp.style.cssText='position:fixed;left:-9999px';
  document.body.appendChild(inp);
  inp.onchange=async()=>{
    const f=inp.files[0]; inp.remove();
    if(!f) return;
    if(f.size > 8*1024*1024){
      toast('That clip is '+(f.size/1048576).toFixed(1)+'MB — keep previews under 8MB so the page stays fast.');
      return;
    }
    toast('Uploading clip…');
    try{
      const form=new FormData();
      form.append('file', f, f.name || 'clip.mp4');
      form.append('collection', coll);
      const { url } = await api('/photos',{method:'POST',body:form});
      onDone(url);
      toast('Clip added ✓');
    }catch(e){
      toast(/503/.test(e.message) ? 'Video storage off — enable R2 in Cloudflare.' : 'Upload failed: '+e.message);
    }
  };
  inp.click();
}

function pickPhoto(ci, ii){
  cropColl=ci; cropReplace=ii; cropOnDone=null; // ii=null → add new
  const inp=el('input'); inp.type='file'; inp.accept='image/*'; inp.style.cssText='position:fixed;left:-9999px';
  document.body.appendChild(inp);
  inp.onchange=()=>{ const f=inp.files[0]; inp.remove(); if(!f) return; openCropper(URL.createObjectURL(f)); };
  inp.click();
}
function openCropper(src, ratio=0.8){
  if(cropper){ cropper.destroy(); cropper=null; }
  $('#cropOv').classList.add('open');
  const img=$('#cropImg'); img.src=src;
  cropper=new Cropper(img,{viewMode:1,aspectRatio:ratio===0?NaN:ratio,autoCropArea:1,background:false,dragMode:'move'});
  const rstr=String(ratio);
  document.querySelectorAll('.ratio').forEach(x=>x.classList.toggle('on',x.dataset.r===rstr));
}
document.querySelectorAll('.ratio').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.ratio').forEach(x=>x.classList.remove('on')); b.classList.add('on');
  const r=parseFloat(b.dataset.r); cropper.setAspectRatio(r===0?NaN:r);
}));
$('#cropCancel').addEventListener('click',()=>{ $('#cropOv').classList.remove('open'); cropOnDone=null; if(cropper){cropper.destroy();cropper=null;} });
$('#cropUpload').addEventListener('click',async()=>{
  if(!cropper){ toast('Pick a photo first.'); return; }
  const btn=$('#cropUpload'); btn.disabled=true;
  try{
    const canvas=cropper.getCroppedCanvas({maxWidth:1600,maxHeight:2000,imageSmoothingQuality:'high'});
    if(!canvas){ toast('Image still loading — try again.'); return; }
    toast('Uploading…');
    const blob=await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(new Error('Could not process image')),'image/jpeg',0.82));

    // Callback path (sale items etc.) — upload, hand URL back, skip collection logic
    if(cropOnDone){
      const form=new FormData(); form.append('file',blob,'photo.jpg'); form.append('collection',cropUploadColl);
      const { url } = await api('/photos',{method:'POST',body:form});
      const cb=cropOnDone; cropOnDone=null;
      $('#cropOv').classList.remove('open'); if(cropper){cropper.destroy();cropper=null;}
      cb(url);
      toast('Image added ✓');
      return;
    }

    const c=C.collections[cropColl];
    const form=new FormData(); form.append('file',blob,'photo.jpg'); form.append('collection',c.id);
    const { url } = await api('/photos',{method:'POST',body:form});
    c.images=c.images||[];
    if(cropReplace!=null && c.images[cropReplace]){ c.images[cropReplace].url=url; }
    else { c.images.push({url,title:'',text:'',side:'',link:'',eyebrow:'',showCard:true,showEyebrow:true,showText:true,pos:{x:50,y:80},posMobile:{x:50,y:80},focal:{x:50,y:50},focalMobile:{x:50,y:50},cardW:null,cardWm:null,cardH:null,cardHm:null}); }
    $('#cropOv').classList.remove('open'); if(cropper){cropper.destroy();cropper=null;}
    markDirty();
    if(openId===c.id) openCollection(c.id);
    renderGrid();
    await saveContent();
    toast('Photo saved ✓');
  }catch(e){
    console.warn(e);
    const msg=/unauth|401/i.test(e.message||'')?'Session expired — log out and back in.'
      :/503|not yet enabled/i.test(e.message||'')?'Photo storage off — enable R2 in Cloudflare.'
      :(e.message||'Something went wrong');
    toast('Upload failed: '+msg);
  }finally{ btn.disabled=false; }
});

async function removePhoto(ci,ii){
  const entry=C.collections[ci].images[ii];
  const key=keyFromUrl(imgUrl(entry));
  C.collections[ci].images.splice(ii,1);
  markDirty();
  if(openId) openCollection(C.collections[ci].id);
  renderGrid();
  if(key){ try{ await api('/photos/'+encodeURIComponent(key),{method:'DELETE'}); }catch(e){ console.warn(e); } }
  await saveContent();
}
function move(ci,ii,dir){
  const a=C.collections[ci].images; const j=ii+dir;
  if(j<0||j>=a.length) return;
  [a[ii],a[j]]=[a[j],a[ii]]; markDirty();
  openCollection(C.collections[ci].id); renderGrid();
}
