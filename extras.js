'use strict';
(()=>{
let initialized=false;
const media=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){const t=$('theme').value;document.body.classList.toggle('dark',t==='dark'||(t==='system'&&media.matches))}
function addRow(name='',cents=0){
 const row=document.createElement('div');row.className='splitrow';
 const n=document.createElement('input');n.placeholder='Nombre';n.maxLength=80;n.value=name;n.setAttribute('aria-label','Participante');
 const a=document.createElement('input');a.type='number';a.min='0';a.step='0.01';a.inputMode='decimal';a.placeholder='Pagó ($)';a.value=cents?String(cents/100):'';a.setAttribute('aria-label','Importe pagado en pesos');
 const b=document.createElement('button');b.type='button';b.className='danger';b.textContent='×';b.setAttribute('aria-label','Quitar participante');b.onclick=()=>{if($('splitRows').children.length>2){row.remove();invalidate()}};
 row.append(n,a,b);$('splitRows').append(row)
}
function invalidate(){$('splitResult').innerHTML='<p class="muted">Calculá nuevamente para ver el reparto actualizado.</p>'}
function reset(){ $('splitTitle').value='';$('splitRows').replaceChildren();addRow();addRow();invalidate()}
function readPeople(){
 const people=[...$('splitRows').children].map(r=>({name:r.children[0].value.trim(),cents:Math.round(Number(r.children[1].value||0)*100)}));
 if(people.length<2||people.some(p=>!p.name||!Number.isSafeInteger(p.cents)||p.cents<0)||new Set(people.map(p=>p.name.toLocaleLowerCase('es-AR'))).size!==people.length)throw Error('Ingresá nombres distintos y aportes válidos para al menos dos personas.');
 if(!Number.isSafeInteger(people.reduce((n,p)=>n+p.cents,0)))throw Error('El total es demasiado grande.');
 return people
}
function calculate(people){
 const total=people.reduce((n,p)=>n+p.cents,0),base=Math.floor(total/people.length),remainder=total%people.length;
 const balances=people.map((p,i)=>({...p,share:base+(i<remainder?1:0),balance:p.cents-base-(i<remainder?1:0)}));
 const debt=balances.filter(p=>p.balance<0).map(p=>({...p,left:-p.balance})),credit=balances.filter(p=>p.balance>0).map(p=>({...p,left:p.balance})),transfers=[];
 let i=0,j=0;while(i<debt.length&&j<credit.length){const n=Math.min(debt[i].left,credit[j].left);transfers.push({from:debt[i].name,to:credit[j].name,cents:n});debt[i].left-=n;credit[j].left-=n;if(!debt[i].left)i++;if(!credit[j].left)j++}
 return {total,base,remainder,balances,transfers}
}
function display(people,title){
 const r=calculate(people),el=$('splitResult');
 el.innerHTML='<h2>'+esc(title)+'</h2><p>Total: <strong>'+money(r.total)+'</strong></p><p>Por persona: <strong>'+money(r.base)+(r.remainder?' a '+money(r.base+1):'')+'</strong></p>'+r.balances.map(p=>'<div class="entry"><strong>'+esc(p.name)+'</strong><p class="muted">Pagó '+money(p.cents)+' · Parte '+money(p.share)+'</p><span class="'+(p.balance>=0?'income':'outcome')+'">'+(p.balance>0?'Recibe '+money(p.balance):p.balance<0?'Debe '+money(-p.balance):'Saldado')+'</span></div>').join('')+'<h2>Transferencias sugeridas</h2>'+(r.transfers.length?r.transfers.map(t=>'<p>'+esc(t.from)+' → '+esc(t.to)+': <strong>'+money(t.cents)+'</strong></p>').join(''):'<p>Todos están al día.</p>')+'<div class="row"><button id="splitSave">Guardar juntada</button><button class="secondary" id="splitShare">Compartir resultado</button></div>';
 $('splitSave').onclick=async()=>{const g={id:uid(),title,date:iso(new Date()),people};if(await commit({...state,splits:[...(state.splits||[]),g]})){ $('splitSave').disabled=true;notice('Juntada guardada.')}};
 $('splitShare').onclick=async()=>{const text=title+'\nTotal: '+money(r.total)+'\n'+r.balances.map(p=>p.name+': pagó '+money(p.cents)+' | parte '+money(p.share)).join('\n')+'\nTransferencias:\n'+(r.transfers.map(t=>t.from+' paga a '+t.to+' '+money(t.cents)).join('\n')||'Todos al día');try{if(navigator.share){await navigator.share({title,text})}else{await navigator.clipboard.writeText(text);notice('Resultado copiado.')}}catch(e){if(e.name!=='AbortError')notice('No se pudo compartir.',true)}};
}
window.flexiRenderSplits=()=>{
 const el=$('splitHistory');el.innerHTML=(state.splits||[]).slice().reverse().map(g=>'<div class="entry"><strong>'+esc(g.title)+'</strong><p class="muted">'+fmt(g.date)+' · '+g.people.length+' personas · '+money(calculate(g.people).total)+'</p><div class="row"><button class="secondary" data-split-open="'+esc(g.id)+'">Ver / recalcular</button><button class="danger" data-split-delete="'+esc(g.id)+'">Eliminar</button></div></div>').join('')||'<p class="muted">Todavía no hay juntadas guardadas.</p>'
};
window.flexiExtrasInit=()=>{
 if(initialized)return;initialized=true;try{$('theme').value=localStorage.getItem('flexi-theme')||'system'}catch{}applyTheme();
 $('theme').onchange=()=>{applyTheme();try{localStorage.setItem('flexi-theme',$('theme').value)}catch{}};
 media.addEventListener?.('change',applyTheme);
 reset();$('splitRows').addEventListener('input',invalidate);$('splitTitle').addEventListener('input',invalidate);
 $('splitAdd').onclick=()=>{if($('splitRows').children.length<100){addRow();invalidate()}};
 $('splitReset').onclick=reset;
 $('splitCalc').onclick=()=>{try{display(readPeople(),$('splitTitle').value.trim()||'Juntada de amigos')}catch(e){$('splitResult').textContent=e.message}};
 $('splitHistory').onclick=async e=>{const id=e.target.dataset.splitOpen||e.target.dataset.splitDelete;const g=(state.splits||[]).find(x=>x.id===id);if(!g)return;if(e.target.dataset.splitDelete){if(confirm('¿Eliminar la juntada?'))await commit({...state,splits:state.splits.filter(x=>x.id!==id)});return}$('splitTitle').value=g.title;$('splitRows').replaceChildren();g.people.forEach(p=>addRow(p.name,p.cents));display(g.people,g.title)};
 window.flexiRenderSplits();
};
if(typeof state!=='undefined'&&state)window.flexiExtrasInit();
})();