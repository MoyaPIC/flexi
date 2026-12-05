'use strict';
// The publishable key is public; RLS enforces access to a single user's row.
(() => {
let client=null, config=null, running=false, session=null, conflict=false, starting=false;
const cfgKey='flexi-cloud-config-v1';
const status=t=>$('syncStatus').textContent=t;
const payload=()=>({version:1,categories:state.categories,expenses:state.expenses});
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const identity=()=>config.url+'|'+session.user.id;
const show=()=>{$('cloudSetup').classList.toggle('hide',!!client);$('cloudAuth').classList.toggle('hide',!client||!!session);$('cloudControls').classList.toggle('hide',!session);$('cloudConflict').classList.toggle('hide',!conflict||!session)};
function safeConfig(url,key){
 const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash||!u.hostname.endsWith('.supabase.co'))throw Error('Ingresá la URL HTTPS del proyecto Supabase');
 if(!key||key.startsWith('sb_secret_'))throw Error('Usá únicamente una clave pública');
 if(!key.startsWith('sb_publishable_')){try{let p=key.split('.')[1];let obj=JSON.parse(atob(p.replace(/-/g,'+').replace(/_/g,'/')));if(obj.role!=='anon')throw Error()}catch{throw Error('Clave inválida. Usá publishable o anon, nunca service_role')}}
 return {url:u.origin,key};
}
async function connect(c){
 const mod=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
 config=c;client=mod.createClient(c.url,c.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false},global:{fetch:(input,init={})=>fetch(input,{...init,signal:init.signal||AbortSignal.timeout(25000)})}});
 localStorage.setItem(cfgKey,JSON.stringify(c));
 const {data,error}=await client.auth.getSession();if(error)throw error;session=data.session;show();
 status(session?'Cuenta conectada: '+session.user.email:'Ingresá con la misma cuenta en ambos dispositivos.');
}
async function auth(register){
 if(!client)return;try{
 const email=$('cloudEmail').value.trim(),password=$('cloudPassword').value;
 if(!email||password.length<6)throw Error('Ingresá correo y contraseña (mínimo 6 caracteres)');
 const {data,error}=await (register?client.auth.signUp({email,password}):client.auth.signInWithPassword({email,password}));if(error)throw error;
 $('cloudPassword').value='';session=data.session;show();
 if(!session){status('Revisá tu correo para confirmar la cuenta y luego iniciá sesión.');return}
 status('Cuenta conectada: '+session.user.email);await sync();
 }catch(e){status('Error: '+e.message)}
}
function pristine(){return !state.expenses.length&&same(state.categories.map(c=>c.name),['Alimentación','Transporte','Servicios','Hogar','Salud','Educación','Ocio','Otros'])}
function flagConflict(){conflict=true;show();status('Conflicto: hay versiones distintas. No se sobrescribió ningún dato.')}
async function sync(choice){
 if(running||!client||!session||!state)return;
 if(!navigator.onLine){status('Sin conexión. Los cambios quedan guardados localmente.');return}
 if(!choice&&(!$('add').classList.contains('hide')||busy))return;
 running=true;$('cloudSync').disabled=true;$('cloudLogout').disabled=true;
 try{await serial(async()=>{
  const {data:authData,error:authError}=await client.auth.getSession();if(authError)throw authError;
  session=authData.session;if(!session){conflict=false;show();status('Sesión vencida. Iniciá sesión nuevamente.');return}
  const binding=identity(),meta=state.sync;
  if(meta&&meta.binding!==binding)throw Error('Estos datos locales pertenecen a otra cuenta. No se enviaron a la nube.');
  const {data:remote,error}=await client.from('flexi_sync').select('revision,payload').eq('user_id',session.user.id).maybeSingle();if(error)throw error;
  if(remote&&!validBackup(remote.payload))throw Error('Los datos remotos no tienen un formato compatible.');
  const local=payload(),rev=remote?.revision||0;
  if(remote&&same(local,remote.payload)){
   await persist({...state,sync:{binding,revision:rev,dirty:false}});conflict=false;show();status('Sincronizado · '+new Date().toLocaleTimeString('es-AR'));return;
  }
  if(!choice&&remote&&((!meta&&!pristine())||(meta?.dirty&&meta.revision!==rev))){flagConflict();return}
  if(!choice&&!remote&&meta&&meta.revision>0){flagConflict();return}
  const pull=choice==='remote'||(!choice&&remote&&(!meta||!meta.dirty));
  if(pull){
   if(!remote)throw Error('No hay copia en la nube.');
   if(!$('add').classList.contains('hide')||busy)throw Error('Terminá de editar el gasto antes de sincronizar.');
   await persist({categories:remote.payload.categories,expenses:remote.payload.expenses,sync:{binding,revision:rev,dirty:false}});render();
  }else{
   if(choice==='local'&&!confirm('¿Reemplazar la versión de la nube con los datos de este dispositivo?'))return;
   if(!remote){const {error}=await client.from('flexi_sync').insert({user_id:session.user.id,revision:1,payload:local});if(error){if(error.code==='23505'){flagConflict();return}throw error}}
   else{const {data,error}=await client.from('flexi_sync').update({revision:rev+1,payload:local,updated_at:new Date().toISOString()}).eq('user_id',session.user.id).eq('revision',rev).select('revision').maybeSingle();if(error)throw error;if(!data){flagConflict();return}}
   await persist({...state,sync:{binding,revision:rev+1,dirty:false}});
  }
  conflict=false;show();status('Sincronizado · '+new Date().toLocaleTimeString('es-AR'));
 })}catch(e){status('Sin sincronizar: '+e.message+' · Los datos locales se conservan.')}finally{running=false;$('cloudSync').disabled=false;$('cloudLogout').disabled=false}
}
window.flexiCloudInit=async()=>{
 if(starting)return;starting=true;
 $('cloudConnect').onclick=async()=>{try{await connect(safeConfig($('cloudUrl').value.trim(),$('cloudKey').value.trim()));await sync()}catch(e){client=null;session=null;show();status('Error de conexión: '+e.message)}};
 $('cloudLogin').onclick=()=>auth(false);$('cloudRegister').onclick=()=>auth(true);$('cloudSync').onclick=()=>sync();$('cloudUseRemote').onclick=()=>{if(confirm('¿Reemplazar los datos locales por la versión de la nube? Exportá una copia antes.'))sync('remote')};$('cloudUseLocal').onclick=()=>sync('local');
 $('cloudLogout').onclick=async()=>{if(running)return;try{const {error}=await client.auth.signOut();if(error)throw error;session=null;conflict=false;show();status('Sesión cerrada. Los datos locales se conservan.')}catch(e){status('No se pudo cerrar sesión: '+e.message)}};
 try{const saved=localStorage.getItem(cfgKey);if(saved){const c=JSON.parse(saved);$('cloudUrl').value=c.url;$('cloudKey').value=c.key;await connect(safeConfig(c.url,c.key));await sync()}}catch(e){client=null;session=null;show();status('No se pudo conectar a la nube: '+e.message)}
 setInterval(()=>{if(!conflict)sync()},15000);window.addEventListener('online',()=>sync());document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!conflict)sync()});
 window.flexiScheduleSync=()=>{if(!conflict)setTimeout(()=>sync(),500)};
};
if(typeof state!=='undefined'&&state)window.flexiCloudInit();
})();
