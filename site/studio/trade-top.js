/* Studio. The top, visit and footer words of the trade page. */
/* ── Render: hero, visit, footer ────────────────────────────── */
function renderChrome(){
  $('#yr').textContent=new Date().getFullYear();
  bindText($('#heroEyebrow'), C.hero,'eyebrow');
  bindText($('#heroTitle'),   C.hero,'title');
  bindText($('#heroTitleEm'), C.hero,'titleEm');
  bindText($('#heroSub'),     C.hero,'sub',{multiline:true});

  // Flash sale live heading
  if(!C.saleHead) C.saleHead={eyebrow:'Limited pieces · While stocks last', title:'Sale now on'};
  bindText($('#saleEbEd'),    C.saleHead,'eyebrow');
  bindText($('#saleTitleEd'), C.saleHead,'title');

  // Visit (address rendered with <br> → editable as plain text, store back with <br/>)
  const va=$('#visitAddress');
  va.setAttribute('data-ed',''); va.contentEditable='true'; va.spellcheck=false;
  va.textContent=(C.contact.addressHtml||'').replace(/<br\s*\/?>/gi,'\n');
  va.style.whiteSpace='pre-line';
  va.addEventListener('focus',()=>hint('Use Enter for a new line'));
  va.addEventListener('input',()=>{ C.contact.addressHtml=va.textContent.trim().replace(/\n/g,'<br/>'); markDirty(); });
  va.addEventListener('blur',()=>hint(''));
  bindText($('#visitHours'), C.contact,'hours');
  // read-only mirrors
  const phoneLinks=$('#visitPhones'); phoneLinks.innerHTML=`<a>${esc(C.contact.phone1)}</a>`+(C.contact.phone2?`<br/><a>${esc(C.contact.phone2)}</a>`:'');
  $('#visitInsta').textContent=C.contact.instaLabel||'@kamaljewellers';
  $('#footPhones').innerHTML=`<a>${esc(C.contact.phone1)}</a>`+(C.contact.phone2?`<a>${esc(C.contact.phone2)}</a>`:'');
  $('#footAddress').textContent=(C.contact.addressHtml||'').replace(/<br\s*\/?>/gi,', ');
  bindText($('#footBrandText'), C.contact,'footerBrand',{multiline:true});
}
