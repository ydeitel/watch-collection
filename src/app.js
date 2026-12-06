{
const D=JSON.parse(document.getElementById('data').textContent);
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=s=>{const m=String(s||'').replace(/,/g,'').match(/-?\d+(\.\d+)?/);return m?parseFloat(m[0]):null};
const ils=n=>n==null?'–':'₪'+Math.round(n).toLocaleString('en-US');
const usd=n=>n==null?'':'$'+Math.round(n).toLocaleString('en-US');
const PEOPLE=['Josh','Doug','Pnini'];
const fmtDate=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');if(!m)return '';const d=new Date(+m[1],+m[2]-1,+m[3]);return d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})};

/* ---------- watches ---------- */
function prep(w,i,oof){
  const owned=/^\d{4}-\d{2}-\d{2}$/.test(w['Acquired/Wish']||'');
  const cat=(w['Category']||'').split(' ');
  return {...w,_i:(oof?'o':'w')+i,_brand:(w['Brand']||'').trim(),_owned:owned,_oof:!!oof,_who:w['Added For'],
    _style:cat[0]||'Other',_level:cat.slice(1).join(' ')||'Other',
    _mv:(w['Movement Type & Features']||'').split(',').map(s=>s.trim()).filter(Boolean),
    _case:num(w['Case (mm)']),_water:num(w['Water']),
    _base:num(w['Price/Currency']),_cur:curOf(w['Price/Currency']),_abroad:(w['Available From']||'Israel')!=='Israel'};
}
function curOf(p){p=String(p||'');return p.startsWith('CHF')?'CHF':p.startsWith('€')?'EUR':p.startsWith('$')?'USD':p.startsWith('HK')?'HKD':'ILS'}
/* settings shared with the sheet's logic: rates, duty %, savings */
let S={rates:{CHF:3.846,USD:3.265,EUR:3.545,HKD:0.42},duty:28,saving:0}; // savings are Josh's only, as in the sheet
function calc(base,cur,abroad){if(base==null)return null;const r=cur==='ILS'?1:(S.rates[cur]||0);const ils=base*r;const ship=abroad?ils*S.duty/100:0;const all=ils+ship;return {ils,ship,all,usd:S.rates.USD?all/S.rates.USD:null}}
function priceOf(w){const c=calc(w._base,w._cur,w._abroad);w._ils=c?c.all:null;w._usd=c?c.usd:null;return c}
const curSym={ILS:'₪',USD:'$',EUR:'€',CHF:'CHF ',HKD:'HK$'};
const money=(n,cur)=>n==null?'–':(curSym[cur]||'')+Math.round(n).toLocaleString('en-US');
let WATCHES=D.watches.map((w,i)=>prep(w,i,false));
let OOF=D.oof.map((w,i)=>prep(w,i,true));
const caseBucket=w=>w._case==null?'Not listed':w._case<38?'Under 38 mm':w._case<40?'38–39.9 mm':w._case<42?'40–41.9 mm':'42 mm and up';
const priceBucket=w=>w._ils==null?'Not listed':w._ils<2000?'Under ₪2,000':w._ils<5000?'₪2,000–5,000':w._ils<10000?'₪5,000–10,000':w._ils<20000?'₪10,000–20,000':'₪20,000 and up';
const INFO=D.info||{};
const infoOf=n=>INFO[String(n||'').toLowerCase()]||null;
const complications=w=>{const t=(w['Model']||'')+' '+(w['Category']||'');const r=[];if(/chrono/i.test(t))r.push('Chronograph');if(/gmt|dual time|world ?time/i.test(t))r.push('GMT / dual time');if(/moon/i.test(t))r.push('Moon phase');const d=w['Date?']||'';if(/day/i.test(d))r.push('Day-date');else if(/date/i.test(d)&&!/no/i.test(d))r.push('Date');return r.length?r:['Time only']};
const reserveBucket=w=>{const s=String(w['Reserve/Battery']||'');if(!s)return 'Not listed';if(/solar/i.test(s))return 'Solar';if(/battery/i.test(s))return 'Battery';const h=num(s);return h==null?'Not listed':h<40?'Under 40 h':h<60?'40–59 h':h<80?'60–79 h':'80 h and up'};
const accuracyBucket=w=>{const s=String(w['Accuracy']||'');if(!s)return 'Not listed';if(/year/i.test(s))return 'Quartz (sec/year)';const n=(s.match(/[-+]?\d*\.?\d+/g)||[]).map(x=>Math.abs(parseFloat(x)));if(!n.length)return 'Not listed';const m=Math.max(...n);return m<=5?'Within ±5 s/day':m<=10?'Within ±10 s/day':m<=25?'Within ±25 s/day':'Looser than ±25 s/day'};
const lugBucket=w=>{const v=num(w['Lug-to-Lug (mm)']);return v==null?'Not listed':v<44?'Under 44 mm':v<47?'44–46.9 mm':'47 mm and up'};
const thickBucket=w=>{const v=num(w['Thickness (mm)']);return v==null?'Not listed':v<10?'Under 10 mm':v<12?'10–11.9 mm':v<14?'12–13.9 mm':'14 mm and up'};
const lugWidth=w=>{const v=num(w['Lug Width (mm)']);return v==null?(w['Lug Width (mm)']?'Integrated / none':'Not listed'):v+' mm'};
const braceletOrStrap=w=>{const s=(w['Band Style']||'')+' '+(w['Band Material']||'');if(/integrated/i.test(s))return 'Integrated bracelet';if(/bracelet|link/i.test(s))return 'Bracelet';return s.trim()?'Strap':'Not listed'};
const FACETS=[
 ['Brand',w=>[w._brand||'Not listed']],['Brand country',w=>{const i=infoOf(w._brand);return [i&&i.c&&i.c!=='Unknown'?i.c.split(' / ')[0]:'Not listed']}],
 ['Style',w=>[w._style]],['Complications',complications],['Level',w=>[w._level]],['Movement',w=>w._mv],['Dial colour',w=>[w['Dial Color']||'Not listed']],
 ['Case size',w=>[caseBucket(w)]],['Lug-to-lug',w=>[lugBucket(w)]],['Thickness',w=>[thickBucket(w)]],['Lug width',w=>[lugWidth(w)]],
 ['Price (all-in)',w=>[priceBucket(w)]],['Water resistance',w=>[w._water?w._water+' m':'Not listed']],
 ['Power reserve',w=>[reserveBucket(w)]],['Accuracy',w=>[accuracyBucket(w)]],
 ['Lume',w=>[w['Lume']||'Not listed']],['Crystal',w=>[w['Crystal']||'Not listed']],
 ['Bracelet or strap',w=>[braceletOrStrap(w)]],['Band',w=>[w['Band Material']||'Not listed']],['Crown',w=>[w['Crown']||'Not listed']],
 ['Bought from',w=>[w['Available From']||'Not listed']],['Year bought',w=>[w._owned?String(w['Acquired/Wish']).slice(0,4):w._oof?'Out of Favor':'Wishlist']]];
const ORDER={'Case size':['Under 38 mm','38–39.9 mm','40–41.9 mm','42 mm and up'],'Lug-to-lug':['Under 44 mm','44–46.9 mm','47 mm and up'],'Thickness':['Under 10 mm','10–11.9 mm','12–13.9 mm','14 mm and up'],'Power reserve':['Under 40 h','40–59 h','60–79 h','80 h and up','Solar','Battery'],'Accuracy':['Within ±5 s/day','Within ±10 s/day','Within ±25 s/day','Looser than ±25 s/day','Quartz (sec/year)'],'Year bought':null,'Price (all-in)':['Under ₪2,000','₪2,000–5,000','₪5,000–10,000','₪10,000–20,000','₪20,000 and up']};

const DIAL={'Black':'#17181a','Blue':'#1f3c7a','Beige/Black':'#e9dcbc','Champagne':'#dcc596','Silvered opaline':'#dcdcd6','Mother of Pearl':'url(#mop)','Silver':'#cfd2d6','Onyx (natural stone)':'#0b0b0c','White Sunburst':'url(#sun)','White/Black':'#f4f4f1','Brown':'#6a4326','White Snowflake':'#efefec'};
function face(w,size){
  const d=w['Dial Color']||'', fill=DIAL[d]||'#ebebe8';
  const dark=['Black','Blue','Onyx (natural stone)','Brown'].includes(d);
  const ink=dark?'#f2f2f2':'#1b1b1b';
  const bm=(w['Band Material']||'').toLowerCase();
  const band=bm.includes('leather')?'#6b4a2f':bm.includes('nylon')?'#545a44':bm.includes('rubber')||bm.includes('resin')?'#1d1d1d':bm.includes('rose')?'#c99a7e':bm.includes('titan')?'#a9adb2':'#b8bcc2';
  const metal=bm.includes('rose')||/rose-gold/i.test(w['Model'])?'#d4a58a':bm.includes('titan')?'#b4b8bd':bm.includes('resin')?'#222':'#c7cbd0';
  const r=Math.max(26,Math.min(40,26+((w._case||40)-34)*1.6));
  const model=(w['Model']||'')+' '+(w['Category']||'');
  const square=/santos/i.test(model), oval=/ellipse/i.test(model), digital=/digital/i.test(model);
  const chrono=/chronograph/i.test(model), date=/^date/i.test(w['Date?']||''), lume=!/none|not listed/i.test(w['Lume']||'none');
  let s=`<svg viewBox="0 0 100 130" width="${size}" height="${size*1.3}" aria-hidden="true"><defs>
  <radialGradient id="sun" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dcdcd6"/></radialGradient>
  <linearGradient id="mop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6eef3"/><stop offset=".5" stop-color="#e4eef4"/><stop offset="1" stop-color="#f3efe4"/></linearGradient></defs>`;
  s+=`<rect x="${50-r*.55}" y="2" width="${r*1.1}" height="40" rx="4" fill="${band}"/><rect x="${50-r*.55}" y="88" width="${r*1.1}" height="40" rx="4" fill="${band}"/>`;
  if(square||digital){const h=r*1.9;s+=`<rect x="${50-h/2-4}" y="${65-h/2-4}" width="${h+8}" height="${h+8}" rx="10" fill="${metal}"/><rect x="${50-h/2}" y="${65-h/2}" width="${h}" height="${h}" rx="7" fill="${digital?'#1a1a1a':fill}"/>`;
    if(digital) s+=`<rect x="${50-h/2+6}" y="${65-h/4}" width="${h-12}" height="${h/2}" rx="2" fill="#8f9b86"/><text x="50" y="${65+4}" text-anchor="middle" font-size="12" font-family="monospace" fill="#1a1a1a">10:08</text>`;}
  else if(oval){s+=`<ellipse cx="50" cy="65" rx="${r*.82+4}" ry="${r+4}" fill="${metal}"/><ellipse cx="50" cy="65" rx="${r*.82}" ry="${r}" fill="${fill}"/>`;}
  else {s+=`<circle cx="50" cy="65" r="${r+4}" fill="${metal}"/><circle cx="50" cy="65" r="${r}" fill="${fill}"/>`;}
  if(!digital){
    for(let i=0;i<12;i++){const a=i/12*2*Math.PI,ri=r*(i%3?0.8:0.72),ro=r*.9;s+=`<line x1="${50+ri*Math.sin(a)}" y1="${65-ri*Math.cos(a)*(oval?1:1)}" x2="${50+ro*Math.sin(a)}" y2="${65-ro*Math.cos(a)}" stroke="${ink}" stroke-width="${i%3?1.2:2.2}" stroke-linecap="round"/>`;
      if(lume&&i%3===0) s+=`<circle cx="${50+r*.62*Math.sin(a)}" cy="${65-r*.62*Math.cos(a)}" r="1.1" fill="#bfe8c4" opacity=".9"/>`;}
    if(chrono){const sub=d==='Beige/Black'||d==='White/Black'?'#1b1b1b':dark?'#e9e9e6':'#2a2a2a';s+=`<circle cx="${50-r*.38}" cy="65" r="${r*.22}" fill="${sub}"/><circle cx="${50+r*.38}" cy="65" r="${r*.22}" fill="${sub}"/>`;}
    if(date&&!chrono) s+=`<rect x="${50+r*.5}" y="62" width="${r*.22}" height="6" fill="#fff" stroke="${ink}" stroke-width=".4"/>`;
    const hand=(ang,len,wd)=>`<line x1="50" y1="65" x2="${50+len*Math.sin(ang)}" y2="${65-len*Math.cos(ang)}" stroke="${ink}" stroke-width="${wd}" stroke-linecap="round"/>`;
    s+=hand(-0.35*Math.PI*0.95,r*.5,2.6)+hand(0.33*Math.PI,r*.75,1.8)+`<circle cx="50" cy="65" r="2" fill="${ink}"/>`;
  }
  return s+'</svg>';
}

/* ---------- state ---------- */
let person=localGet('wc-person')||'all';
let filters={}; // facet -> Set
let sortBy='brand';
function localGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function localSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}

function scope(view){if(view==='oof')return OOF.filter(w=>person==='all'||w._who===person);return WATCHES.filter(w=>(view==='collection'?w._owned:!w._owned)&&(person==='all'||w._who===person))}
function qmatch(w,q){if(!q)return true;const t=[w._brand,w['Model'],w['Model Number'],w['Category'],w['Movement Number'],w['Dial Color']].join(' ').toLowerCase();return q.toLowerCase().split(/\s+/).every(p=>t.includes(p))}
const qv=id=>($(id)&&$(id).value||'').trim();
function passes(w,skip){for(const [name,fn] of FACETS){if(name===skip)continue;const sel=filters[name];if(sel&&sel.size&&!fn(w).some(v=>sel.has(v)))return false}return true}
function renderFilters(view,box){
  const base=scope(view); let h='';
  for(const [name,fn] of FACETS){
    const counts={}; for(const w of base){if(!passes(w,name))continue;for(const v of fn(w))counts[v]=(counts[v]||0)+1}
    const all=new Set(); base.forEach(w=>fn(w).forEach(v=>all.add(v)));
    if(all.size<2&&!(filters[name]&&filters[name].size))continue;
    let vals=[...all]; const o=ORDER[name]; vals.sort((a,b)=>a==='Not listed'?1:b==='Not listed'?-1:o?o.indexOf(a)-o.indexOf(b):name==='Lug width'?(parseFloat(a)||99)-(parseFloat(b)||99):name==='Year bought'?b.localeCompare(a):a.localeCompare(b));
    const sel=filters[name]||new Set();
    h+=`<fieldset><legend>${esc(name)}</legend><div class="chips">${vals.map(v=>`<button class="chip f" data-f="${esc(name)}" data-v="${esc(v)}" aria-pressed="${sel.has(v)}">${esc(v)} <span>${counts[v]||0}</span></button>`).join('')}</div></fieldset>`;
  }
  const n=Object.values(filters).reduce((a,s)=>a+s.size,0);
  box.innerHTML=`<div class="fhead"><b>Filters</b>${n?`<button class="clear" data-clear>Clear ${n}</button>`:''}</div>`+h;
  const m=$(box.id+'M');if(m){m.innerHTML=box.innerHTML;m.parentElement.querySelector('summary').textContent=n?`Filters (${n} on)`:'Filters'}
}
function specTable(w){
  const rows=[['Model number','Model Number'],['Movement','Movement Number'],['Movement type','Movement Type & Features'],['Accuracy','Accuracy'],['Power reserve / battery','Reserve/Battery'],['Dial','Dial Color'],['Lume','Lume'],['Date','Date?'],['Crystal','Crystal'],['Band','Band Material'],['Band style','Band Style'],['Crown','Crown'],['Water resistance','Water',' m'],['Case','Case (mm)',' mm'],['Lug to lug','Lug-to-Lug (mm)',' mm'],['Lug width','Lug Width (mm)',' mm'],['Thickness','Thickness (mm)',' mm'],['Available from','Available From']];
  const c=priceOf(w);
  const pr=c?[['Price',money(w._base,w._cur)],['Price in shekels',ils(c.ils)],['Shipping, VAT, duties',w._abroad?ils(c.ship)+' ('+S.duty+'%)':'Included'],['All-in (₪)',ils(c.all)],['All-in ($)',usd(c.usd)]]:[];
  return `<table class="spec">${rows.filter(r=>w[r[1]]).map(r=>`<tr><th>${esc(r[0])}</th><td>${esc(w[r[1]])}${/^[\d.]+$/.test(w[r[1]])&&r[2]?r[2]:''}</td></tr>`).join('')}${pr.map(r=>`<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</table>`;
}
function card(w){
  const link=/^https:\/\//.test(w['Web Page']||'')?`<a class="lnk" href="${esc(w['Web Page'])}" target="_blank" rel="noopener">Product page ↗</a>`:'';
  priceOf(w);
  let when=w._owned?`Bought ${esc(fmtDate(w['Acquired/Wish']))}`:w._oof?'Out of Favor':'On wishlist';
  if(w._who==='Josh'&&!w._owned&&!w._oof&&w._ils!=null){const need=w._ils-(S.saving||0);when=need<=0?'<b class="buy">Buy now: savings cover it</b>':`Needed to buy: <b>${ils(need)}</b>`}
  return `<article class="card p-${esc(w._who)}"><div class="body">
   <div class="brandline"><span class="brand">${esc(w._brand)}</span><span class="who ${esc(w._who)}">${esc(w._who)}</span></div>
   <h3>${esc(w['Model'])}</h3>
   <p class="sub">${esc(w['Category'])} · ${esc(w._mv.join(', '))}</p>
   <p class="sub">${w._case?esc(w._case)+' mm':''}${w._water?' · '+esc(w._water)+' m':''}${w['Dial Color']?' · '+esc(w['Dial Color'])+' dial':''}</p>
   <div class="priceline"><b>${ils(w._ils)}</b><span>${usd(w._usd)} all-in</span></div>
   <p class="when">${when}</p>
   ${actionsHtml(w)}
   <button class="edl" data-edit="${esc(w._i)}">Edit</button>
   <details><summary>All specs</summary>${specTable(w)}${link}</details>
  </div></article>`;
}
/* ---------- move buttons: write to the sheet ---------- */
const TAB_ID={'Watches':0,'Out of Favor':638542927};
let pend={}, actMsg={}, busyId=null;
const todayISO=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function actionsHtml(w){
  if(w._owned)return '';
  const id=esc(w._i), p=pend[w._i], m=actMsg[w._i];
  const msg=m?`<p class="actmsg ${m.err?'err':''}" role="status">${esc(m.text)}</p>`:'';
  if(busyId===w._i)return `<div class="acts"><p class="actmsg">Updating the sheet…</p></div>`;
  if(p==='own')return `<div class="acts confirm"><label>Date bought <input type="date" id="dt-${id}" value="${todayISO()}" max="${todayISO()}"></label><div class="actrow"><button class="mv go" data-go="own" data-id="${id}">Move to collection</button><button class="mv ghost" data-cancel data-id="${id}">Cancel</button></div>${msg}</div>`;
  if(p==='oof')return `<div class="acts confirm"><p>Move this watch to the Out of Favor tab?</p><div class="actrow"><button class="mv go" data-go="oof" data-id="${id}">Yes, move it</button><button class="mv ghost" data-cancel data-id="${id}">Cancel</button></div>${msg}</div>`;
  if(p==='back')return `<div class="acts confirm"><p>Put this watch back on ${esc(w._who)}'s wishlist?</p><div class="actrow"><button class="mv go" data-go="back" data-id="${id}">Yes, move it back</button><button class="mv ghost" data-cancel data-id="${id}">Cancel</button></div>${msg}</div>`;
  if(w._oof)return `<div class="acts"><button class="mv" data-ask="back" data-id="${id}">Move back to wishlist</button></div>${msg}`;
  return `<div class="acts"><button class="mv" data-ask="own" data-id="${id}">Bought it → Collection</button><button class="mv ghost" data-ask="oof" data-id="${id}">Out of Favor</button></div>${msg}`;
}
const findW=id=>[...WATCHES,...OOF].find(w=>w._i===id);
async function readTab(tab){const r=await mcpRef.callTool('Google Sheets','get_values',{spreadsheetId:SHEET,range:`'${tab}'!A1:E500`});return valuesOf(r&&r.payload)||[]}
async function moveWatch(w,kind,date){
  if(!mcpRef)throw new Error('The website can only change your sheet when it is open in Claude with the Google Sheets connector on.');
  const from=kind==='back'?'Out of Favor':'Watches', to=kind==='back'?'Watches':'Out of Favor';
  const n=s=>String(s??'').trim().toLowerCase();
  const src=await readTab(from), hits=[];
  src.forEach((r,i)=>{if(i>=3&&r&&n(r[0])===n(w._brand)&&n(r[1])===n(w['Model'])&&n(r[3])===n(w['Added For'])&&n(r[4])==='wishlist')hits.push(i)});
  if(!hits.length)throw new Error(`Couldn't find this watch on the ${from} tab. It may have changed in the sheet; press Refresh and try again.`);
  if(hits.length>1)throw new Error(`The ${from} tab has this watch more than once, so nothing was changed. Please fix it in the sheet.`);
  const ri=hits[0]; let requests;
  if(kind==='own'){
    const [y,mo,d]=date.split('-').map(Number), serial=(Date.UTC(y,mo-1,d)-Date.UTC(1899,11,30))/86400000;
    requests=[{updateCells:{range:{sheetId:TAB_ID.Watches,startRowIndex:ri,endRowIndex:ri+1,startColumnIndex:4,endColumnIndex:5},rows:[{values:[{userEnteredValue:{numberValue:serial},userEnteredFormat:{numberFormat:{type:'DATE',pattern:'yyyy-mm-dd'}}}]}],fields:'userEnteredValue,userEnteredFormat.numberFormat'}}];
  }else{
    const dst=await readTab(to); let last=2; dst.forEach((r,i)=>{if(i>=3&&r&&String(r[0]||'').trim())last=i});
    const s=TAB_ID[from], t=TAB_ID[to];
    requests=[
      {insertDimension:{range:{sheetId:t,dimension:'ROWS',startIndex:3,endIndex:4},inheritFromBefore:false}},
      {copyPaste:{source:{sheetId:s,startRowIndex:ri,endRowIndex:ri+1,startColumnIndex:0,endColumnIndex:30},destination:{sheetId:t,startRowIndex:3,endRowIndex:4,startColumnIndex:0,endColumnIndex:30},pasteType:'PASTE_NORMAL'}},
      {deleteDimension:{range:{sheetId:s,dimension:'ROWS',startIndex:ri,endIndex:ri+1}}},
      {sortRange:{range:{sheetId:t,startRowIndex:3,endRowIndex:last+2,startColumnIndex:0,endColumnIndex:30},sortSpecs:[{dimensionIndex:0,sortOrder:'ASCENDING'},{dimensionIndex:4,sortOrder:'ASCENDING'}]}}];
  }
  await mcpRef.callTool('Google Sheets','update_spreadsheet',{spreadsheetId:SHEET,requests});
}
const ERRTXT={needs_reauth:'Google Sheets needs you to sign in again in Claude\'s connector settings.',server_not_connected:'The Google Sheets connector is not connected.',not_in_manifest:'This page is not allowed to change the sheet yet.',approval_required:'Claude needs your approval to change the sheet. Please allow it and try again.',blocked_by_policy:'Your organization does not allow this page to change the sheet.'};
async function runMove(id,kind){
  const w=findW(id);if(!w)return;
  const date=kind==='own'?(($('dt-'+id)||{}).value||todayISO()):null;
  busyId=id;delete actMsg[id];route();
  try{
    await moveWatch(w,kind,date);
    delete pend[id];
    if(kind==='own'){w._owned=true;w['Acquired/Wish']=date}
    else if(kind==='oof'){WATCHES=WATCHES.filter(x=>x!==w);w._oof=true;OOF=[...OOF,w]}
    else {OOF=OOF.filter(x=>x!==w);w._oof=false;WATCHES=[...WATCHES,w]}
    countBrands();
    toast(kind==='own'?`${w._brand} ${w['Model']} moved to ${w._who}'s collection.`:kind==='oof'?`${w._brand} ${w['Model']} moved to Out of Favor.`:`${w._brand} ${w['Model']} is back on ${w._who}'s wishlist.`);
    try{await mcpRef.invalidate('Google Sheets','get_values')}catch(e){}
  }catch(e){actMsg[id]={err:true,text:ERRTXT[e&&e.code]||(e&&e.message)||'Something went wrong; nothing was changed.'}}
  busyId=null;route();
}
function toast(t){let el=$('toast');if(!el){el=document.createElement('div');el.id='toast';el.setAttribute('role','status');document.body.appendChild(el)}el.textContent=t;el.className='show';clearTimeout(toast._t);toast._t=setTimeout(()=>el.className='',4000)}
document.addEventListener('click',e=>{
  const ask=e.target.closest('[data-ask]');if(ask){pend[ask.dataset.id]=ask.dataset.ask;delete actMsg[ask.dataset.id];route();return}
  const c=e.target.closest('[data-cancel]');if(c){delete pend[c.dataset.id];delete actMsg[c.dataset.id];route();return}
  const g=e.target.closest('[data-go]');if(g&&!busyId){runMove(g.dataset.id,g.dataset.go)}
});
function sorted(list){list.forEach(priceOf);const f={brand:(a,b)=>a._brand.localeCompare(b._brand)||a['Model'].localeCompare(b['Model']),priceUp:(a,b)=>(a._ils??1e12)-(b._ils??1e12),priceDown:(a,b)=>(b._ils??-1)-(a._ils??-1),size:(a,b)=>(a._case??0)-(b._case??0),thin:(a,b)=>(num(a['Thickness (mm)'])??99)-(num(b['Thickness (mm)'])??99),newest:(a,b)=>String(b['Acquired/Wish']).localeCompare(String(a['Acquired/Wish']))}[sortBy];return [...list].sort(f)}

function renderOof(){
  OOF.forEach(priceOf);const base=scope('oof'), list=sorted(base.filter(w=>passes(w)&&qmatch(w,qv('oq'))));
  renderFilters('oof',$('oFilters'));
  $('oSum').innerHTML=`<div><b>${list.length}</b>${list.length===1?'watch':'watches'}${list.length!==base.length?` of ${base.length}`:''}</div>`+(person==='all'?PEOPLE.map(p=>`<div><b>${base.filter(w=>w._who===p).length}</b>${p}</div>`).join(''):'');
  $('oGrid').innerHTML=list.length?list.map(card).join(''):`<p class="empty">${base.length?'No watches match these filters.':'Nothing out of favor'+(person==='all'?'':' for '+esc(person))+'.'}</p>`;
}
function renderCollection(){
  WATCHES.forEach(priceOf);const base=scope('collection'), list=sorted(base.filter(w=>passes(w)&&qmatch(w,qv('cq'))));
  renderFilters('collection',$('cFilters'));
  const total=list.reduce((a,w)=>a+(w._ils||0),0);
  $('cSum').innerHTML=`<div><b>${list.length}</b>${list.length===1?'watch':'watches'}${list.length!==base.length?` of ${base.length}`:''}</div><div><b>${ils(total)}</b>paid, all-in</div>`+(person==='all'?PEOPLE.map(p=>`<div><b>${base.filter(w=>w._who===p).length}</b>${p}</div>`).join(''):'');
  $('cGrid').innerHTML=list.length?list.map(card).join(''):`<p class="empty">No watches match these filters.</p>`;
}
function renderWish(){
  renderSettings();WATCHES.forEach(priceOf);const base=scope('wish'), list=sorted(base.filter(w=>passes(w)&&qmatch(w,qv('wq'))));
  renderFilters('wish',$('wFilters'));
  const ppl=person==='all'?PEOPLE:[person]; let h='';
  for(const p of ppl){const l=list.filter(w=>w._who===p), tot=l.reduce((a,w)=>a+(w._ils||0),0);
    const sv=p==='Josh'?(S.saving||0):0;
    h+=`<section class="wl"><div class="wlhead"><h2>${esc(p)}'s wishlist</h2><p>${l.length} ${l.length===1?'watch':'watches'}${l.length?` · <b>${ils(tot)}</b> to buy them all`:''}${sv?` · saved ${ils(sv)}`:''}</p></div>`+(l.length?`<div class="grid">${l.map(card).join('')}</div>`:`<p class="empty">Nothing on ${esc(p)}'s wishlist${base.some(w=>w._who===p)?' matches these filters':' yet'}.</p>`)+`</section>`;}
  const oo=OOF.filter(w=>person==='all'||w._who===person);
  if(oo.length) h+=`<p class="ooflink">${oo.length} ${oo.length===1?'watch is':'watches are'} out of favor. <a href="#oof">See them on the Out of Favor tab →</a></p>`;
  $('wBody').innerHTML=h;
}

/* ---------- brands ---------- */
const RB=D.review.brands, RBmap=Object.fromEntries(RB.map(b=>[b.n.toLowerCase(),b]));
const bkey=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
let watchCount={};
function countBrands(){watchCount={};[...WATCHES,...OOF].forEach(w=>{const k=bkey(w._brand);(watchCount[k]=watchCount[k]||[]).push(w)})}
countBrands();
let bStatus='all', bWho='all', bSort='az', pRange=[0,Infinity], pBands=new Set();
const QB=[['a','Under $250',0,250],['b','$250–500',250,500],['c','$500–1,000',500,1000],['d','$1,000–3,000',1000,3000],['e','$3,000–5,000',3000,5000],['f','$5,000–10,000',5000,10000],['g','$10,000–20,000',10000,20000],['h','$20,000–50,000',20000,50000],['i','$50,000+',50000,Infinity]];
const PBANDS=[['u1','Under $1,000',0,1000],['1-3','$1,000–3,000',1000,3000],['3-5','$3,000–5,000',3000,5000],['5-10','$5,000–10,000',5000,10000],['10-20','$10,000–20,000',10000,20000],['20-50','$20,000–50,000',20000,50000],['50+','$50,000+',50000,1e12]];
const usd0=n=>'$'+(n>=1000?(n%1000?(n/1000).toFixed(1).replace(/\.0$/,''):n/1000)+'k':n);
const priceTxt=i=>i&&i.lo!=null?(i.hi>=1e6?usd0(i.lo)+'+':usd0(i.lo)+'–'+usd0(i.hi)):'';
const KINDS=[['L','Luxury house'],['E','Established brand'],['M','Microbrand'],['I','Independent watchmaker'],['B','Budget / homage'],['A','Fashion / designer']];
const MVL=m=>m==='H'?'Hand-wound only':m==='Q'?'Quartz, has a no-seconds model':'Automatic';
const KNOWN=[['D','Divers'],['C','Chronographs'],['P','Pilot'],['F','Field / military'],['R','Dress'],['G','GMT / travel'],['S','Integrated-bracelet sports'],['V','Vintage-inspired'],['T','Tough tool watches'],['A','Racing / motorsport'],['K','Skeleton / open dial'],['E','Artistic dials'],['O','Colourful / fun'],['N','Minimalist / Bauhaus'],['Q','Square / rectangular'],['H','Fine hand-finishing'],['W','Hard to get'],['U','Unusual designs']];
const CXS=[['m','Moon phase'],['t','Tourbillon'],['c','Calendar (big date, annual, perpetual)'],['p','Power-reserve indicator'],['r','Jumping / retrograde / wandering hours'],['a','Chiming / alarm'],['w','World time']];
const MTS=[['T','Titanium'],['B','Bronze'],['G','Gold / precious metal'],['C','Ceramic'],['K','Carbon / composite']];
const SZS=[['s','Small (≤38 mm)'],['m','Medium (39–41 mm)'],['l','Large (42 mm+)']];
const MVS=[['I','In-house'],['S','Swiss (Sellita, ETA…)'],['J','Japanese (Seiko, Miyota)'],['C','Chinese (Seagull, PT5000…)']];
let bKind=new Set(), bFor=new Set(), bMv=new Set(), bCx=new Set(), bMt=new Set(), bSz=new Set();
function chipGroup(id,items,set,anyLabel){$(id).innerHTML=items.map(([k,l])=>`<button class="pill" data-k="${k}" aria-pressed="false">${l}</button>`).join('')+`<button class="pill" data-k="any" aria-pressed="true">${anyLabel}</button>`;
  $(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.k;if(k==='any')set.clear();else set.has(k)?set.delete(k):set.add(k);
    $(id).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.k==='any'?String(!set.size):String(set.has(x.dataset.k))));renderBrands()})}
chipGroup('bKind',KINDS,bKind,'Any kind');chipGroup('bMv',MVS,bMv,'Any');chipGroup('bCx',CXS,bCx,'Any');chipGroup('bMt',MTS,bMt,'Any (steel is everywhere)');chipGroup('bSz',SZS,bSz,'Any size');chipGroup('bFor',KNOWN,bFor,'Anything');
/* price range: log-scale slider + typed numbers */
const T2V=t=>{t=+t;if(t<=0)return 0;if(t>=1000)return Infinity;const v=50*Math.pow(20000,t/1000);const st=v<1000?50:v<10000?250:v<100000?2500:25000;return Math.round(v/st)*st};
const V2T=v=>v<=0?0:!isFinite(v)?1000:Math.max(1,Math.min(999,Math.round(1000*Math.log(v/50)/Math.log(20000))));
function priceUI(from){
  const [a,b]=pRange;
  if(from!=='lo')$('pLo').value=V2T(a);if(from!=='hi')$('pHi').value=V2T(b);
  if(from!=='in'){$('pMin').value=a?a:'';$('pMax').value=isFinite(b)?b:''}
  const l=+$('pLo').value/10,r=+$('pHi').value/10;$('pFill').style.left=l+'%';$('pFill').style.width=Math.max(0,r-l)+'%';
  $('pClear').hidden=!(a>0||isFinite(b)||pBands.size);
  $('pBandsBox').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.qb==='any'?String(!pBands.size&&!(a>0)&&!isFinite(b)):String(pBands.has(x.dataset.qb))));
  $('pLo').setAttribute('aria-valuetext',a?'$'+a.toLocaleString('en-US'):'$0');$('pHi').setAttribute('aria-valuetext',isFinite(b)?'$'+b.toLocaleString('en-US'):'No limit');
}
let pT=null;const pRender=()=>{clearTimeout(pT);pT=setTimeout(renderBrands,60)};
$('pLo').addEventListener('input',()=>{pBands.clear();let t=+$('pLo').value;if(t>+$('pHi').value){t=+$('pHi').value;$('pLo').value=t}pRange[0]=T2V(t);priceUI('lo');pRender()});
$('pHi').addEventListener('input',()=>{pBands.clear();let t=+$('pHi').value;if(t<+$('pLo').value){t=+$('pLo').value;$('pHi').value=t}pRange[1]=T2V(t);priceUI('hi');pRender()});
['pMin','pMax'].forEach(id=>$(id).addEventListener('input',()=>{pBands.clear();const a=parseFloat($('pMin').value),b=parseFloat($('pMax').value);pRange=[a>0?a:0,b>0?b:Infinity];priceUI('in');pRender()}));
$('pClear').addEventListener('click',()=>{pRange=[0,Infinity];pBands.clear();priceUI();renderBrands()});
$('pBandsBox').innerHTML=QB.map(([k,l])=>`<button class="pill" data-qb="${k}" aria-pressed="false">${l}</button>`).join('')+'<button class="pill" data-qb="any" aria-pressed="true">Any price</button>';
$('pBandsBox').addEventListener('click',e=>{const q=e.target.closest('button');if(!q)return;const k=q.dataset.qb;
  if(k==='any')pBands.clear();else pBands.has(k)?pBands.delete(k):pBands.add(k);
  if(pBands.size){const sel=QB.filter(x=>pBands.has(x[0]));pRange=[Math.min(...sel.map(x=>x[2])),Math.max(...sel.map(x=>x[3]))]}else pRange=[0,Infinity];
  priceUI();renderBrands()});
priceUI();
function brandRows(){const have=new Set(D.brands.map(b=>bkey(b.n)));const extra=Object.keys(watchCount).filter(k=>!have.has(k)).map(k=>({n:watchCount[k][0]._brand,_missing:true}));return [...D.brands,...extra]}
function cnt(ws,p){const l=p?ws.filter(w=>w._who===p):ws;return {all:l.length,own:l.filter(w=>w._owned).length,wish:l.filter(w=>!w._owned&&!w._oof).length,oof:l.filter(w=>w._oof).length}}
function brk(c){return [c.own?c.own+' owned':'',c.wish?c.wish+' on wishlist':'',c.oof?c.oof+' out of favor':''].filter(Boolean).join(', ')}
{const cs=new Set();D.brands.forEach(b=>{const i=infoOf(b.n);if(i&&i.c&&i.c!=='Unknown')i.c.split(' / ').forEach(c=>cs.add(c))});[...cs].sort().forEach(c=>{const o=document.createElement('option');o.value=c;o.textContent=c;$('bCountry').appendChild(o)})}
function brandChipLabels(){const p=bWho==='all'?null:bWho;
  const L={all:'All brands',listed:p?`On ${p}'s lists`:'On our lists',own:p?`In ${p}'s collection`:'In a collection',wish:p?`On ${p}'s wishlist`:'On a wishlist',oof:p?`${p}'s Out of Favor`:'Out of Favor',none:p?`Not on ${p}'s lists yet`:'Not on our lists yet'};
  document.querySelectorAll('#bStatus button').forEach(b=>b.textContent=L[b.dataset.s])}
if(window.innerWidth>760)$('bMore').open=true;
$('bReset').addEventListener('click',()=>{['bKind','bMv','bCx','bMt','bSz','bFor'].forEach(id=>$(id).querySelector('[data-k=any]').click());pRange=[0,Infinity];pBands.clear();priceUI();
  $('bq').value='';$('bCountry').value='';$('bMove').value='';$('#bStatus'.slice(1))&&document.querySelector('#bStatus [data-s=all]').click();document.querySelector('#bWho [data-w=all]').click();renderBrands()});
function brandPass(b){
  const q=$('bq').value.trim().toLowerCase(), cf=$('bCountry').value, mf=$('bMove').value;
  {
    const k=bkey(b.n), all=watchCount[k]||[], ws=bWho==='all'?all:all.filter(w=>w._who===bWho), i=infoOf(b.n);
    if(q&&!(b.n+' '+(i?i.c+' '+i.t:'')).toLowerCase().includes(q))return false;
    if(cf&&!(i&&i.c.split(' / ').includes(cf)))return false;
    if(mf&&!(i&&i.m===mf))return false;
    if(bKind.size&&!(i&&bKind.has(i.k)))return false;
    const has=(set,s)=>!set.size||(i&&[...(s||'')].some(c=>set.has(c)));
    if(!has(bCx,i&&i.cx)||!has(bMt,i&&i.mt)||!has(bSz,i&&i.sz))return false;
    if(bMv.size&&!(i&&[...(i.mv||'')].some(c=>bMv.has(c))))return false;
    if(bFor.size&&!(i&&[...(i.f||'')].some(c=>bFor.has(c))))return false;
    if(pBands.size){if(!(i&&i.lo!=null&&QB.some(([k,,l,h])=>pBands.has(k)&&i.lo<h&&i.hi>=l)))return false}
    else if((pRange[0]>0||isFinite(pRange[1]))&&!(i&&i.lo!=null&&i.lo<=pRange[1]&&i.hi>=pRange[0]))return false;
    if(bStatus==='listed'&&!ws.length)return false;
    if(bStatus==='own'&&!ws.some(w=>w._owned))return false;
    if(bStatus==='wish'&&!ws.some(w=>!w._owned&&!w._oof))return false;
    if(bStatus==='oof'&&!ws.some(w=>w._oof))return false;
    if(bStatus==='none'&&ws.length)return false;
    if(bStatus==='all'&&bWho!=='all'&&!ws.length)return false;
    return true}}
function renderBrands(){brandChipLabels();{const on=bStatus!=='all'||bWho!=='all'||$('bq').value||$('bCountry').value||$('bMove').value||pRange[0]>0||isFinite(pRange[1])||pBands.size||bKind.size||bMv.size||bCx.size||bMt.size||bSz.size||bFor.size;$('bReset').hidden=!on}{const n=(pRange[0]>0||isFinite(pRange[1])||pBands.size?1:0)+bKind.size+bFor.size+bMv.size+bCx.size+bMt.size+bSz.size;$('bMoreSum').textContent='More filters: price, kind, movements, complications, case, size, style'+(n?` (${n} on)`:'')}
  let list=brandRows().filter(b=>brandPass(b)&&(!aiOnly||aiRank.has(bkey(b.n))));
  if(aiOnly)list=[...list].sort((x,y)=>aiRank.get(bkey(x.n))-aiRank.get(bkey(y.n)));
  const lo=b=>{const i=infoOf(b.n);return i&&i.lo!=null?i.lo:1e12};
  if(aiOnly){}else if(bSort==='cheap'||bSort==='dear')list=[...list].sort((a,b)=>(bSort==='cheap'?lo(a)-lo(b):lo(b)-lo(a))||a.n.localeCompare(b.n));
  else if(bSort==='most')list=[...list].sort((a,b)=>(watchCount[bkey(b.n)]||[]).length-(watchCount[bkey(a.n)]||[]).length||a.n.localeCompare(b.n));
  else list=[...list].sort((a,b)=>a.n.localeCompare(b.n,undefined,{sensitivity:'base'}));
  const withW=brandRows().filter(b=>(watchCount[bkey(b.n)]||[]).length).length;
  {const who=bWho==='all'?'our':bWho+"'s";const wn=bWho==='all'?withW:brandRows().filter(b=>(watchCount[bkey(b.n)]||[]).some(w=>w._who===bWho)).length;$('bCount').innerHTML=`${list.length} of ${brandRows().length} brands · ${wn} with watches on ${esc(who)} lists · <span class="keyblue"></span> highlighted = on ${esc(who)} lists`}
  let h='',letter='';
  for(const b of list){const L=aiOnly?'Best matches for your description':(bSort==='cheap'||bSort==='dear')?(()=>{const i=infoOf(b.n);if(!i||i.lo==null)return 'Price not known';const band=PBANDS.find(([,,l,h])=>i.lo>=l&&i.lo<h);return 'Starting '+band[1].replace('Under ','under ')})():bSort==='most'?((watchCount[bkey(b.n)]||[]).length?'With watches':'No watches yet'):b.n[0].toUpperCase().normalize('NFD')[0];if(L!==letter){if(letter)h+='</div>';letter=L;h+=`<h3 class="letter">${esc(L)}</h3><div class="bgrid">`}
    const k=bkey(b.n), ws=watchCount[k]||[], r=infoOf(b.n);
    const call=cnt(ws);
    const tags=!call.all?`<p class="brk">0 watches on our lists</p>`:`<div class="counts" role="list">`+[['All',call],...PEOPLE.map(p=>[p,cnt(ws,p)])].map(([lab,c])=>`<div role="listitem" class="cnum ${c.all?'':'zero'} ${lab==='All'?'':'p-'+lab}" title="${esc(brk(c)||'None')}"><b>${c.all}</b><span>${lab==='All'?'Our list':lab}</span></div>`).join('')+`</div>${call.all?`<p class="brk">${PEOPLE.map(p=>{const c=cnt(ws,p);return c.all?`${p}: ${brk(c)}`:''}).filter(Boolean).map(esc).join(' · ')}</p>`:''}`;
    const site=r&&r.u?`<a class="lnk" href="${esc(r.u)}" target="_blank" rel="noopener">Website ↗</a>`:`<a class="lnk" href="https://www.google.com/search?q=${encodeURIComponent(b.n+' watches official site')}" target="_blank" rel="noopener">Find site ↗</a>`;
    const mine=bWho==='all'?call.all:cnt(ws,bWho).all;
    h+=`<div class="btile${mine?' has':''}"><div class="bn">${esc(b.n)}${b._missing?' <span class="miss">not on Brands tab</span>':''}</div>${r?`<div class="meta"><span>${esc(r.c)}</span><span class="tag">${MVL(r.m)}</span>${r.lo!=null?`<span class="tag" title="Typical price of their mechanical watches, new">${esc(priceTxt(r))}</span>`:''}${r.k?`<span class="tag">${esc((KINDS.find(x=>x[0]===r.k)||[,''])[1])}</span>`:''}</div>${r.f?`<p class="kf">Known for: ${esc([...r.f].map(c=>(KNOWN.find(x=>x[0]===c)||[,''])[1]).join(', '))}</p>`:''}${r.cx?`<p class="kf">Complications: ${esc([...r.cx].map(c=>(CXS.find(x=>x[0]===c)||[,''])[1].replace(/ \(.*/,'')).join(', '))}</p>`:''}${r.mt||r.sz?`<p class="kf">${r.sz?'Sizes: '+esc([...r.sz].map(c=>(SZS.find(x=>x[0]===c)||[,''])[1].split(' ')[0].toLowerCase()).join(', ')):''}${r.mt?(r.sz?' · ':'')+'Cases: steel, '+esc([...r.mt].map(c=>(MTS.find(x=>x[0]===c)||[,''])[1].toLowerCase()).join(', ')):''}</p>`:''}${r.mv?`<p class="kf">Movements: ${esc([...r.mv].map(c=>(MVS.find(x=>x[0]===c)||[,''])[1].replace(/ \(.*/,'')).join(', '))}</p>`:''}<div hidden></div><p class="bd">${esc(r.t)}</p>`:''}${tags}${site}</div>`;}
  if(letter)h+='</div>';
  $('bList').innerHTML=h||'<p class="empty">No brands match.</p>';
}

/* ---------- describe-it search (asks Claude) ---------- */
let aiOnly=false, aiRank=new Map(), aiRes=null, aiBusy=false, sampleRef=null, aiCtl=null, recent=[];
const RKEY='wc-ai-recent';
try{recent=JSON.parse(localStorage.getItem(RKEY)||'[]')||[]}catch(e){recent=[]}
const tagNames=(s,list)=>[...(s||'')].map(c=>(list.find(x=>x[0]===c)||[,''])[1]).filter(Boolean).join(', ');
function catalogueLine(b){const i=infoOf(b.n)||{};const ws=watchCount[bkey(b.n)]||[];
  return [b.n,i.c||'',i.lo!=null?`$${i.lo}-${isFinite(i.hi)&&i.hi<1e6?i.hi:'+'}`:'',(KINDS.find(x=>x[0]===i.k)||[,''])[1],MVL(i.m).toLowerCase(),
    'known for: '+tagNames(i.f,KNOWN),'complications: '+(tagNames(i.cx,CXS)||'none noted'),'cases: steel'+(i.mt?', '+tagNames(i.mt,MTS):''),'sizes: '+tagNames(i.sz,SZS),'movements: '+tagNames(i.mv,MVS),
    ws.length?'on our lists: '+ws.length:'not on our lists','about: '+String(i.t||'').slice(0,220)].join(' | ')}
function renderAI(){
  const box=$('aiOut');if(!box)return;
  if(aiBusy){box.innerHTML='<p class="actmsg">Looking through the brands…</p>';return}
  if(!aiRes){box.innerHTML='';return}
  if(aiRes.err){box.innerHTML=`<p class="actmsg err">${esc(aiRes.err)}</p>`;return}
  const m=aiRes.matches||[], o=aiRes.others||[];
  box.innerHTML=`<div class="aires"><p>${esc(aiRes.summary||'')}</p>
   ${m.length?`<ol class="ailist">${m.map(x=>`<li><button class="ainame" data-aijump="${esc(x.brand)}">${esc(x.brand)}</button>${x.model?` <span class="sub">· ${esc(x.model)}</span>`:''}${(()=>{const i=infoOf(x.brand);return i&&/^https:\/\//.test(i.u||'')?` · <a class="lnk" href="${esc(i.u)}" target="_blank" rel="noopener">Website ↗</a>`:` · <a class="lnk" href="https://www.google.com/search?q=${encodeURIComponent(x.brand+' watches official site')}" target="_blank" rel="noopener">Find site ↗</a>`})()}<br><span>${esc(x.why||'')}</span></li>`).join('')}</ol>`:''}
   ${o.length?`<p class="sub"><b>Worth a look, not in your list yet:</b> ${o.map(x=>`${esc(x.brand)}${x.why?' ('+esc(x.why)+')':''}`).join('; ')}</p>`:''}
   <div class="actrow">${m.length?`<button class="mv${aiOnly?'':' go'}" data-aionly>${aiOnly?'Show all brands again':'Show only these '+m.length+' below'}</button>`:''}<button class="mv ghost" data-aiclear>Clear</button></div>
   <p class="sub tiny">Claude picked these from the brand descriptions and tags on this page, so check each brand's website.</p></div>`;
}
function renderRecent(){const el=$('aiRecent');if(!el)return;el.innerHTML=recent.length?'<span class="sub">Recent:</span>'+recent.slice(0,8).map((r,i)=>`<button class="clear" data-airecent="${i}" title="${esc(r.q)}">${esc(r.q.length>48?r.q.slice(0,46)+'…':r.q)}</button>`).join(''):''}
async function runAI(q){
  if(!q.trim())return;
  if(!sampleRef){aiRes={err:'Describe-it search works when this page is open in Claude.'};renderAI();return}
  const pool=brandRows().filter(b=>brandPass(b));
  if(!pool.length){aiRes={err:'Your filters leave no brands to search. Clear some filters first.'};renderAI();return}
  aiBusy=true;aiOnly=false;renderAI();renderBrands();
  if(aiCtl)aiCtl.abort();aiCtl=new AbortController();
  const prompt=`You help a watch collector in Israel find watch brands. He describes the watch he wants. Pick the brands from the CATALOGUE that are most likely to make a watch like that, best first, at most 12. Use only exact brand names from the catalogue in "matches". For each, give one short sentence on why, and name a specific model if you know a good one. If nothing fits well, say so honestly in the summary. You may add up to 3 brands that are NOT in the catalogue under "others" if they fit very well.
Reply with JSON only, in this shape: {"summary":"one or two sentences","matches":[{"brand":"","model":"","why":""}],"others":[{"brand":"","why":""}]}

WHAT HE WANTS: ${q}

CATALOGUE (${pool.length} brands; price is the typical new price of their mechanical watches in US dollars):
${pool.map(catalogueLine).join('\n')}`;
  try{
    let r;
    if(typeof sampleRef.json==='function')r=await sampleRef.json(prompt,{modelTier:'default',signal:aiCtl.signal});
    else{const t=await sampleRef(prompt,{modelTier:'default',signal:aiCtl.signal});r=JSON.parse(String(t.text||'').replace(/^[^{]*/,'').replace(/[^}]*$/,''))}
    if(typeof r==='string')r=JSON.parse(r);
    const names=new Map(brandRows().map(b=>[bkey(b.n),b.n]));
    const matches=(Array.isArray(r&&r.matches)?r.matches:[]).filter(x=>x&&names.has(bkey(x.brand))).map(x=>({brand:names.get(bkey(x.brand)),model:String(x.model||''),why:String(x.why||'')}));
    aiRes={summary:String(r&&r.summary||''),matches,others:(Array.isArray(r&&r.others)?r.others:[]).slice(0,3).map(x=>({brand:String(x&&x.brand||''),why:String(x&&x.why||'')})).filter(x=>x.brand)};
    aiRank=new Map(matches.map((x,i)=>[bkey(x.brand),i]));aiOnly=matches.length>0;
    recent=[{q,res:aiRes,at:Date.now()},...recent.filter(x=>x.q!==q)].slice(0,12);try{localStorage.setItem(RKEY,JSON.stringify(recent))}catch(e){}
    if(db){try{await db.collection('searches').doc(String(Date.now())).set({q,res:aiRes,at:new Date().toISOString()})}catch(e){}}
  }catch(e){if(e&&e.name==='AbortError'){aiBusy=false;return}
    aiRes={err:e&&e.code==='not_granted'?'Describe-it search needs your permission for this page to ask Claude.':e&&e.code==='rate_limited'?'Too many searches just now. Try again in a minute.':'The search did not work this time. Try again or reword it.'}}
  aiBusy=false;renderAI();renderRecent();renderBrands();
}
document.addEventListener('submit',e=>{if(e.target.id==='aiForm'){e.preventDefault();runAI($('aiQ').value)}});
document.addEventListener('click',e=>{
  const j=e.target.closest('[data-aijump]');if(j){const t=[...document.querySelectorAll('#bList .btile')].find(x=>x.querySelector('.bn')&&x.querySelector('.bn').firstChild.textContent===j.dataset.aijump);if(t){t.scrollIntoView({behavior:'smooth',block:'center'});t.classList.add('flash');setTimeout(()=>t.classList.remove('flash'),1600)}return}
  if(e.target.closest('[data-aionly]')){aiOnly=!aiOnly;renderAI();renderBrands();return}
  if(e.target.closest('[data-aiclear]')){aiRes=null;aiOnly=false;aiRank=new Map();$('aiQ').value='';renderAI();renderBrands();return}
  const rc=e.target.closest('[data-airecent]');if(rc){const r=recent[+rc.dataset.airecent];if(r){$('aiQ').value=r.q;aiRes=r.res;aiRank=new Map((r.res.matches||[]).map((x,i)=>[bkey(x.brand),i]));aiOnly=aiRank.size>0;renderAI();renderBrands()}}
});
(async()=>{try{sampleRef=window.claude&&claude.use?await claude.use('sample'):null}catch(e){sampleRef=null}
  const n=$('aiNote');if(n)n.textContent=sampleRef?'':'Describe-it search works when this page is open in Claude.'})();
renderRecent();

/* ---------- review ---------- */
const G=Object.fromEntries(D.review.groups);
let dec={}, rview='todo', db=null, mode='local';
const LS='watch-brand-review-v1';
try{dec=JSON.parse(localStorage.getItem(LS)||'{}')||{}}catch(e){dec={}}
const saveLocal=()=>{try{localStorage.setItem(LS,JSON.stringify(dec))}catch(e){}};
for(const [c,n] of D.review.groups){const o=document.createElement('option');o.value=c;o.textContent=n;$('rg').appendChild(o)}
const price=p=>'$'.repeat(p)+'<i>'+'$'.repeat(5-p)+'</i>';
function rrow(b){const d=dec[b.id]||'';
  const site=b.u?`<a class="web" href="${esc(b.u)}" target="_blank" rel="noopener">Website ↗</a>`:`<a class="web find" href="https://www.google.com/search?q=${encodeURIComponent(b.n+' watches official site')}" target="_blank" rel="noopener">Find site ↗</a>`;
  return `<div class="row ${d}" data-id="${esc(b.id)}"><div><div class="nm">${esc(b.n)}</div><div class="meta"><span>${esc(b.c)}</span><span class="tag">${MVL(b.m)}</span><span class="price">${price(b.p)}</span></div><div class="t">${esc(b.t)}</div></div>
  <div class="act">${site}${d==='added'?'<span class="done">✓ Added to sheet</span>':`<button class="b-add" data-a="add" aria-pressed="${d==='add'}">${d==='add'?'✓ Will add':'Add'}</button><button class="b-skip" data-a="skip" aria-pressed="${d==='skip'}">${d==='skip'?'Skipped':'Skip'}</button>`}</div></div>`}
function rmatch(b){const q=$('rq').value.trim().toLowerCase(),g=$('rg').value,m=$('rm').value,p=$('rp').value,d=dec[b.id];
  if(rview==='todo'&&d)return false;if(rview!=='todo'&&rview!=='all'&&d!==rview)return false;
  if(g&&b.g!==g)return false;if(m&&b.m!==m)return false;if(p&&String(b.p)!==p)return false;
  if(q&&!(b.n+' '+b.c+' '+b.t).toLowerCase().includes(q))return false;return true}
function renderReview(){const shown=RB.filter(rmatch);let h='';
  for(const [c,n] of D.review.groups){const rs=shown.filter(b=>b.g===c);if(rs.length)h+=`<h2 class="grp">${esc(n)}<small>${rs.length}</small></h2>`+rs.map(rrow).join('')}
  const msg={todo:'Nothing left to review here.',add:'Nothing waiting. Brands you mark Add show up here until Claude adds them to your sheet.',added:'Nothing added to the sheet yet.',skip:'Nothing skipped yet.',all:'No brands match.'};
  $('rList').innerHTML=h||`<p class="empty">${msg[rview]}</p>`;
  const c=k=>RB.filter(b=>dec[b.id]===k).length, a=c('add'),s=c('skip'),x=c('added'),t=RB.length;
  [['rsLeft',t-a-s-x],['rsAdd',a],['rsDone',x],['rsSkip',s],['rcTodo',t-a-s-x],['rcAdd',a],['rcDone',x],['rcSkip',s],['rcAll',t]].forEach(([id,v])=>$(id).textContent=v);
  dial(a+x,s,t)}
function dial(a,s,t){const na=Math.round(a/t*60),ns=Math.round((a+s)/t*60);let h='<circle cx="100" cy="100" r="96" fill="none" stroke="var(--ink)" stroke-width="2"/>';
  for(let i=0;i<60;i++){const g=i/60*2*Math.PI-Math.PI/2,big=i%5===0,r1=big?72:78;h+=`<line x1="${(100+r1*Math.cos(g)).toFixed(1)}" y1="${(100+r1*Math.sin(g)).toFixed(1)}" x2="${(100+90*Math.cos(g)).toFixed(1)}" y2="${(100+90*Math.sin(g)).toFixed(1)}" stroke="${i<na?'var(--blue)':i<ns?'var(--skip)':'var(--line)'}" stroke-width="${big?4:2.5}" stroke-linecap="round"/>`}
  h+=`<text x="100" y="100" text-anchor="middle" font-size="40" font-weight="800" fill="var(--ink)">${a+s}</text><text x="100" y="124" text-anchor="middle" font-size="13" fill="var(--mute)">of ${t} decided</text>`;$('rDial').innerHTML=h}
function docFor(b,v){return {brand:b.n,country:b.c,movement:MVL(b.m),decision:v,at:new Date().toString()}}
async function setDec(id,a){const prev=dec[id];if(prev==='added')return;const next=prev===a?null:a;if(next)dec[id]=next;else delete dec[id];saveLocal();renderReview();
  if(mode==='db'&&db){const b=RB.find(x=>x.id===id);try{if(next)await db.collection('decisions').doc(id).set(docFor(b,next));else await db.collection('decisions').doc(id).delete()}catch(e){$('rWarn').style.display='block'}}}


/* ---------- rates & savings (from the sheet) ---------- */
let savEdit=false, savMsg=null, ratesFrom='snapshot';
function renderSettings(){
  const box=$('wSettings');if(!box)return;
  const r=S.rates, fmt=x=>x?(+x).toFixed(x<1?3:3).replace(/0+$/,'').replace(/\.$/,''):'–';
  const src=ratesFrom==='sheet'?'Live from your sheet (Google Finance).':'From the copy saved on 6 Dec 2026; they update when the sheet is connected.';
  const sav=savEdit?`<form id="savForm" class="savform"><label>₪ <input id="savIn" type="number" min="0" step="100" inputmode="numeric" value="${esc(S.saving||0)}"></label><button class="mv go" type="submit">Save</button><button class="mv ghost" type="button" data-savcancel>Cancel</button></form>`
    :`<b>${ils(S.saving||0)}</b> <button class="mv ghost sm" data-savedit>Change</button>`;
  box.innerHTML=`<div class="rs"><div class="rsi"><span class="sub">Josh's savings for a watch</span><div>${sav}</div>${savMsg?`<p class="actmsg ${savMsg.err?'err':''}">${esc(savMsg.text)}</p>`:''}</div>
   <div class="rsi"><span class="sub">Exchange rates (₪ per unit)</span><div class="rates">CHF <b>${fmt(r.CHF)}</b> · USD <b>${fmt(r.USD)}</b> · EUR <b>${fmt(r.EUR)}</b> · HKD <b>${fmt(r.HKD)}</b></div><p class="sub tiny">${esc(src)}</p></div>
   <div class="rsi"><span class="sub">Shipping, VAT, duties</span><div><b>${esc(S.duty)}%</b> when bought abroad</div></div></div>`;
}
async function saveSaving(v){
  savMsg=null;
  if(mcpRef){try{await mcpRef.callTool('Google Sheets','update_spreadsheet',{spreadsheetId:SHEET,requests:[{updateCells:{range:{sheetId:TAB_ID.Watches,startRowIndex:1,endRowIndex:2,startColumnIndex:29,endColumnIndex:30},rows:[{values:[{userEnteredValue:{numberValue:v}}]}],fields:'userEnteredValue'}}]});
      S.saving=v;savEdit=false;toast(`Josh's savings set to ${ils(v)} in the sheet.`);try{await mcpRef.invalidate('Google Sheets','get_values')}catch(e){}}
    catch(e){savMsg={err:true,text:ERRTXT[e&&e.code]||(e&&e.message)||'Could not update the sheet; nothing was changed.'}}}
  else{S.saving=v;savEdit=false;savMsg={text:'Saved on this page only. Open it in Claude with Google Sheets on to save it to the sheet.'};if(db){try{await db.collection('settings').doc('main').set({rates:S.rates,duty:S.duty,saving:S.saving})}catch(e){}}}
  route();
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-savedit]')){savEdit=true;savMsg=null;renderSettings();const i=$('savIn');if(i){i.focus();i.select()}return}
  if(e.target.closest('[data-savcancel]')){savEdit=false;savMsg=null;renderSettings();return}
});
document.addEventListener('submit',e=>{if(e.target.id==='savForm'){e.preventDefault();const v=parseFloat($('savIn').value);saveSaving(v>=0?v:0)}});

/* ---------- add / edit a watch (with the price calculation) ---------- */
const STYLES=['Chronograph','Digital','Diver','Dress','Field','GMT','Pilot','Sport'], LEVELS=['Casual','Tool','Luxury'];
const FEATS=['Automatic','Hand Wind','Hacking','Micro-rotor','COSC','Quartz','Solar','Digital','Bluetooth','Spring Drive'];
const CURS=[['ILS','₪ Shekels'],['USD','$ US dollars'],['EUR','€ Euros'],['CHF','CHF Swiss francs'],['HKD','HK$ HK dollars']];
const CURFMT={ILS:'[$₪]#,##0',USD:'[$$]#,##0',EUR:'[$€]#,##0',CHF:'"CHF"#,##0',HKD:'"HK$"#,##0'};
const CURPRE={ILS:'₪',USD:'$',EUR:'€',CHF:'CHF',HKD:'HK$'};
const RATECELL={CHF:'$Z$1',USD:'$AB$1',EUR:'$Z$2',HKD:'$AB$2'};
let editing=null; // null = new, else the watch
const uniq=a=>[...new Set(a.filter(Boolean))].sort((x,y)=>x.localeCompare(y));
function fld(label,id,val,attrs=''){return `<label>${label}<input id="${id}" value="${esc(val??'')}" ${attrs}></label>`}
function openForm(w){
  editing=w||null; const all=[...WATCHES,...OOF];
  const g=k=>w?(w[k]||''):'';
  const cat=(g('Category')||'').split(' '), feats=w?w._mv:[];
  const owned=w&&w._owned;
  const lists={brands:uniq([...D.brands.map(b=>b.n),...all.map(x=>x._brand)]),from:uniq(['Israel','Switzerland','USA','Germany','France','Japan','UK','Hong Kong','Amazon',...all.map(x=>x['Available From'])])};
  for(const k of ['Lume','Crystal','Band Material','Band Style','Crown','Dial Color','Date?','Accuracy','Reserve/Battery'])lists[k]=uniq(all.map(x=>x[k]));
  const dl=(id,arr)=>`<datalist id="${id}">${arr.map(v=>`<option value="${esc(v)}">`).join('')}</datalist>`;
  $('addDlg').innerHTML=`<div class="dlgbox"><form id="addForm" novalidate>
  <div class="dlghead"><h2 id="addTitle">${w?'Edit watch':'Add a watch'}</h2><button type="button" class="mv ghost" data-close>Close</button></div>
  <div class="dlgbody">${w?'':`<div class="nlbox"><label for="nlIn">Just describe the watch</label><div class="nlrow"><textarea id="nlIn" rows="2" placeholder="e.g. Christopher Ward C1 Moonphase 37mm on leather for Doug's wishlist · or · I bought a Hamilton Khaki Field 38 yesterday in Israel for 2,100 shekels"></textarea><div class="nlbtns"><button type="button" class="mv" id="nlAsk" title="Claude researches it and adds the full row to the sheet, usually within the hour">Ask Claude to add it</button><button type="button" class="mv ghost" id="nlGo" title="Fill in this form right now (needs an AI key on the website)">Fill in the form now</button></div></div><p class="actmsg">Ask Claude: it looks up the official specs and price and adds the watch for you within about an hour. Or fill in the form now and check it yourself.</p><p id="nlMsg" class="actmsg" role="status"></p></div>`}<div class="fcol">
   <fieldset><legend>The watch</legend><div class="fgrid">
    ${fld('Brand *','fBrand',g('Brand')||'','list="dlBrands" required autocomplete="off"')}${fld('Model *','fModel',g('Model'),'required')}
    <label>For *<select id="fWho">${PEOPLE.map(p=>`<option ${(w?w._who:(person!=='all'?person:((window.__wcUser&&window.__wcUser().name)||'Josh')))===p?'selected':''}>${p}</option>`).join('')}</select></label>
    <label>Status<select id="fStatus" ${w&&w._oof?'disabled':''}><option value="wish" ${!owned?'selected':''}>On wishlist</option><option value="own" ${owned?'selected':''}>Owned</option></select></label>
    <label id="fDateL" ${owned?'':'hidden'}>Date bought<input id="fDate" type="date" value="${esc(owned?w['Acquired/Wish']:todayISO())}"></label>
    <label>Style<select id="fStyle">${STYLES.map(s=>`<option ${cat[0]===s?'selected':''}>${s}</option>`).join('')}</select></label>
    <label>Level<select id="fLevel">${LEVELS.map(s=>`<option ${cat[1]===s?'selected':''}>${s}</option>`).join('')}</select></label>
    ${fld('Model number','fRef',g('Model Number'))}${fld('Web page','fWeb',g('Web Page'),'type="url" placeholder="https://…"')}
   </div></fieldset>
   <fieldset><legend>Movement</legend><div class="feats">${FEATS.map(f=>`<label class="ck"><input type="checkbox" value="${esc(f)}" ${feats.includes(f)?'checked':''}> ${esc(f)}</label>`).join('')}</div><div class="fgrid">
    ${fld('Calibre','fCal',g('Movement Number'))}${fld('Accuracy','fAcc',g('Accuracy'),'list="dlAccuracy" placeholder="-5 to +5 sec/day"')}${fld('Power reserve / battery','fRes',g('Reserve/Battery'),'list="dlReserve" placeholder="80 hours power"')}</div></fieldset>
   <fieldset><legend>Case, dial and band</legend><div class="fgrid">
    ${fld('Case (mm)','fCase',g('Case (mm)'),'inputmode="decimal"')}${fld('Lug-to-lug (mm)','fL2L',g('Lug-to-Lug (mm)'),'inputmode="decimal"')}${fld('Thickness (mm)','fThick',g('Thickness (mm)'),'inputmode="decimal"')}${fld('Lug width (mm)','fLugW',g('Lug Width (mm)'),'inputmode="decimal"')}
    ${fld('Water resistance (m)','fWater',g('Water'),'inputmode="numeric"')}${fld('Dial colour','fDial',g('Dial Color'),'list="dlDial Color"')}${fld('Lume','fLume',g('Lume'),'list="dlLume"')}${fld('Date','fDateW',g('Date?'),'list="dlDate?"')}
    ${fld('Crystal','fCrys',g('Crystal'),'list="dlCrystal"')}${fld('Crown','fCrown',g('Crown'),'list="dlCrown"')}${fld('Band material','fBand',g('Band Material'),'list="dlBand Material"')}${fld('Band style','fBandS',g('Band Style'),'list="dlBand Style"')}
   </div></fieldset></div>
   <div class="fcol fprice"><fieldset><legend>Price</legend><div class="fgrid">
    ${fld('Price','fPrice',w&&w._base!=null?w._base:'','type="number" min="0" step="any" inputmode="decimal" placeholder="e.g. 1645"')}
    <label>Currency<select id="fCur">${CURS.map(([v,l])=>`<option value="${v}" ${(w?w._cur:'USD')===v?'selected':''}>${l}</option>`).join('')}</select></label>
    ${fld('Bought from','fFrom',g('Available From')||'','list="dlFrom" placeholder="Israel, USA, Switzerland…"')}
   </div><div id="fOut" class="kres"></div></fieldset></div>
  </div>
  <div class="dlgfoot"><p id="fMsg" class="actmsg" role="status"></p><button type="button" class="mv ghost" data-close>Cancel</button><button type="submit" class="mv go" id="fSave">${w?'Save changes to the sheet':'Add to the sheet'}</button></div>
  ${dl('dlBrands',lists.brands)}${dl('dlFrom',lists.from)}${['Lume','Crystal','Band Material','Band Style','Crown','Dial Color','Date?'].map(k=>dl('dl'+k,lists[k])).join('')}${dl('dlAccuracy',lists['Accuracy'])}${dl('dlReserve',lists['Reserve/Battery'])}
  </form></div>`;
  $('addDlg').hidden=false;document.body.classList.add('noscroll');
  formCalc();setTimeout(()=>{const f=$('fBrand');if(f&&!w)f.focus()},30);
}
function closeForm(){$('addDlg').hidden=true;$('addDlg').innerHTML='';document.body.classList.remove('noscroll');editing=null}
function formCalc(){
  const out=$('fOut');if(!out)return;
  const base=parseFloat($('fPrice').value), cur=$('fCur').value, from=$('fFrom').value.trim(), abroad=from?from.toLowerCase()!=='israel':cur!=='ILS';
  const c=isFinite(base)?calc(base,cur,abroad):null, who=$('fWho').value, own=$('fStatus').value==='own';
  if(!c){out.innerHTML='<p class="empty">Type a price to see the all-in cost.</p>';return}
  const need=c.all-(S.saving||0);
  out.innerHTML=`<div class="kbig"><span>All-in</span><b>${ils(c.all)}</b><em>${usd(c.usd)}</em></div><table class="spec">
   <tr><th>Price in shekels</th><td>${ils(c.ils)}${cur!=='ILS'?` <span class="sub">at ${esc(S.rates[cur])}</span>`:''}</td></tr>
   <tr><th>Shipping, VAT, duties</th><td>${abroad?ils(c.ship)+` <span class="sub">(${esc(S.duty)}%)</span>`:'Included (bought in Israel)'}</td></tr>
   ${who==='Josh'&&!own?`<tr><th>Josh's savings</th><td>${ils(S.saving||0)}</td></tr><tr><th>Needed to buy</th><td>${need<=0?'<b class="buy">Buy now</b>':'<b>'+ils(need)+'</b>'}</td></tr>`:''}</table>`;
}
function readForm(){
  const v=id=>($(id).value||'').trim();
  const feats=[...document.querySelectorAll('#addForm .feats input:checked')].map(x=>x.value);
  const o={Brand:v('fBrand'),Model:v('fModel'),Category:v('fStyle')+' '+v('fLevel'),'Added For':v('fWho'),
    'Acquired/Wish':(editing&&editing._oof)?'Wishlist':(v('fStatus')==='own'?(v('fDate')||todayISO()):'Wishlist'),
    'Model Number':v('fRef'),'Movement Number':v('fCal'),'Movement Type & Features':feats.join(', '),Accuracy:v('fAcc'),'Reserve/Battery':v('fRes'),
    'Dial Color':v('fDial'),Lume:v('fLume'),'Date?':v('fDateW'),Crystal:v('fCrys'),'Band Material':v('fBand'),'Band Style':v('fBandS'),Crown:v('fCrown'),
    Water:v('fWater'),'Case (mm)':v('fCase'),'Lug-to-Lug (mm)':v('fL2L'),'Lug Width (mm)':v('fLugW'),'Thickness (mm)':v('fThick'),'Web Page':v('fWeb'),
    'Available From':v('fFrom')};
  const p=parseFloat(v('fPrice'));o._price=isFinite(p)?p:null;o._cur=v('fCur');
  if(!o['Available From'])o['Available From']=o._cur==='ILS'?'Israel':'';
  return o;
}
const COLS=['Brand','Model','Category','Added For','Acquired/Wish','Model Number','Movement Number','Movement Type & Features','Accuracy','Reserve/Battery','Dial Color','Lume','Date?','Crystal','Band Material','Band Style','Crown','Water','Case (mm)','Lug-to-Lug (mm)','Lug Width (mm)','Thickness (mm)','Web Page','Available From'];
const NUMCOLS=new Set(['Water','Case (mm)','Lug-to-Lug (mm)','Lug Width (mm)','Thickness (mm)']);
const serialOf=iso=>{const [y,m,d]=iso.split('-').map(Number);return (Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000};
function rowCells(o,r,tab){
  const P=tab==='Watches'?'':'Watches!', abroad=(o['Available From']||'').toLowerCase()!=='israel';
  const cells=COLS.map(k=>{const s=o[k]??'';if(!s)return {};
    if(k==='Acquired/Wish'&&/^\d{4}-\d{2}-\d{2}$/.test(s))return {userEnteredValue:{numberValue:serialOf(s)}};
    if(NUMCOLS.has(k)&&/^-?\d+(\.\d+)?$/.test(s))return {userEnteredValue:{numberValue:parseFloat(s)}};
    return {userEnteredValue:{stringValue:s}}});
  if(o._price==null){cells.push({},{},{},{},{},{});return cells}
  const z=o._cur==='ILS'?`=Y${r}`:`=Y${r}*${P}${RATECELL[o._cur]}`;
  cells.push({userEnteredValue:{numberValue:o._price}},{userEnteredValue:{formulaValue:z}},
    abroad?{userEnteredValue:{formulaValue:`=Z${r}*${S.duty/100}`}}:{userEnteredValue:{stringValue:'Included'}},
    {userEnteredValue:{formulaValue:abroad?`=Z${r}+AA${r}`:`=Z${r}`}},
    {userEnteredValue:{formulaValue:`=AB${r}/${P}$AB$1`}},
    {userEnteredValue:{formulaValue:`=IF(D${r}<>"Josh",D${r},IF(E${r}<>"Wishlist","Owned",IF(AB${r}-${P}$AD$2<=0,"BUY NOW",AB${r}-${P}$AD$2)))`}});
  return cells;
}
function fmtReqs(sheetId,ri,o){const r=[{repeatCell:{range:{sheetId,startRowIndex:ri,endRowIndex:ri+1,startColumnIndex:24,endColumnIndex:25},cell:{userEnteredFormat:{numberFormat:{type:'CURRENCY',pattern:CURFMT[o._cur]}}},fields:'userEnteredFormat.numberFormat'}}];
  if(/^\d{4}-/.test(o['Acquired/Wish']))r.push({repeatCell:{range:{sheetId,startRowIndex:ri,endRowIndex:ri+1,startColumnIndex:4,endColumnIndex:5},cell:{userEnteredFormat:{numberFormat:{type:'DATE',pattern:'yyyy-mm-dd'}}},fields:'userEnteredFormat.numberFormat'}});return r}
const lastRow=vals=>{let last=2;vals.forEach((r,i)=>{if(i>=3&&r&&String(r[0]||'').trim())last=i});return last};
const sortReq=(sheetId,end)=>({sortRange:{range:{sheetId,startRowIndex:3,endRowIndex:end,startColumnIndex:0,endColumnIndex:30},sortSpecs:[{dimensionIndex:0,sortOrder:'ASCENDING'},{dimensionIndex:4,sortOrder:'ASCENDING'}]}});
async function brandReqs(name){
  const r=await mcpRef.callTool('Google Sheets','get_values',{spreadsheetId:SHEET,range:"'Brands'!A1:A900"});const vals=valuesOf(r&&r.payload)||[];
  const n=s=>String(s||'').trim().toLowerCase();if(vals.some((x,i)=>i>=3&&x&&n(x[0])===n(name)))return [];
  const BID=2113067422,last=lastRow(vals);
  return [{insertDimension:{range:{sheetId:BID,dimension:'ROWS',startIndex:3,endIndex:4},inheritFromBefore:false}},
    {updateCells:{start:{sheetId:BID,rowIndex:3,columnIndex:0},rows:[{values:[{userEnteredValue:{stringValue:name}}]}],fields:'userEnteredValue'}},
    {sortRange:{range:{sheetId:BID,startRowIndex:3,endRowIndex:last+2,startColumnIndex:0,endColumnIndex:27},sortSpecs:[{dimensionIndex:0,sortOrder:'ASCENDING'}]}}];
}
async function saveWatch(o){
  if(!mcpRef)throw new Error('The website can only change your sheet when it is open in Claude with the Google Sheets connector on.');
  const n=s=>String(s??'').trim().toLowerCase();
  const tab=editing&&editing._oof?'Out of Favor':'Watches', sid=TAB_ID[tab];
  const vals=await readTab(tab); let requests=[];
  if(!editing){
    if(vals.some((r,i)=>i>=3&&r&&n(r[0])===n(o.Brand)&&n(r[1])===n(o.Model)&&n(r[3])===n(o['Added For'])))throw new Error(`${o.Brand} ${o.Model} is already on ${o['Added For']}'s list in the sheet.`);
    const last=lastRow(vals);
    requests=[{insertDimension:{range:{sheetId:sid,dimension:'ROWS',startIndex:3,endIndex:4},inheritFromBefore:false}},
      {updateCells:{start:{sheetId:sid,rowIndex:3,columnIndex:0},rows:[{values:rowCells(o,4,tab)}],fields:'userEnteredValue'}},...fmtReqs(sid,3,o),sortReq(sid,last+2)];
  }else{
    const hits=[];vals.forEach((r,i)=>{if(i>=3&&r&&n(r[0])===n(editing._brand)&&n(r[1])===n(editing['Model'])&&n(r[3])===n(editing['Added For']))hits.push(i)});
    if(hits.length!==1)throw new Error(hits.length?`This watch is in the ${tab} tab more than once, so nothing was changed.`:`Couldn't find this watch on the ${tab} tab. Press Refresh and try again.`);
    const ri=hits[0];
    requests=[{updateCells:{start:{sheetId:sid,rowIndex:ri,columnIndex:0},rows:[{values:rowCells(o,ri+1,tab)}],fields:'userEnteredValue'}},...fmtReqs(sid,ri,o),sortReq(sid,lastRow(vals)+1)];
  }
  if(!D.brands.some(b=>bkey(b.n)===bkey(o.Brand)))requests=[...requests,...await brandReqs(o.Brand)];
  await mcpRef.callTool('Google Sheets','update_spreadsheet',{spreadsheetId:SHEET,requests});
}
function localRow(o){const r={...o};delete r._price;delete r._cur;
  if(o._price!=null)r['Price/Currency']=CURPRE[o._cur]+Math.round(o._price).toLocaleString('en-US');return r}
async function submitForm(){
  const o=readForm(), msg=$('fMsg');
  if(!o.Brand||!o.Model){msg.className='actmsg err';msg.textContent='Brand and model are needed.';return}
  if(o.Brand&&!o['Available From']&&o._price!=null){msg.className='actmsg err';msg.textContent='Say where it is bought from (Israel or another country), so shipping and duties are right.';return}
  $('fSave').disabled=true;msg.className='actmsg';msg.textContent='Saving to the sheet…';
  try{await saveWatch(o);
    const was=editing, row=localRow(o);
    if(was){const nw=prep(row,0,was._oof);nw._i=was._i;if(was._oof)OOF=OOF.map(x=>x===was?nw:x);else WATCHES=WATCHES.map(x=>x===was?nw:x)}
    else{WATCHES=[...WATCHES,{...prep(row,0,false),_i:'n'+Date.now()}]}
    if(!D.brands.some(b=>bkey(b.n)===bkey(o.Brand)))D.brands=[...D.brands,{n:o.Brand,j:'',d:'',p:''}];
    const missing=was?[]:SPEC_KEYS.filter(k=>!String(o[k]??'').trim()).concat(o._price==null?['Price']:[]);
    let queued=false;if(missing.length){try{queued=await queueComplete(o,missing)}catch(e){}}
    countBrands();closeForm();route();toast(was?`Saved changes to ${o.Brand} ${o.Model}.`:`Added ${o.Brand} ${o.Model} to ${o['Added For']}'s ${/^\d{4}/.test(o['Acquired/Wish'])?'collection':'wishlist'}.`+(queued?' Claude will fill in the missing details within about an hour.':''));
    try{await mcpRef.invalidate('Google Sheets','get_values')}catch(e){}
  }catch(e){msg.className='actmsg err';msg.textContent=ERRTXT[e&&e.code]||(e&&e.message)||'Something went wrong; nothing was changed.';$('fSave').disabled=false}
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-addwatch]')){openForm(null);return}
  const ed=e.target.closest('[data-edit]');if(ed){const w=findW(ed.dataset.edit);if(w)openForm(w);return}
  if(e.target.closest('#addDlg [data-close]')||e.target.id==='addDlg'){closeForm();return}
});
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#addForm'))formCalc()});
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#nlGo'))describeWatch()});
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#nlAsk'))askClaude()});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-cancelreq]');if(b)cancelReq(b.dataset.cancelreq)});
const SPEC_KEYS=['Model Number','Movement Number','Movement Type & Features','Accuracy','Reserve/Battery','Dial Color','Lume','Date?','Crystal','Band Material','Band Style','Crown','Water','Case (mm)','Lug-to-Lug (mm)','Lug Width (mm)','Thickness (mm)','Web Page','Available From'];
async function queueComplete(o,missing){
  const s=await reqStore();if(!s)return false;
  const me=(window.__wcUser&&window.__wcUser().name)||'';
  await s.collection('requests').doc('r'+Date.now()).set({type:'complete',text:`Fill in the missing details for ${o.Brand} ${o.Model}${o['Model Number']?' ('+o['Model Number']+')':''}`,
    brand:o.Brand,model:o.Model,ref:o['Model Number']||'',forWho:o['Added For'],from:me,missing,status:'pending',at:new Date().toISOString()});
  return true;
}
/* ---------- "Ask Claude" queue (stored in the sheet's SiteData tab; a scheduled Claude task picks it up) ---------- */
let reqDb=null, reqs=[];
async function reqStore(){if(reqDb)return reqDb;try{if(window.claude&&claude.use)reqDb=await claude.use('db')}catch(e){reqDb=null}return reqDb}
async function askClaude(){
  const txt=($('nlIn').value||'').trim(), msg=$('nlMsg');
  if(!txt){msg.className='actmsg err';msg.textContent='Describe the watch first.';$('nlIn').focus();return}
  const s=await reqStore();if(!s){msg.className='actmsg err';msg.textContent='Can\'t reach the sheet right now. Try again in a moment.';return}
  const me=(window.__wcUser&&window.__wcUser().name)||'';
  const forWho=$('fWho')?$('fWho').value:'', status=$('fStatus')?$('fStatus').value:'wish';
  const id='r'+Date.now();
  $('nlAsk').disabled=true;msg.className='actmsg';msg.textContent='Sending to Claude…';
  try{await s.collection('requests').doc(id).set({text:txt,from:me,forWho,list:status==='own'?'collection':'wishlist',status:'pending',at:new Date().toISOString()});
    closeForm();toast('Sent to Claude. It will be added to the sheet within about an hour.');}
  catch(e){msg.className='actmsg err';msg.textContent='Couldn\'t send: '+((e&&e.message)||e);$('nlAsk').disabled=false}
}
async function cancelReq(id){const s=await reqStore();if(!s)return;try{await s.collection('requests').doc(id).delete()}catch(e){toast('Couldn\'t cancel that request.')}}
function renderReqs(){
  const show=reqs.filter(r=>r.status==='pending'||((r.status==='done'||r.status==='failed')&&Date.now()-Date.parse(r.doneAt||r.at)<3*86400000))
    .sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  const lab={pending:'Waiting for Claude',working:'Claude is on it',done:'Added',failed:'Couldn\'t add'};
  const h=show.length?`<h3>Requests to Claude</h3><ul>${show.map(r=>`<li><span class="st ${esc(r.status)}">${esc(lab[r.status]||r.status)}</span><span class="rt">${esc(r.text)}${r.note?` <span class="sub">— ${esc(r.note)}</span>`:''}</span>${r.status==='pending'?`<button data-cancelreq="${esc(r.id)}">Cancel</button>`:''}</li>`).join('')}</ul>`:'';
  document.querySelectorAll('[data-reqs]').forEach(el=>el.innerHTML=h);
}
(async()=>{const s=await reqStore();if(!s)return;
  s.collection('requests').onSnapshot(snap=>{const was=reqs.filter(r=>r.status==='pending').map(r=>r.id);
    reqs=snap.docs.map(d=>({id:d.id,...(d.data()||{})}));renderReqs();
    if(was.some(id=>{const r=reqs.find(x=>x.id===id);return r&&r.status==='done'})&&mcpRef){try{mcpRef.invalidate('Google Sheets','get_values')}catch(e){}}},()=>{})})();
document.addEventListener('keydown',e=>{if(e.target.id==='nlIn'&&e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();describeWatch()}});
let nlBusy=false;
async function describeWatch(){
  const txt=($('nlIn').value||'').trim(), msg=$('nlMsg');if(!txt||nlBusy)return;
  if(!sampleRef){msg.className='actmsg err';msg.textContent='Looking watches up needs AI, which isn\'t available here.';return}
  nlBusy=true;$('nlGo').disabled=true;msg.className='actmsg';msg.textContent='Looking it up on the web… this can take 20–40 seconds.';
  const me=(window.__wcUser&&window.__wcUser().name)||'Josh';
  const prompt=`You fill in a watch-collection form. Today is ${todayISO()}. The person typing is ${me}. People: ${PEOPLE.join(', ')}. They live in Israel.
Request: """${txt}"""
Look up the exact watch on the brand's official website (search the web), and use the official specs and current official price. If a size, strap or colour is named, use that variant.
Return JSON with these keys (use "" when unknown, never guess numbers):
{"who": one of ${JSON.stringify(PEOPLE)} (default "${me}"; "my" means ${me}),
"status": "wish" or "own" ("own" if they bought/own it),
"date": "YYYY-MM-DD" purchase date if owned (resolve words like "yesterday" from today's date), else "",
"brand": official brand name, "model": model name incl. size/variant,
"style": one of ${JSON.stringify(STYLES)}, "level": one of ${JSON.stringify(LEVELS)},
"ref": reference/model number, "web": official product page URL,
"feats": array from ${JSON.stringify(FEATS)} that apply,
"calibre": movement name, "accuracy": like "-5 to +10 sec/day", "reserve": like "38 hours power" or "3 years battery",
"case": diameter mm number, "l2l": lug-to-lug mm number, "thick": thickness mm number, "lugw": lug width mm number, "water": water resistance in metres number,
"dial": dial colour, "lume": lume type or "None", "datew": "Date" or "No date", "crystal": e.g. "Sapphire", "crown": "Screw Down" or "Push/Pull",
"band": band material e.g. "316L SS" or "Leather", "bandStyle": e.g. "Linked bracelet",
"price": number (the price they said they paid, else the official price), "currency": one of ${JSON.stringify(CURS.map(c=>c[0]))},
"from": country it's bought from (e.g. "Israel" if bought locally, else the seller's country), "note": one short sentence about anything uncertain}`;
  try{
    let r; if(typeof sampleRef.web==='function')r=await sampleRef.web(prompt);
    else if(typeof sampleRef.json==='function')r=await sampleRef.json(prompt,{modelTier:'default'});
    else{const t=await sampleRef(prompt,{modelTier:'default'});const s=String(t.text||'');r=JSON.parse(s.slice(s.indexOf('{'),s.lastIndexOf('}')+1))}
    fillForm(r||{});msg.className='actmsg';msg.textContent='Filled in. Check the details'+(r&&r.note?' ('+r.note+')':'')+', then add it.';
  }catch(e){msg.className='actmsg err';msg.textContent=(e&&e.message)||'That didn\'t work. Try again.';if(e&&e.noKey&&window.__wcAiKeyDialog)window.__wcAiKeyDialog()}
  finally{nlBusy=false;const b=$('nlGo');if(b)b.disabled=false}
}
function fillForm(r){
  const set=(id,v)=>{const el=$(id);if(el&&v!==undefined&&v!==null&&String(v).trim()!=='')el.value=String(v).trim()};
  const pick=(id,v,list)=>{const el=$(id);if(!el||!v)return;const m=list.find(x=>x.toLowerCase()===String(v).toLowerCase());if(m)el.value=m};
  if(r.who)pick('fWho',r.who,PEOPLE);
  if(r.status==='own'||r.status==='wish'){$('fStatus').value=r.status;$('fDateL').hidden=r.status!=='own'}
  if(/^\d{4}-\d{2}-\d{2}$/.test(r.date||''))set('fDate',r.date);
  set('fBrand',r.brand);set('fModel',r.model);pick('fStyle',r.style,STYLES);pick('fLevel',r.level,LEVELS);
  set('fRef',r.ref);if(/^https?:\/\//.test(r.web||''))set('fWeb',r.web);
  if(Array.isArray(r.feats))document.querySelectorAll('#addForm .feats input').forEach(c=>{c.checked=r.feats.some(f=>String(f).toLowerCase()===c.value.toLowerCase())});
  set('fCal',r.calibre);set('fAcc',r.accuracy);set('fRes',r.reserve);
  for(const [id,k] of [['fCase','case'],['fL2L','l2l'],['fThick','thick'],['fLugW','lugw'],['fWater','water']]){const n=parseFloat(r[k]);if(isFinite(n))set(id,n)}
  set('fDial',r.dial);set('fLume',r.lume);set('fDateW',r.datew);set('fCrys',r.crystal);set('fCrown',r.crown);set('fBand',r.band);set('fBandS',r.bandStyle);
  const pr=parseFloat(String(r.price??'').replace(/[^\d.]/g,''));if(isFinite(pr))set('fPrice',pr);
  if(r.currency)pick('fCur',r.currency,CURS.map(c=>c[0]));set('fFrom',r.from);
  formCalc();
}
document.addEventListener('change',e=>{if(e.target.id==='fStatus'){$('fDateL').hidden=e.target.value!=='own';formCalc()}});
document.addEventListener('submit',e=>{if(e.target.id==='addForm'){e.preventDefault();submitForm()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('addDlg').hidden)closeForm()});

/* ---------- live sync with the Google Sheet ---------- */
const SHEET='1Bwz0rn60zRBPw3Y2-xIzHdboQcTo1VuIir17XvKQUoA';
const SRC={watches:"'Watches'!A3:AD300",oof:"'Out of Favor'!A3:AD300",brands:"'Brands'!A3:D800",top:"'Watches'!Y1:AD2"};
const live={watches:null,oof:null,brands:null,top:null}; let liveErr=null, mcpRef=null;
function valuesOf(p){if(typeof p==='string'){try{p=JSON.parse(p)}catch(e){return null}}if(p&&p.content&&!p.values)p=p.content;return p&&Array.isArray(p.values)?p.values:(p&&Array.isArray(p)?p:null)}
function toRows(vals){if(!vals||!vals.length)return [];const hdr=vals[0].map(x=>String(x).trim());return vals.slice(1).filter(r=>r&&String(r[0]||'').trim()).map(r=>Object.fromEntries(hdr.map((h,i)=>[h,String(r[i]??'').trim()])))}
function setSync(){const el=$('sync');const L=['watches','oof','brands'].map(k=>live[k]);const n=L.filter(Boolean).length;
  if(n===3){const t=Math.min(...L.map(x=>x.at));el.className='sync ok';el.innerHTML=`<span class="dot"></span>Live from your Google Sheet · updated ${esc(new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}))} <button id="syncNow" class="clear">Refresh now</button>`}
  else if(liveErr){const m={needs_reauth:'Reconnect Google Sheets in claude.ai Settings → Connectors to see live data.',server_not_connected:'Add the Google Sheets connector in claude.ai Settings → Connectors to see live data.',not_in_manifest:'Reading the sheet is turned off for this page.',blocked_by_policy:'Your organization blocks reading the sheet from this page.',approval_required:'This page needs your OK to read the sheet.',selection_required:'Choose which Google Sheets connector to use when claude.ai asks.',unavailable:''}[liveErr]??'The sheet could not be read just now.';
    el.className='sync';el.innerHTML=`Showing the copy saved on 6 Dec 2026. ${esc(m)}${liveErr==='approval_required'?' <button id="syncAsk" class="clear">Allow and load</button>':''}`}
  else {el.className='sync';el.textContent='Showing the copy saved on 6 Dec 2026 · checking the sheet…'}}
function applyLive(){
  if(live.watches){WATCHES=toRows(live.watches.v).map((w,i)=>prep(w,i,false))}
  if(live.oof){OOF=toRows(live.oof.v).map((w,i)=>prep(w,i,true))}
  if(live.brands){D.brands=live.brands.v.slice(1).filter(r=>r&&String(r[0]||'').trim()).map(r=>({n:String(r[0]).trim()}))}
  if(live.top){const v=live.top.v||[], g=(r,c)=>num((v[r]||[])[c]);
    const R={CHF:g(0,1),USD:g(0,3),EUR:g(1,1),HKD:g(1,3)};
    const best={};for(const w of WATCHES.concat(OOF)){const p=num(w['Price/Currency']),z=num(w['Price in Shekels']);if(w._cur!=='ILS'&&p>0&&z>0&&(!best[w._cur]||p>best[w._cur].p))best[w._cur]={p,r:z/p}}
    for(const k of ['CHF','USD','EUR','HKD']){const x=best[k]?best[k].r:R[k];if(x>0)S.rates[k]=best[k]&&R[k]&&Math.abs(best[k].r-R[k])/R[k]>0.02?R[k]:x}
    const s=g(1,5);S.saving=s>0?s:0;ratesFrom='sheet'}
  countBrands();setSync();route()}
function onEv(key){return ev=>{if(ev.type==='data'){const v=valuesOf(ev.result&&ev.result.payload);if(v){live[key]={v,at:(ev.result.cache&&ev.result.cache.storedAt)||Date.now()};liveErr=null;applyLive()}}
  else {const c=ev.error&&ev.error.code;if(['needs_reauth','server_not_connected','not_in_manifest','blocked_by_policy','approval_required','selection_required'].includes(c)){live[key]=null;liveErr=c;applyLive()}else{liveErr=liveErr||c||'upstream_error';setSync()}}}}
(async()=>{setSync();try{mcpRef=window.claude&&claude.use?await claude.use('mcp'):null}catch(e){mcpRef=null}
  if(!mcpRef){liveErr='unavailable';setSync();return}
  for(const k of Object.keys(SRC))mcpRef.watchTool('Google Sheets','get_values',{spreadsheetId:SHEET,range:SRC[k]},onEv(k),{refetchInterval:300000,cache:{staleTime:60000,gcTime:3600000}})})();
document.addEventListener('click',async e=>{
  if(e.target.closest('#syncNow')&&mcpRef){e.target.textContent='Refreshing…';try{await mcpRef.invalidate('Google Sheets','get_values')}catch(x){}}
  if(e.target.closest('#syncAsk')&&mcpRef){for(const k of Object.keys(SRC)){try{const r=await mcpRef.callTool('Google Sheets','get_values',{spreadsheetId:SHEET,range:SRC[k]});onEv(k)({type:'data',result:r})}catch(x){onEv(k)({type:'error',error:x})}}}});

/* ---------- routing & events ---------- */
const VIEWS=['collection','wishlists','oof','brands','review'];
function route(){let v=location.hash.replace('#','');if(v==='calculator')v='wishlists';if(!VIEWS.includes(v))v='collection';
  VIEWS.forEach(x=>{$('v-'+x).hidden=x!==v;document.querySelector(`.nav a[href="#${x}"]`).setAttribute('aria-current',x===v?'page':'false')});
  $('personBar').hidden=!(v==='collection'||v==='wishlists'||v==='oof');
  if(v==='collection')renderCollection();if(v==='wishlists')renderWish();if(v==='oof')renderOof();if(v==='brands')renderBrands();if(v==='review')renderReview()}
window.addEventListener('hashchange',route);
document.querySelectorAll('#personBar button').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.p===person);b.addEventListener('click',()=>{person=b.dataset.p;localSet('wc-person',person);document.querySelectorAll('#personBar button').forEach(x=>x.setAttribute('aria-pressed',x===b));route()})});
document.addEventListener('click',e=>{
  const f=e.target.closest('button.f');if(f){const s=filters[f.dataset.f]||(filters[f.dataset.f]=new Set());s.has(f.dataset.v)?s.delete(f.dataset.v):s.add(f.dataset.v);route();return}
  if(e.target.closest('[data-clear]')){filters={};route();return}
  const bs=e.target.closest('#bStatus button');if(bs){bStatus=bs.dataset.s;document.querySelectorAll('#bStatus button').forEach(x=>x.setAttribute('aria-pressed',x===bs));renderBrands();return}
  const bw=e.target.closest('#bWho button');if(bw){bWho=bw.dataset.w;document.querySelectorAll('#bWho button').forEach(x=>x.setAttribute('aria-pressed',x===bw));renderBrands();return}
  const rt=e.target.closest('.rtab');if(rt){rview=rt.dataset.v;document.querySelectorAll('.rtab').forEach(x=>x.setAttribute('aria-pressed',x===rt));renderReview();return}
  const ra=e.target.closest('#rList button[data-a]');if(ra){setDec(ra.closest('.row').dataset.id,ra.dataset.a)}});
['cSort','wSort','oSort'].forEach(id=>$(id).addEventListener('change',e=>{sortBy=e.target.value;['cSort','wSort','oSort'].forEach(x=>{if([...$(x).options].some(o=>o.value===sortBy))$(x).value=sortBy});route()}));
$('bq').addEventListener('input',renderBrands);
['cq','wq','oq'].forEach(id=>$(id).addEventListener('input',route));
['bCountry','bMove'].forEach(id=>$(id).addEventListener('change',renderBrands));
$('bSort').addEventListener('change',e=>{bSort=e.target.value;renderBrands()});
['rq','rg','rm','rp'].forEach(id=>$(id).addEventListener('input',renderReview));
route();

/* ---------- shared review data ---------- */
(async()=>{let ok=false;
  try{if(window.claude&&claude.use)db=await claude.use('db')}catch(e){db=null}
  if(!db){$('rWarn').style.display='block';return}
  const timer=setTimeout(()=>{if(!ok)$('rWarn').style.display='block'},10000);
  db.doc('settings/main').onSnapshot(sn=>{if(sn.exists){const v=sn.data()||{};
      if(ratesFrom!=='sheet'&&v.rates&&typeof v.rates==='object')for(const k of ['CHF','USD','EUR','HKD']){const x=Number(v.rates[k]);if(x>0)S.rates[k]=x}
      if(Number(v.duty)>=0)S.duty=Number(v.duty);
      if(ratesFrom!=='sheet'){const x=Number(v.saving);if(x>=0)S.saving=x}
      route()}},()=>{});
  db.collection('decisions').onSnapshot(snap=>{const remote={};
    for(const d of snap.docs){const v=d.data();if(v&&['add','skip','added'].includes(v.decision)&&RB.some(b=>b.id===d.id))remote[d.id]=v.decision}
    if(!snap.metadata.fromCache){ok=true;clearTimeout(timer);$('rWarn').style.display='none';
      if(mode!=='db'){mode='db';for(const [id,v] of Object.entries(dec)){if(!remote[id]&&v!=='added'){remote[id]=v;const b=RB.find(x=>x.id===id);db.collection('decisions').doc(id).set(docFor(b,v)).catch(()=>{})}}}}
    if(mode==='db'){dec=remote;saveLocal();if(!$('v-review').hidden)renderReview()}},()=>{clearTimeout(timer);$('rWarn').style.display='block'})})();
}
