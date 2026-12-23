/* Studio. Videos and the catalogue box on the trade page. */
$('#jumpVideoBtn').addEventListener('click',()=>{
  document.getElementById('videoEdit').scrollIntoView({behavior:'smooth',block:'start'});
});
/* ── Homepage videos + catalogue box ────────────────────────── */
function renderVideoEditor(){
  if(!$('#videoEdit')) return;
  if(!C.videoSection) C.videoSection={enabled:true};
  const v=C.videoSection;

  const on=$('#vsOn');
  on.checked = v.enabled!==false;
  on.onchange=()=>{ v.enabled=on.checked; markDirty(); };

  bindInput('vsEyebrow', v,'eyebrow');
  bindInput('vsTitle',   v,'title');
  bindInput('vsYtUrl',   v,'youtubeUrl', updateYtNote);
  bindInput('vsYtCap',   v,'youtubeCaption');
  bindInput('vsReelUrl', v,'reelUrl');
  bindInput('vsReelCap', v,'reelCaption');

  // Live feedback on whether we can actually read a video id out of the URL
  function updateYtNote(){
    const note=$('#vsYtNote'); if(!note) return;
    const url=(v.youtubeUrl||'').trim();
    const m=url.match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/)([A-Za-z0-9_-]{11})/);
    if(!url){ note.textContent='The cover image is pulled from YouTube automatically.'; note.style.color=''; }
    else if(m){ note.textContent='✓ Video found — cover will be pulled automatically.'; note.style.color='#7bd88f'; }
    else { note.textContent='Hmm — that doesn’t look like a YouTube link. Paste the full watch/share URL.'; note.style.color='#f0a878'; }
  }
  updateYtNote();
  renderReelThumb();
  renderClip('vsYtClip','youtubeClip');
  renderClip('vsReelClip','reelClip');
}

// Small uploader tile for a preview clip: shows the clip looping silently
// once set, with a way to remove it.
function renderClip(boxId, key){
  const box=$('#'+boxId); if(!box) return;
  const v=C.videoSection;
  box.innerHTML = v[key]
    ? `<video src="${esc(v[key])}" muted loop autoplay playsinline></video>
       <span class="vs-clip-x" title="Remove clip">✕</span>`
    : `<span class="vs-clip-add">+ Upload a short clip</span>`;
  const x=box.querySelector('.vs-clip-x');
  if(x) x.onclick=ev=>{ ev.stopPropagation(); v[key]=''; markDirty(); renderClip(boxId,key); };
  box.onclick=ev=>{
    if(ev.target.closest('.vs-clip-x')) return;
    pickClipFor(url=>{ v[key]=url; markDirty(); renderClip(boxId,key); });
  };
}
function renderReelThumb(){
  const box=$('#vsReelThumb'); if(!box) return;
  const v=C.videoSection;
  box.innerHTML = v.reelThumb
    ? `<img src="${esc(v.reelThumb)}" alt=""><span class="vs-thumb-x" title="Remove">✕</span>`
    : '+';
  const x=box.querySelector('.vs-thumb-x');
  if(x) x.onclick=ev=>{ ev.stopPropagation(); v.reelThumb=''; markDirty(); renderReelThumb(); };
  box.onclick=ev=>{
    if(ev.target.closest('.vs-thumb-x')) return;
    pickImageFor(url=>{ v.reelThumb=url; markDirty(); renderReelThumb(); }, 'videos', 0.5625);
  };
}
function renderCatBoxEditor(){
  if(!$('#catBoxEdit')) return;
  if(!C.catalogueBox) C.catalogueBox={};
  const cb=C.catalogueBox;
  bindInput('cbEyebrow', cb,'eyebrow');
  bindInput('cbTitle',   cb,'title');
  bindInput('cbText',    cb,'text');
  bindInput('cbCta',     cb,'cta');
  bindInput('cbUrl',     cb,'url');
}
