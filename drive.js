'use strict';
(()=>{
const SCOPE='https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email openid';
const API='https://www.googleapis.com/drive/v3',UPLOAD='https://www.googleapis.com/upload/drive/v3/files';
let token='',expires=0,account=null,clientId='',running=false,conflict=false,initialized=false,timer;
const status=t=>$('syncStatus').textContent=t;
const payload=()=>({version:1,categories:state.categories,expenses:state.expenses,splits:state.splits||[]});
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical(x))))),b=>b.toString(16).padStart(2,'0')).join('');
const binding=()=> 'drive|'+clientId+'|'+account.sub;
const ready=()=>!!token&&Date.now()<expires;
const show=()=>{$('driveSync').disabled=!ready()||running;$('driveLogout').disabled=!token||running;$('driveLogin').disabled=running;$('driveConflict').classList.toggle('hide',!conflict);$('driveClient').disabled=!!token;$('driveEmail').disabled=!!token};
function disconnect(){token='';expires=0;account=null;conflict=false;show()}
async function request(url,options={}){
 if(!ready())throw Error('Autorizá nuevamente Google Drive.');
 const res=await fetch(url,{...options,headers:{...options.headers,Authorization:'Bearer '+token},signal:AbortSignal.timeout(90000)});
 if(res.status===401){disconnect();throw Error('Sesión vencida. Volvé a conectar Google Drive.')}
 if(!res.ok)throw Error('Google Drive respondió '+res.status+' '+(await res.text()).slice(0,180));
 return res.json();
}
async function list(){
 const files=[];let page='';
 do{
  const q=new URLSearchParams({spaces:'appDataFolder',q:"name = 'flexi-snapshot-v1.json' and trashed = false",fields:'nextPageToken,files(id,createdTime,appProperties)',pageSize:'1000'});
  if(page)q.set('pageToken',page);
  const x=await request(API+'/files?'+q);files.push(...(x.files||[]));page=x.nextPageToken||'';
 }while(page);
 return files;
}
async function getFile(id){
 const x=await request(API+'/files/'+encodeURIComponent(id)+'?alt=media');
 if(!Array.isArray(x.parents)||!validBackup(x.payload))throw Error('Copia de Drive inválida.');
 return x;
}
async function graph(){
 const files=await list(),used=new Set();
 for(const f of files){const parents=(f.appProperties?.parents||'').split(',').filter(Boolean);for(const p of parents)used.add(p)}
 return files.filter(f=>!used.has(f.id));
}
async function saveSnapshot(data,parents){
 const parentText=parents.join(',');
 if(parentText.length>110)throw Error('Demasiadas versiones en conflicto. Exportá una copia y resolvé el historial manualmente.');
 const boundary='flexi_'+crypto.randomUUID(),meta={name:'flexi-snapshot-v1.json',parents:['appDataFolder'],mimeType:'application/json',appProperties:{parents:parentText||'-',hash:await hash(data)}};
 const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(meta),'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n',JSON.stringify({parents,payload:data}),'\r\n--'+boundary+'--\r\n']);
 return request(UPLOAD+'?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});
}
function pristine(){return !state.expenses.length&&!(state.splits||[]).length&&JSON.stringify(state.categories.map(c=>c.name))===JSON.stringify(['Alimentación','Transporte','Servicios','Hogar','Salud','Educación','Ocio','Otros'])}
function flag(heads){
 conflict=true;const sel=$('driveVersions');sel.replaceChildren();
 for(const h of heads){const o=document.createElement('option');o.value=h.id;o.textContent=new Date(h.createdTime).toLocaleString('es-AR')+' · '+h.id.slice(-6);sel.append(o)}
 show();status('Conflicto: no se sobrescribieron los datos. Elegí una versión o conservá la local.');
}
async function sync(choice){
 if(running||!state||!token)return;
 if(!ready()){disconnect();status('Sesión vencida. Volvé a conectar Google Drive.');return}
 if(!navigator.onLine){status('Sin conexión. Los cambios quedan en el dispositivo.');return}
 if(!$('add').classList.contains('hide')||busy)return;
 running=true;show();
 try{await serial(async()=>{
  const bind=binding(),meta=state.sync?.binding?.startsWith('drive|')?state.sync:null;
  if(meta&&meta.binding!==bind)throw Error('Los datos pertenecen a otra cuenta o proyecto. No se enviaron.');
  const heads=await graph(),ids=heads.map(x=>x.id),data=payload(),localHash=await hash(data);
  let next=data,id;
  if(choice){
   if(choice==='remote'){
    const selected=$('driveVersions').value;if(!ids.includes(selected)){flag(heads);return}
    next=(await getFile(selected)).payload;
   }
   id=(await saveSnapshot(next,ids)).id;
  }else if(heads.length>1){flag(heads);return}
  else if(heads.length===1){
   const h=heads[0],remoteHash=h.appProperties?.hash;
   if(remoteHash===localHash){id=h.id}
   else if(!meta&&!pristine()){flag(heads);return}
   else if(meta?.dirty&&meta.head!==h.id){flag(heads);return}
   else if(meta?.dirty){id=(await saveSnapshot(data,[h.id])).id}
   else {next=(await getFile(h.id)).payload;id=h.id}
  }else{
   if(meta?.head){flag(heads);return}
   id=(await saveSnapshot(data,[])).id;
  }
  if(next!==data&&(!$('add').classList.contains('hide')||busy))throw Error('Terminá de editar el gasto y sincronizá nuevamente.');
  await persist({categories:next.categories,expenses:next.expenses,splits:next.splits||[],sync:{binding:bind,head:id,dirty:false}});
  if(next!==data)render();
  conflict=false;status('Sincronizado con '+account.email+' · '+new Date().toLocaleTimeString('es-AR'));
 })}catch(e){status('Sin sincronizar: '+e.message+' Los datos locales se conservan.')}finally{running=false;show()}
}
function login(){
 if(running)return;
 const id=$('driveClient').value.trim(),email=$('driveEmail').value.trim().toLowerCase();
 if(!/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id)||!email.includes('@')){status('Ingresá el ID de cliente OAuth y tu cuenta de Google.');return}
 if(!window.google?.accounts?.oauth2){status('Google no está disponible. Revisá la conexión y recargá.');return}
 const oauth=google.accounts.oauth2.initTokenClient({client_id:id,scope:SCOPE,include_granted_scopes:false,login_hint:email,prompt:'select_account',callback:async resp=>{
  if(resp.error){status('No se autorizó Google Drive: '+resp.error);return}
  token=resp.access_token;expires=Date.now()+Math.max(0,Number(resp.expires_in)-30)*1000;
  try{
   const user=await request('https://openidconnect.googleapis.com/v1/userinfo');
   if(!user.email_verified||user.email.toLowerCase()!==email||!user.sub)throw Error('Elegí la cuenta exclusiva configurada en Flexi.');
   clientId=id;account=user;localStorage.setItem('flexi-drive-config',JSON.stringify({id,email}));show();status('Conectado a '+user.email);await sync();
  }catch(e){disconnect();status(e.message)}
 },error_callback:e=>status('No se pudo abrir la autorización: '+e.type)});
 oauth.requestAccessToken();
}
window.flexiCloudInit=()=>{
 if(initialized)return;initialized=true;
 try{const c=JSON.parse(localStorage.getItem('flexi-drive-config')||'{}');$('driveClient').value=c.id||'';$('driveEmail').value=c.email||''}catch{}
 $('driveLogin').onclick=login;$('driveSync').onclick=()=>sync();$('driveLogout').onclick=()=>{if(running)return;disconnect();status('Desconectado. Los datos locales se conservan.')};
 $('driveRemote').onclick=()=>{if($('driveVersions').value&&confirm('¿Conservar esta versión de Drive? Exportá una copia local antes.'))sync('remote')};
 $('driveLocal').onclick=()=>{if(confirm('¿Conservar la versión de este dispositivo como versión vigente?'))sync('local')};
 setInterval(()=>{if(!conflict)sync()},30000);
 window.addEventListener('online',()=>{if(!conflict)sync()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!conflict)sync()});
 window.flexiScheduleSync=()=>{clearTimeout(timer);if(!conflict)timer=setTimeout(()=>sync(),1200)};
 show();
};
if(typeof state!=='undefined'&&state)window.flexiCloudInit();
})();
