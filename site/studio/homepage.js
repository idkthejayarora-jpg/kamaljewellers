/* Studio. Homepage lines with their live preview, and the Google and WhatsApp previews. */
/* ── Homepage lines + Google preview ────────────────────────── */
// C.brand holds every line of index.html; each key is a data-t slot there (see content-defaults.js).
const BRAND0=JSON.stringify(DEFAULTS.brand||{});   // a copy: until the first save C.brand is the defaults object itself, and typing changes it
let hpReady=false, hpAt='';
function hpSend(at){
  const f=$('#hpFrame'); if(!hpReady||!f.contentWindow) return;
  f.contentWindow.postMessage({kjBrand:JSON.parse(JSON.stringify(C.brand)), at:at||''}, location.origin);
}
addEventListener('message',e=>{ if(e.origin===location.origin && e.source===$('#hpFrame').contentWindow && e.data==='kj-ready'){ hpReady=true; hpSend(hpAt); } });
// One field. opts: area (rows), max (soft length, counted), at (part of the page to show in the preview)
function hpField(label,obj,key,opts={}){
  const f=el('div','fld'), l=el('label',null,esc(label)), i=el(opts.area?'textarea':'input');
  const id='hp'+(hpField.n=(hpField.n||0)+1); i.id=id; l.htmlFor=id;
  if(opts.area) i.rows=opts.area; else i.type='text';
  i.value=obj[key]==null?'':obj[key];
  const count=opts.max?el('span','hp-count'):null; if(count) l.appendChild(count);
  const tally=()=>{ if(count){ const n=i.value.trim().length; count.textContent=n+' of about '+opts.max+' letters'; count.classList.toggle('over',n>opts.max); } };
  i.addEventListener('input',()=>{ obj[key]=i.value.replace(/\s+$/,''); markDirty(); tally(); (opts.then||hpSend)(); });
  if(opts.at) i.addEventListener('focus',()=>{ if(hpAt!==opts.at){ hpAt=opts.at; hpSend(hpAt); } });
  tally(); f.append(l,i); return f;
}
function renderHomeEditor(){
  const B=C.brand, D=JSON.parse(BRAND0), form=$('#hpForm'); if(!B||!form) return;
  form.innerHTML='';
  const group=(title,at,...fields)=>{ const g=el('div','hp-grp'); g.append(el('h4',null,title),...fields); form.append(g); return g; };
  const F=(label,obj,key,at,area)=>hpField(label,obj,key,{at,area});
  group('Opening', '', F('Big line (Enter starts a new row)',B.open,'line','#film',3), F('Small line under it',B.open,'sub','#film'), F('Line over the open lotus',B.wear,'line','#wear'));
  group('Yes, it’s artificial', '', F('Heading (Enter starts a new row)',B.yes,'line','#yes',2), F('First paragraph',B.yes,'p1','#yes',3), F('Second paragraph',B.yes,'p2','#yes',4));

  // the overheard lines: any number, in any order
  const said=group('Overheard',''), rows=el('div'); said.append(rows);
  const drawSaid=()=>{
    rows.innerHTML='';
    B.said.forEach((x,i)=>{
      const row=el('div','hp-row'), mv=el('div','mv');
      const b=(t,label,off,fn)=>{ const k=el('button',null,t); k.type='button'; k.setAttribute('aria-label',label); k.disabled=off; k.onclick=()=>{ fn(); markDirty(); drawSaid(); hpSend('#out'); }; mv.append(k); };
      b('↑','Move line '+(i+1)+' up',i===0,()=>B.said.splice(i-1,0,B.said.splice(i,1)[0]));
      b('↓','Move line '+(i+1)+' down',i===B.said.length-1,()=>B.said.splice(i+1,0,B.said.splice(i,1)[0]));
      b('✕','Remove line '+(i+1),false,()=>B.said.splice(i,1));
      row.append(F('Line '+(i+1),x,'q','#places li:nth-child('+(i+1)+')'), F('Who, or where',x,'who','#places li:nth-child('+(i+1)+')'), mv); rows.append(row);
    });
  };
  drawSaid();
  const add=el('button','mini-ed','+ Add a line'); add.type='button'; add.onclick=()=>{ B.said.push({q:'',who:''}); markDirty(); drawSaid(); rows.lastChild.querySelector('input').focus(); }; said.append(add);

  const names=group('Jewellery names','',F('Heading',B.names,'line','#words'),F('Line beside it',B.names,'sub','#words',2));
  B.names.list.forEach((x,i)=>{ const row=el('div','hp-row name'); row.append(F('Name '+(i+1),x,'n','#dl > div:nth-child('+(i+1)+')'),F('What it is',x,'t','#dl > div:nth-child('+(i+1)+')',2)); names.append(row); });
  names.append(el('p','vs-note','Each name keeps its own drawing, so change the words but keep the piece in the same place. Empty a name to hide it.'));

  const ideas={get t(){ return B.look.ideas.join('\n'); }, set t(v){ B.look.ideas=v.split('\n').map(x=>x.trim()).filter(Boolean); }};
  const look=group('Photo templates','',F('Heading',B.look,'line','#poster'),F('Lines under it',B.look,'sub','#poster',2),F('Suggested lines, one on each row',ideas,'t','#maker',3)), names3=el('div','vs-two');
  names3.append(F('Template 1',B.look,'t1','#kinds'),F('Template 2',B.look,'t2','#kinds'),F('Template 3',B.look,'t3','#kinds')); look.append(names3);
  group('Visit and footer','',F('Heading on the photographs from the shop',B.real,'line','#visit'),F('Heading under 132',B.visit,'line','#visit h2'),F('How to find you',B.visit,'find','#visit h2'),F('Small print at the bottom',B.foot,'line','footer',3),
    el('p','vs-note','Phone numbers, WhatsApp, Instagram and the map link are in Settings. Address and hours are in Storefront.'));

  const more=el('details','hp-grp'); more.append(el('summary',null,'Menu and buttons'), el('p','vs-note','An empty box here goes back to the original word.'));
  const grid=el('div','vs-two'); const L=(o,k,t,at)=>grid.append(F(t,o,k,at));
  L(B.menu,'out','Menu 1','#film'); L(B.menu,'words','Menu 2','#film'); L(B.menu,'look','Menu 3','#film'); L(B.menu,'visit','Menu 4','#film');
  L(B.small,'push','Button under the jhumka','#out'); 
  L(B.look,'take','Templates: take a photo','#maker'); L(B.look,'pick','Templates: choose a photo','#maker'); L(B.look,'kinds','Templates: label','#kinds'); L(B.look,'hint','Templates: how to','#kinds'); L(B.look,'zoom','Templates: zoom','#kinds'); L(B.look,'lens','Templates: close-up','#kinds');
  L(B.look,'post','Templates: post size','#kinds'); L(B.look,'story','Templates: story size','#kinds'); L(B.look,'label','Templates: words','#went'); L(B.look,'tab1','Templates: tab 1','#tabs'); L(B.look,'tab2','Templates: tab 2','#tabs'); L(B.look,'tab3','Templates: tab 3','#tabs'); L(B.look,'save','Templates: save','#went'); L(B.look,'share','Templates: share','#went'); L(B.look,'note','Templates: photo note','#went');
  L(B.small,'address','Address label','#visit h2'); L(B.small,'hours','Hours label','#visit h2');
  L(B.small,'call','Call label','#visit h2'); L(B.small,'follow','Follow label','#visit h2'); L(B.small,'map','Directions button','#visit h2'); L(B.small,'wa','WhatsApp button','#visit h2');
  L(B.small,'trade','Footer link to the trade page','footer'); L(B.small,'catalogue','Footer link to the catalogue','footer');
  more.append(grid); form.append(more);

  const back=el('button','mini-ed','Put back the original lines'); back.type='button'; back.style.marginTop='1rem';
  back.onclick=()=>{ if(!confirm('Replace every homepage line, and the Google text, with the original wording? Nothing goes live until you press Save.')) return; C.brand=JSON.parse(BRAND0); markDirty(); renderHomeEditor(); };
  form.append(back);

  // what Google and WhatsApp show
  const cut=(t,n)=>t.length>n?t.slice(0,n).replace(/\s+\S*$/,'')+' …':t, or=(v,d)=>(v||'').trim()||d;
  const show=()=>{
    $('#gpTitle').textContent=cut(or(B.google.title,D.google.title),60); $('#gpText').textContent=cut(or(B.google.text,D.google.text),155);
    $('#waTitle').textContent=cut(or(B.share.title,D.share.title),65); $('#waText').textContent=cut(or(B.share.text,D.share.text),110);
  };
  $('#gpForm').replaceChildren(hpField('Title on Google',B.google,'title',{max:60,then:show}),hpField('Description on Google',B.google,'text',{area:3,max:155,then:show}));
  $('#waForm').replaceChildren(hpField('Title on WhatsApp and Instagram',B.share,'title',{max:65,then:show}),hpField('Description on WhatsApp and Instagram',B.share,'text',{area:2,max:110,then:show}));
  show();
  const fr=$('#hpFrame'); if(!fr.getAttribute('src') && matchMedia('(min-width:1180px)').matches) fr.src='index.html?fx=off&edit=1'; else hpSend();
}
