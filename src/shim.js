/* Standalone mode: when this page is opened outside Claude (e.g. on GitHub Pages),
   provide the same window.claude.use('mcp' | 'db' | 'sample') interface the app uses,
   backed by Google sign-in + the Google Sheets API. Inside Claude, only 'db' is replaced
   so both versions share the same Add/Skip choices (stored in the sheet's SiteData tab). */
(function(){
const SHEET='1Bwz0rn60zRBPw3Y2-xIzHdboQcTo1VuIir17XvKQUoA';
const DATA_TAB='SiteData', DATA_ID=777001;
const ALLOWED=['yehoshua.deitel@gmail.com','dogloose@gmail.com'];
const WHO={'yehoshua.deitel@gmail.com':'Josh','dogloose@gmail.com':'Doug'};
const FB={apiKey:"AIzaSyAFs18HQZFbwr-gQobBg61wbaQLm5wht74",authDomain:"yerushalmi-shiurim.firebaseapp.com",projectId:"yerushalmi-shiurim",storageBucket:"yerushalmi-shiurim.firebasestorage.app",messagingSenderId:"483769000439",appId:"1:483769000439:web:41d9a52ad3bdfdd2ce0ef2"};
const SCOPE='https://www.googleapis.com/auth/spreadsheets';
const TK='wc-gtoken';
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

/* ---------- standalone: Google sign-in ---------- */
let token=null, tokenExp=0, email='', unlocked=false, readyRes, needAuthRes=null;
const ready=new Promise(r=>readyRes=r);
window.__wcUser=()=>({email,name:WHO[email]||''});
try{const t=JSON.parse(localStorage.getItem(TK)||'null');if(t&&t.exp>Date.now()+60000){token=t.token;tokenExp=t.exp;email=t.email||''}}catch(e){}

const css=`#wcGate{position:fixed;inset:0;z-index:50;background:var(--bg,#0f1012);color:var(--ink,#eceae6);display:flex;align-items:center;justify-content:center;padding:24px;font:16px/1.5 Archivo,system-ui,sans-serif}
#wcGate .box{max-width:420px;text-align:center}#wcGate h1{font-size:30px;margin:0 0 8px}#wcGate p{color:var(--mute,#a3a5ab);margin:0 0 18px}
.wcbtn{font:inherit;font-weight:600;min-height:44px;padding:8px 18px;border-radius:999px;border:1px solid var(--ink,#eceae6);background:var(--ink,#eceae6);color:var(--bg,#0f1012);cursor:pointer}
.wcbtn.ghost{background:transparent;color:var(--ink,#eceae6);border-color:var(--line,#2a2c31)}
#wcBar{position:fixed;right:12px;bottom:12px;z-index:30;display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;font:13px/1.3 Archivo,system-ui,sans-serif}
#wcBar .chip{background:var(--tray,#1a1c20);border:1px solid var(--line,#2a2c31);color:var(--ink,#eceae6);border-radius:999px;padding:6px 12px;cursor:pointer;font:inherit;font-weight:600}
#wcExp{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:40;background:var(--ink,#eceae6);color:var(--bg,#0f1012);border-radius:12px;padding:10px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 8px 30px rgba(0,0,0,.3);font:14px/1.3 Archivo,system-ui,sans-serif}
#wcExp button{font:inherit;font-weight:700;border-radius:999px;border:0;padding:6px 12px;cursor:pointer}`;
function addCss(){if(document.getElementById('wcCss'))return;const s=document.createElement('style');s.id='wcCss';s.textContent=css;document.head.appendChild(s)}
function gate(html){addCss();let g=document.getElementById('wcGate');if(!g){g=document.createElement('div');g.id='wcGate';document.body.appendChild(g)}
  g.innerHTML=`<div class="box"><h1>Watch Collection</h1>${html}</div>`;g.hidden=false}
function ungate(){const g=document.getElementById('wcGate');if(g)g.remove()}
function bar(){addCss();let b=document.getElementById('wcBar');if(!b){b=document.createElement('div');b.id='wcBar';document.body.appendChild(b)}
  b.innerHTML=`<button class="chip" id="wcAi" title="Set the AI key used to look up watches">AI key</button><button class="chip" id="wcOut" title="Sign out">${esc(WHO[email]||email)} · Sign out</button>`;
  b.querySelector('#wcOut').onclick=()=>{localStorage.removeItem(TK);firebase.auth().signOut().then(()=>location.reload())};
  b.querySelector('#wcAi').onclick=()=>aiKeyDialog()}

function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
function provider(){const p=new firebase.auth.GoogleAuthProvider();p.addScope(SCOPE);if(email)p.setCustomParameters({login_hint:email});return p}
async function getToken(){
  let res;
  try{res=await firebase.auth().signInWithPopup(provider())}
  catch(e){if(/popup-blocked|operation-not-supported|environment/.test(e.code||'')){await firebase.auth().signInWithRedirect(provider());return}throw e}
  takeResult(res);
}
function takeResult(res){
  if(!res||!res.user)return false;
  const em=String(res.user.email||'').toLowerCase();
  const at=res.credential&&res.credential.accessToken;
  if(!ALLOWED.includes(em)){email=em;denied();return false}
  if(!at)return false;
  email=em;token=at;tokenExp=Date.now()+55*60*1000;
  try{localStorage.setItem(TK,JSON.stringify({token,exp:tokenExp,email}))}catch(e){}
  unlock();return true;
}
function denied(){gate(`<p>You're signed in as <b>${esc(email)}</b>, which doesn't have access to this page.</p><button class="wcbtn" id="wcSw">Use a different account</button>`);
  document.getElementById('wcSw').onclick=()=>{localStorage.removeItem(TK);firebase.auth().signOut().then(()=>{email='';askSignIn()})}}
function askSignIn(again){
  gate(again?`<p>Welcome back${WHO[email]?', '+esc(WHO[email]):''}. Continue with Google to load the sheet.</p><button class="wcbtn" id="wcGo">Continue with Google</button><p style="margin-top:14px"><button class="wcbtn ghost" id="wcSw">Use a different account</button></p>`
    :`<p>Private page for Josh and Doug. Sign in with your Google account to continue.</p><button class="wcbtn" id="wcGo">Sign in with Google</button>`);
  document.getElementById('wcGo').onclick=async()=>{try{await getToken()}catch(e){if(e.code!=='auth/popup-closed-by-user')gate(`<p>Sign-in didn't work: ${esc(e.message||e)}</p><button class="wcbtn" id="wcGo2">Try again</button>`),document.getElementById('wcGo2').onclick=()=>askSignIn(again)}};
  const sw=document.getElementById('wcSw');if(sw)sw.onclick=()=>{localStorage.removeItem(TK);firebase.auth().signOut().then(()=>{email='';askSignIn()})};
}
function unlock(){ungate();const x=document.getElementById('wcExp');if(x)x.remove();bar();
  if(needAuthRes){needAuthRes();needAuthRes=null}
  if(!unlocked){unlocked=true;readyRes()}}
function expired(){
  if(needAuthRes)return new Promise(r=>{const o=needAuthRes;needAuthRes=()=>{o();r()}});
  return new Promise(r=>{needAuthRes=r;addCss();let x=document.getElementById('wcExp');
    if(!x){x=document.createElement('div');x.id='wcExp';document.body.appendChild(x)}
    x.innerHTML=`<span>Your Google session timed out.</span><button id="wcRe">Continue</button>`;
    x.querySelector('#wcRe').onclick=()=>getToken().catch(()=>{})});
}

async function boot(){
  const V='https://www.gstatic.com/firebasejs/10.14.1/';
  try{await loadScript(V+'firebase-app-compat.js');await loadScript(V+'firebase-auth-compat.js')}
  catch(e){gate('<p>Couldn\'t load Google sign-in. Check your connection and reload.</p>');return}
  firebase.initializeApp(FB);
  try{const r=await firebase.auth().getRedirectResult();if(takeResult(r))return}catch(e){}
  firebase.auth().onAuthStateChanged(u=>{
    if(unlocked)return;
    if(!u){email='';localStorage.removeItem(TK);askSignIn();return}
    const em=String(u.email||'').toLowerCase();
    if(!ALLOWED.includes(em)){email=em;denied();return}
    email=em;
    if(token&&tokenExp>Date.now()+60000)unlock();else askSignIn(true);
  });
}
function start(){gate('<p>Loading…</p>');boot()}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start);

/* ---------- Sheets API ---------- */
async function api(method,path,body,retry){
  await ready;
  if(tokenExp<Date.now()+30000)await expired();
  const r=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET}${path}`,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  if(r.status===401&&!retry){tokenExp=0;await expired();return api(method,path,body,true)}
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error((j.error&&j.error.message)||('Google Sheets error '+r.status));
  return j;
}
const watchers=[];
const mcp={
  async callTool(server,tool,args){
    if(tool==='get_values'){const j=await api('GET',`/values/${encodeURIComponent(args.range)}`);return {payload:{values:j.values||[]},cache:{storedAt:Date.now()}}}
    if(tool==='update_spreadsheet'){const j=await api('POST',':batchUpdate',{requests:args.requests});return {payload:j}}
    if(tool==='update_values'){const j=await api('PUT',`/values/${encodeURIComponent(args.range)}?valueInputOption=USER_ENTERED`,{values:args.values});return {payload:j}}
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
