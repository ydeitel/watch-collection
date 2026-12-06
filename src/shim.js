/* Standalone mode: when this page is opened outside Claude (e.g. on GitHub Pages),
   provide the same window.claude.use('mcp' | 'db' | 'sample') interface the app uses,
   backed by Google sign-in + the Google Sheets API. Inside Claude, only 'db' is replaced
   so both versions share the same Add/Skip choices (stored in the sheet's SiteData tab). */
(function(){
const SHEET='1Bwz0rn60zRBPw3Y2-xIzHdboQcTo1VuIir17XvKQUoA';
const DATA_TAB='SiteData', DATA_ID=777001;
const ALLOWED=['yehoshua.deitel@gmail.com','dogloose@gmail.com'];
const WHO={'yehoshua.deitel@gmail.com':'Josh','dogloose@gmail.com':'Doug'};
const SCOPE='https://www.googleapis.com/auth/spreadsheets';
const TK='wc-idtoken';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- a sheet-backed store with the small db API the app uses ---------- */
function makeDb(mcp){
  let rows=null, loading=null; const subs=[];
  const parse=s=>{try{return JSON.parse(s)}catch(e){return null}};
  async function load(){
    if(!loading)loading=(async()=>{try{
      const r=await mcp.callTool('Google Sheets','get_values',{spreadsheetId:SHEET,range:`'${DATA_TAB}'!A1:C3000`});
      let p=r&&r.payload;if(typeof p==='string')p=parse(p);if(p&&p.content&&!p.values)p=p.content;
      rows=(p&&p.values)||[];emit();
    }finally{loading=null}})();
    return loading;
  }
  const list=col=>(rows||[]).map((r,i)=>({i,col:r[0],id:r[1],data:parse(r[2])})).filter(x=>x.col===col&&x.id&&x.data);
  function fire(s){
    if(!rows)return;
    if(s.doc){const [c,id]=s.doc.split('/');const f=list(c).find(x=>x.id===id);
      s.cb({exists:!!f,id,data:()=>f?f.data:undefined,metadata:{fromCache:false}})}
    else{const docs=list(s.col).map(x=>({id:x.id,exists:true,data:()=>x.data}));
      s.cb({docs,size:docs.length,empty:!docs.length,forEach:f=>docs.forEach(f),metadata:{fromCache:false}})}
  }
  function emit(){subs.forEach(fire)}
  let chain=Promise.resolve();
  function write(col,id,data){
    if(col==='searches')return Promise.resolve();
    const job=chain.then(async()=>{
      await load();
      const i=(rows||[]).findIndex(r=>r[0]===col&&r[1]===id);
      const vals=data==null?['','','']:[col,id,JSON.stringify(data)];
      const cells={values:vals.map(v=>({userEnteredValue:{stringValue:v}}))};
      const req=i>=0?{updateCells:{start:{sheetId:DATA_ID,rowIndex:i,columnIndex:0},rows:[cells],fields:'userEnteredValue'}}
        :(data==null?null:{appendCells:{sheetId:DATA_ID,rows:[cells],fields:'userEnteredValue'}});
      if(!req)return;
      await mcp.callTool('Google Sheets','update_spreadsheet',{spreadsheetId:SHEET,requests:[req]});
      if(i>=0)rows[i]=vals;else rows.push(vals);emit();
    });
    chain=job.catch(()=>{});return job;
  }
  const docRef=(col,id)=>({set:d=>write(col,id,d),delete:()=>write(col,id,null),
    get:async()=>{await load();const f=list(col).find(x=>x.id===id);return {exists:!!f,id,data:()=>f?f.data:undefined}},
    onSnapshot(cb,err){const s={doc:col+'/'+id,cb};subs.push(s);if(rows)fire(s);else load().catch(e=>err&&err(e));return ()=>subs.splice(subs.indexOf(s),1)}});
  const db={collection:col=>({doc:id=>docRef(col,id),
      onSnapshot(cb,err){const s={col,cb};subs.push(s);if(rows)fire(s);else load().catch(e=>err&&err(e));return ()=>subs.splice(subs.indexOf(s),1)}}),
    doc:path=>{const [c,id]=path.split('/');return docRef(c,id)},
    _reload:load};
  setInterval(()=>{if(!document.hidden)load().catch(()=>{})},60000);
  return db;
}
window.__makeSheetDb=makeDb;

/* ---------- inside Claude: keep Claude's tools, store choices in the sheet ---------- */
if(window.claude&&typeof window.claude.use==='function'){
  const orig=window.claude.use.bind(window.claude);let dbP=null;
  window.claude.use=async name=>{
    if(name!=='db')return orig(name);
    if(!dbP)dbP=(async()=>{const m=await orig('mcp');if(!m)return orig('db');return makeDb(m)})();
    return dbP;
  };
  return;
}
if(!/^https?:/.test(location.protocol))return;
if(!/(^|\.)github\.io$|^localhost$|^127\.0\.0\.1$|wc-standalone/.test(location.hostname+(location.search.includes('wc-standalone')?' wc-standalone':'')))return;

/* ---------- standalone: "Sign in with Google" (name + email only) ---------- */
/* The page never touches Google Sheets directly: a small Apps Script running as Josh does,
   and it only answers requests carrying a valid Google sign-in for Josh or Doug. */
const CLIENT_ID='634768306030-6vl4k7ka5tl8q1cjs9j0v65llmt3556s.apps.googleusercontent.com';
const SCRIPT_URL='https://script.google.com/macros/s/AKfycbyCvB4PhpOhpdQJbBOidPVV2FW19X0gqTCqjD1OPpB2JZNpKZcDiR8e1pkvaWxrT26N/exec';
const PEOPLE_EMAIL={Josh:'yehoshua.deitel@gmail.com',Doug:'dogloose@gmail.com'};
let idToken='', tokenExp=0, email='', unlocked=false, readyRes, waiters=[], gsiReady=null, wantWho='';
const ready=new Promise(r=>readyRes=r);
window.__wcUser=()=>({email,name:WHO[email]||''});
const jwt=t=>{try{return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))))}catch(e){return null}};
const lastWho=()=>{try{return localStorage.getItem('wc-who')||''}catch(e){return ''}};
try{const t=JSON.parse(localStorage.getItem(TK)||'null');if(t&&t.exp>Date.now()+120000&&ALLOWED.includes(t.email)){idToken=t.token;tokenExp=t.exp;email=t.email}}catch(e){}

const css=`#wcGate{position:fixed;inset:0;z-index:50;background:var(--bg,#0f1012);color:var(--ink,#eceae6);display:flex;align-items:center;justify-content:center;padding:24px;font:16px/1.5 Archivo,system-ui,sans-serif}
#wcGate .box{max-width:440px;text-align:center}#wcGate h1{font-size:30px;margin:0 0 8px}#wcGate p{color:var(--mute,#a3a5ab);margin:0 0 18px}
#wcGate .row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}#wcGBtn{display:flex;justify-content:center;margin-top:16px;min-height:44px}
.wcbtn{font:inherit;font-weight:600;min-height:44px;padding:8px 20px;border-radius:999px;border:1px solid var(--ink,#eceae6);background:var(--ink,#eceae6);color:var(--bg,#0f1012);cursor:pointer}
.wcbtn.ghost{background:transparent;color:var(--ink,#eceae6);border-color:var(--line,#2a2c31)}
.wclink{background:none;border:0;color:var(--mute,#a3a5ab);text-decoration:underline;font:inherit;font-size:14px;cursor:pointer;margin-top:14px}
#wcBar{position:fixed;right:12px;bottom:12px;z-index:30;display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;font:13px/1.3 Archivo,system-ui,sans-serif}
#wcBar .chip{background:var(--tray,#1a1c20);border:1px solid var(--line,#2a2c31);color:var(--ink,#eceae6);border-radius:999px;padding:6px 12px;cursor:pointer;font:inherit;font-weight:600}
#wcExp{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:40;background:var(--tray,#1a1c20);color:var(--ink,#eceae6);border:1px solid var(--line,#2a2c31);border-radius:12px;padding:10px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 8px 30px rgba(0,0,0,.3);font:14px/1.3 Archivo,system-ui,sans-serif}`;
function addCss(){if(document.getElementById('wcCss'))return;const s=document.createElement('style');s.id='wcCss';s.textContent=css;document.head.appendChild(s)}
function gate(html){addCss();let g=document.getElementById('wcGate');if(!g){g=document.createElement('div');g.id='wcGate';document.body.appendChild(g)}
  g.innerHTML=`<div class="box"><h1>Watch Collection</h1>${html}</div>`;g.hidden=false;return g}
function ungate(){const g=document.getElementById('wcGate');if(g)g.remove()}
function signOut(){try{google.accounts.id.disableAutoSelect()}catch(e){}try{localStorage.removeItem(TK);localStorage.removeItem('wc-who')}catch(e){}location.reload()}
function bar(){addCss();let b=document.getElementById('wcBar');if(!b){b=document.createElement('div');b.id='wcBar';document.body.appendChild(b)}
  b.innerHTML=`<button class="chip" id="wcAi" title="Set the AI key used to look up watches">AI key</button><button class="chip" id="wcOut" title="Sign out">${esc(WHO[email]||email)} · Sign out</button>`;
  b.querySelector('#wcOut').onclick=signOut;b.querySelector('#wcAi').onclick=()=>aiKeyDialog()}
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}

function onCred(r){
  const c=r&&r.credential, p=c&&jwt(c);
  if(!p){return}
  const em=String(p.email||'').toLowerCase();
  if(!ALLOWED.includes(em)){try{google.accounts.id.disableAutoSelect()}catch(e){}
    chooser(`${esc(em)} doesn't have access to this page. Pick Josh or Doug and use that Gmail account.`);return}
  idToken=c;email=em;tokenExp=Number(p.exp)*1000;
  try{localStorage.setItem(TK,JSON.stringify({token:idToken,exp:tokenExp,email}));localStorage.setItem('wc-who',WHO[em])}catch(e){}
  const w=waiters;waiters=[];w.forEach(f=>f());
  unlock();
}
function init(who){
  const hint=PEOPLE_EMAIL[who]||PEOPLE_EMAIL[lastWho()]||'';
  google.accounts.id.initialize({client_id:CLIENT_ID,callback:onCred,auto_select:true,use_fedcm_for_prompt:true,cancel_on_tap_outside:false,itp_support:true,context:'signin',...(hint?{login_hint:hint}:{})});
}
function prompt(who,onFail){
  init(who);
  try{google.accounts.id.prompt(n=>{try{if(n.isNotDisplayed&&n.isNotDisplayed()||n.isSkippedMoment&&n.isSkippedMoment())onFail&&onFail()}catch(e){}})}catch(e){onFail&&onFail()}
}
function googleButton(el,who){
  init(who);
  try{google.accounts.id.renderButton(el,{theme:'filled_black',size:'large',shape:'pill',text:'continue_with'})}catch(e){}
}
function chooser(err){
  const w=lastWho();
  if(w&&!err){
    const g=gate(`<p>Signing you in as ${esc(w)}…</p><div id="wcGBtn"></div><button class="wclink" id="wcOther">Not ${esc(w)}?</button>`);
    prompt(w,()=>{});googleButton(g.querySelector('#wcGBtn'),w);
    g.querySelector('#wcOther').onclick=()=>{try{localStorage.removeItem('wc-who');google.accounts.id.disableAutoSelect()}catch(e){}chooser()};
    return;
  }
  const g=gate(`<p>${err?err:'Private page for Josh and Doug. Who are you?'}</p><div class="row"><button class="wcbtn" data-who="Josh">I'm Josh</button><button class="wcbtn" data-who="Doug">I'm Doug</button></div><div id="wcGBtn"></div>`);
  g.querySelectorAll('[data-who]').forEach(b=>b.onclick=()=>{wantWho=b.dataset.who;
    const box=g.querySelector('#wcGBtn');box.innerHTML='';
    prompt(wantWho,()=>{});googleButton(box,wantWho);
    g.querySelector('p').textContent=`Continue as ${wantWho} with Google:`;g.querySelector('.row').remove();});
}
function unlock(){ungate();const x=document.getElementById('wcExp');if(x)x.remove();bar();
  if(!unlocked){unlocked=true;readyRes()}}
function refresh(){
  // get a fresh sign-in quietly; if Google can't do it silently, show a one-click bar
  return new Promise(res=>{waiters.push(res);if(waiters.length>1)return;
    prompt(WHO[email]||lastWho(),()=>{addCss();let x=document.getElementById('wcExp');
      if(!x){x=document.createElement('div');x.id='wcExp';document.body.appendChild(x)}
      x.innerHTML=`<span>Please confirm it's you</span><div id="wcExpBtn"></div>`;googleButton(x.querySelector('#wcExpBtn'),WHO[email]||lastWho())});
  });
}
async function boot(){
  try{await loadScript('https://accounts.google.com/gsi/client')}
  catch(e){gate('<p>Couldn\'t load Google sign-in. Check your connection and reload.</p>');return}
  if(idToken&&tokenExp>Date.now()+120000){init(WHO[email]);unlock();return}
  chooser();
}
function start(){gate('<p>Loading…</p>');boot()}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start);

/* ---------- sheet access through the Apps Script ---------- */
async function call(op,args,retry){
  await ready;
  if(tokenExp<Date.now()+60000)await refresh();
  const r=await fetch(SCRIPT_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({idToken,op,...args})});
  const j=await r.json().catch(()=>({error:'server',message:'Bad response from the sheet script ('+r.status+')'}));
  if(j&&j.error==='auth'&&!retry){tokenExp=0;await refresh();return call(op,args,true)}
  if(j&&j.error==='denied'){chooser(esc(j.message||'No access.'));throw new Error(j.message||'No access')}
  if(j&&j.error)throw new Error(j.message||'Sheet error');
  return j;
}
const watchers=[];
const mcp={
  async callTool(server,tool,args){
    if(tool==='get_values'){const j=await call('get',{range:args.range});return {payload:{values:j.values||[]},cache:{storedAt:Date.now()}}}
    if(tool==='update_spreadsheet'){const j=await call('batchUpdate',{requests:args.requests});return {payload:j}}
    throw new Error('Not supported here: '+tool);
  },
  watchTool(server,tool,args,cb,opts){
    const run=()=>this.callTool(server,tool,args).then(r=>cb({type:'data',result:r}),e=>cb({type:'error',error:e}));
    watchers.push(run);run();setInterval(()=>{if(!document.hidden)run()},(opts&&opts.refetchInterval)||300000);
    return ()=>{};
  },
  async invalidate(){await Promise.all(watchers.map(f=>f()))}
};
const db=makeDb(mcp);

/* ---------- AI (for "describe a watch" and describe-it search) ---------- */
async function aiKey(){const d=await db.doc('settings/ai').get();return d.exists?(d.data()||{}).key||'':''}
function aiKeyDialog(){
  addCss();let x=document.getElementById('wcKey');if(x)x.remove();
  x=document.createElement('div');x.id='wcKey';x.className='dlg';x.style.cssText='position:fixed;inset:0;z-index:45;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';
  x.innerHTML=`<div style="background:var(--bg);color:var(--ink);border-radius:16px;max-width:520px;width:100%;padding:20px;font:15px/1.5 Archivo,system-ui,sans-serif">
   <h2 style="margin:0 0 8px;font-size:22px">AI key</h2>
   <p style="color:var(--mute);margin:0 0 12px">Used to look up a watch when you describe it. Paste a free Google Gemini key (from aistudio.google.com, starts with "AIza") or a Claude API key (starts with "sk-ant-"). It's saved in your Google Sheet, so it works for both of you.</p>
   <input id="wcKeyIn" type="password" autocomplete="off" placeholder="Paste key" style="font:inherit;width:100%;box-sizing:border-box;min-height:44px;border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--bg);color:var(--ink)">
   <p id="wcKeyMsg" style="color:var(--mute);margin:8px 0 0;min-height:1.5em"></p>
   <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="wcbtn ghost" id="wcKeyX">Close</button><button class="wcbtn" id="wcKeyS">Save</button></div></div>`;
  document.body.appendChild(x);
  aiKey().then(k=>{document.getElementById('wcKeyMsg').textContent=k?'A key is saved ('+(k.startsWith('sk-ant')?'Claude':'Gemini')+', ending …'+k.slice(-4)+'). Paste a new one to replace it.':'No key saved yet.'}).catch(()=>{});
  x.querySelector('#wcKeyX').onclick=()=>x.remove();
  x.querySelector('#wcKeyS').onclick=async()=>{const k=document.getElementById('wcKeyIn').value.trim();const m=document.getElementById('wcKeyMsg');
    if(!k){m.textContent='Paste a key first.';return}m.textContent='Saving…';
    try{await db.doc('settings/ai').set({key:k,at:new Date().toISOString()});m.textContent='Saved.';setTimeout(()=>x.remove(),700)}catch(e){m.textContent='Couldn\'t save: '+(e.message||e)}};
}
window.__wcAiKeyDialog=aiKeyDialog;
function jsonFrom(t){t=String(t||'');const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<a)throw new Error('The AI reply had no data in it. Try again.');return JSON.parse(t.slice(a,b+1))}
async function ask(prompt,{web=false,signal}={}){
  const key=await aiKey();
  if(!key){const e=new Error('Add an AI key first (the "AI key" button at the bottom right).');e.noKey=true;throw e}
  if(key.startsWith('sk-ant')){
    const body={model:'claude-sonnet-5-5',max_tokens:4000,messages:[{role:'user',content:prompt}]};
    if(web)body.tools=[{type:'web_search_20250305',name:'web_search',max_uses:5}];
    const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal,headers:{'x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true','content-type':'application/json'},body:JSON.stringify(body)});
    const j=await r.json();if(!r.ok)throw new Error((j.error&&j.error.message)||'Claude API error '+r.status);
    return (j.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('\n');
  }
  const body={contents:[{role:'user',parts:[{text:prompt}]}]};
  if(web)body.tools=[{google_search:{}}];else body.generationConfig={responseMimeType:'application/json'};
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${encodeURIComponent(key)}`,{method:'POST',signal,headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json();if(!r.ok)throw new Error((j.error&&j.error.message)||'Gemini error '+r.status);
  return ((j.candidates||[])[0]?.content?.parts||[]).map(p=>p.text||'').join('\n');
}
const sample=async(prompt,o={})=>({text:await ask(prompt,o)});
sample.json=async(prompt,o={})=>jsonFrom(await ask(prompt+'\n\nReply with only the JSON object.',o));
sample.web=async(prompt,o={})=>jsonFrom(await ask(prompt+'\n\nReply with only the JSON object.',{...o,web:true}));

window.claude={standalone:true,use:async name=>{
  if(name==='mcp'){await ready;return mcp}
  if(name==='db'){await ready;return db}
  if(name==='sample'){return sample}
  return null;
}};
})();
