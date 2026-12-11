(() => {
 'use strict';
 const states={pendiente:'Sin asignar',asignado:'Asignado',aceptado:'Aceptado',concertado:'Cita concertada',en_curso:'En curso',material:'Pendiente de material',cliente:'Pendiente del cliente',terminado:'Terminado',cerrado:'Cerrado',cancelado:'Cancelado'};
 const payments={pendiente:'Pendiente de cobro',parcial:'Cobro parcial',cobrado:'Cobrado',no_procede:'No procede'};
 const euros=c=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format((Number(c)||0)/100);
 const money=v=>{const s=String(v??'').trim().replace(',','.');if(!s)return 0;if(!/^\d+(\.\d{1,2})?$/.test(s)||Number(s)>1000000)throw Error('Introduce un importe válido (máximo dos decimales).');return Math.round(Number(s)*100);};
 const $=id=>document.getElementById(id);
 const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const button=(text,callback,cls='secondary')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',callback);return b;};
 let api=null, mail=null, lastMailNote=null, role=null, generation=0, data={jobs:[],technicians:[]}, search='', stateFilter='', techFilter='';
 function notify(text,error=false){const n=$('jobs-status');n.textContent=text;n.classList.toggle('error',error);}
 function formField(form,label,name,value='',type='text',options=null,required=false) {
  const wrap=el('label','job-field');wrap.append(el('span','',label));
  const input=el(options?'select':type==='textarea'?'textarea':'input');input.name=name;if(!options&&type!=='textarea')input.type=type;
  if(options)for(const [v,l] of options){const o=el('option','',l);o.value=v;input.append(o);}
  input.value=value??'';input.required=required;if(type==='money'){input.type='text';input.inputMode='decimal';input.placeholder='0,00';}
  wrap.append(input);form.append(wrap);return input;
 }
 function localTime(value){if(!value)return '';const d=new Date(value);if(!Number.isFinite(d.getTime()))return '';return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
 function valForm(form){return Object.fromEntries(new FormData(form));}
 function technicianOptions(){return [['','Sin asignar'],...data.technicians.filter(t=>t.active).map(t=>[t.id,t.name+(t.linked?'':' · cuenta pendiente')])];}
 function showEditor(title,build,onSave){
  const box=$('job-editor');box.replaceChildren();box.hidden=false;
  const header=el('div','job-editor-head');header.append(el('h2','',title),button('Cerrar',()=>{box.hidden=true;box.replaceChildren();}));box.append(header);
  const form=el('form','job-form');build(form);
  const footer=el('div','job-form-actions'),submit=el('button','primary','Guardar');submit.type='submit';footer.append(submit,button('Cancelar',()=>{box.hidden=true;box.replaceChildren();}));form.append(footer);box.append(form);
  form.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;const current=generation;try{lastMailNote=null;await onSave(valForm(form));if(current!==generation)return;box.hidden=true;box.replaceChildren();await refresh();notify(lastMailNote||'Guardado correctamente.');}catch(err){if(current===generation)notify(err.message||'No se pudo guardar.',true);}finally{submit.disabled=false;}});
  box.scrollIntoView({block:'start',behavior:'smooth'});form.querySelector('input,select,textarea')?.focus();
 }
 function jobFields(form,j={}) {
  formField(form,'Cliente','customer',j.customer);
  formField(form,'Teléfono de contacto','phone',j.phone,'tel');
  formField(form,'Municipio','locality',j.locality,'text',null,true);
  formField(form,'Dirección','address',j.address);
  formField(form,'Servicio','service',j.service,'text',null,true);
  formField(form,'Descripción de la avería','description',j.description,'textarea');
  formField(form,'Prioridad','priority',j.priority||'normal','text',[['normal','Normal'],['urgente','Urgente']]);
 }
 function create(lead=null){
  if(role!=='admin')return;
  showEditor(lead?'Crear aviso desde consulta':'Nuevo aviso',f=>{
   jobFields(f,lead?{...lead,description:[lead.issue,lead.details,lead.channels,lead.timing,lead.scope].filter(Boolean).join('\n')}:{});formField(f,'Origen','source',lead?'web':'manual','text',[['manual','Manual'],['web','Web'],['telefono','Teléfono'],['whatsapp','WhatsApp']]);
   formField(f,'Antenista asignado','technician_id','','text',technicianOptions());
   formField(f,'Cita prevista','appointment','','datetime-local');
  },async p=>{const j=await api('create',{...p,lead_id:lead?.lead_id||null,appointment:p.appointment?new Date(p.appointment).toISOString():null});if(j.technician_id)await dispatch();});
 }
 function edit(j){showEditor('Editar aviso '+num(j),f=>jobFields(f,j),p=>api('edit',{...p,id:j.id,revision:j.revision}));}
 function assign(j){showEditor('Asignar '+num(j),f=>formField(f,'Antenista','technician_id',j.technician_id||'','text',technicianOptions()),async p=>{const saved=await api('assign',{id:j.id,revision:j.revision,technician_id:p.technician_id});if(saved.technician_id&&saved.technician_id!==j.technician_id)await dispatch();});}
 function update(j){
  showEditor('Intervención · '+num(j),f=>{
   const allowed=Object.entries(states).filter(([k])=>!['cerrado','cancelado'].includes(k)&&(role==='admin'||!['pendiente','asignado'].includes(k)));
   formField(f,'Estado','state',j.state==='asignado'&&role==='technician'?'aceptado':j.state,'text',allowed);
   formField(f,'Cita / visita','appointment',localTime(j.appointment),'datetime-local');
   formField(f,'Trabajo realizado','work_done',j.work_done,'textarea');
   formField(f,'Material y observaciones','material_detail',j.material_detail,'textarea');
   const h=el('h3','job-wide','Importes sin IVA');f.append(h);
   for(const [key,label] of [['transport_cents','Desplazamiento'],['material_cents','Material'],['labor_cents','Mano de obra'],['extra_cents','Otros gastos']])formField(f,label,key,(Number(j[key]||0)/100).toFixed(2).replace('.',','),'money');
   const total=el('p','job-wide job-total');f.append(total);
   const recompute=()=>{try{const p=valForm(f);total.textContent='Total al cliente: '+euros(['transport_cents','material_cents','labor_cents','extra_cents'].reduce((s,k)=>s+money(p[k]),0));}catch{total.textContent='Revisa los importes.';}};
   f.addEventListener('input',recompute);recompute();
   formField(f,'Importe solicitado por el antenista','tech_total_cents',(Number(j.tech_total_cents||0)/100).toFixed(2).replace('.',','),'money');
   formField(f,'Estado del cobro','payment_state',j.payment_state,'text',Object.entries(payments));
  },p=>{for(const k of ['transport_cents','material_cents','labor_cents','extra_cents','tech_total_cents'])p[k]=money(p[k]);return api('update',{...p,id:j.id,revision:j.revision,appointment:p.appointment?new Date(p.appointment).toISOString():null});});
 }
 const num=j=>'R-'+String(j.number).padStart(5,'0');
 async function history(j){const current=generation;try{const rows=await api('history',{id:j.id});if(current!==generation)return;const box=$('job-editor');box.replaceChildren();box.hidden=false;const header=el('div','job-editor-head');header.append(el('h2','','Historial · '+num(j)),button('Cerrar',()=>{box.hidden=true;box.replaceChildren();}));box.append(header);for(const h of rows)box.append(el('p','',new Date(h.at).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'})+' · '+(h.previous_state?states[h.previous_state]+' → ':'')+(states[h.new_state]||h.kind)));if(!rows.length)box.append(el('p','','Sin cambios registrados.'));box.scrollIntoView({block:'start',behavior:'smooth'});}catch(e){if(current===generation)notify(e.message,true);}}

 async function change(action,j){if(['cancel','close','reopen'].includes(action)&&!confirm(({cancel:'¿Cancelar el aviso?',close:'¿Cerrar el aviso?',reopen:'¿Reabrir el aviso?'})[action]))return;
  const current=generation;try{await api(action,{id:j.id,revision:j.revision});if(current!==generation)return;await refresh();notify('Aviso actualizado.');}catch(e){if(current===generation)notify(e.message,true);}
 }
 function jobCard(j){const card=el('article','card job-card'),head=el('div','job-card-head'),title=el('div');title.append(el('span','job-number',num(j)),el('h3','',j.service+' · '+j.locality));head.append(title,el('span','job-badge state-'+j.state,states[j.state]||j.state));card.append(head);
  const meta=el('div','job-meta');if(j.priority==='urgente')meta.append(el('span','job-badge urgent','Urgente'));if(role==='admin')meta.append(el('span','',data.technicians.find(t=>t.id===j.technician_id)?.name||'Sin asignar'));if(j.appointment)meta.append(el('span','',new Date(j.appointment).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'})));card.append(meta);
  const customer=[j.customer,j.address,j.phone].filter(Boolean).join(' · ');if(customer)card.append(el('p','job-client',customer));if(j.description)card.append(el('p','job-description',j.description));
  if(j.phone&&/[0-9]/.test(j.phone)){const link=el('a','job-call','Llamar al cliente');link.href='tel:'+j.phone.replace(/[^+0-9]/g,'');card.append(link);}
  const amounts=el('div','job-amounts');for(const [label,value] of [['Total cliente',j.client_total_cents],['Importe antenista',j.tech_total_cents],...(role==='admin'?[['Diferencia',Number(j.client_total_cents)-Number(j.tech_total_cents)]]:[])]){const col=el('div');col.append(el('small','',label),el('strong','',euros(value)));amounts.append(col);}card.append(amounts);
  const actions=el('div','job-actions');if(!['cerrado','cancelado'].includes(j.state)){if(j.technician_id)actions.append(button('Actualizar trabajo',()=>update(j),'job-primary'));if(role==='admin')actions.append(button('Editar',()=>edit(j)),button('Asignar',()=>assign(j)),button('Cancelar aviso',()=>change('cancel',j)));}if(role==='admin'&&j.state==='terminado')actions.append(button('Cerrar aviso',()=>change('close',j),'job-primary'));if(role==='admin'&&['cerrado','cancelado','terminado'].includes(j.state))actions.append(button('Reabrir',()=>change('reopen',j)));
  if(role==='admin'&&j.email_status)card.append(el('small','job-mail','Correo: '+({pending:'pendiente de envío',sending:'enviando',sent:'enviado',failed:'error de envío',cancelled:'cancelado'}[j.email_status]||j.email_status)));
  actions.append(button('Historial',()=>history(j)));card.append(actions);return card;
 }
 function render(){const list=$('jobs-list');list.replaceChildren();
  const filtered=data.jobs.filter(j=>(!stateFilter||j.state===stateFilter)&&(!techFilter||(techFilter==='none'?!j.technician_id:j.technician_id===techFilter))&&(!search||[j.number,j.customer,j.locality,j.service,j.phone].join(' ').toLowerCase().includes(search)));
  $('jobs-count').textContent=filtered.length+' de '+data.jobs.length+' avisos';
  const summary=$('jobs-summary');summary.replaceChildren();
  for(const [label,count] of [['Pendientes',data.jobs.filter(j=>['pendiente','asignado'].includes(j.state)).length],['En marcha',data.jobs.filter(j=>['aceptado','concertado','en_curso','material','cliente'].includes(j.state)).length],['Terminados',data.jobs.filter(j=>['terminado','cerrado'].includes(j.state)).length]]){const n=el('div','card jobs-kpi');n.append(el('span','',label),el('strong','',String(count)));summary.append(n);}
  for(const j of filtered)list.append(jobCard(j));if(!filtered.length)list.append(el('p','card jobs-empty','No hay avisos en esta selección.'));
  const techs=$('technicians-list');techs.replaceChildren();
  if(role==='admin'){const select=$('jobs-tech-filter');select.replaceChildren();for(const [v,l] of [['','Todos los antenistas'],['none','Sin asignar'],...data.technicians.map(t=>[t.id,t.name])]){const o=el('option','',l);o.value=v;select.append(o);}select.value=techFilter;
   for(const t of data.technicians){const card=el('article','card tech-card'),head=el('div','job-card-head');head.append(el('h3','',t.name),el('span','job-badge',t.active?'Activo':'Inactivo'));card.append(head,el('p','',t.email+(t.phone?' · '+t.phone:'')+(t.zones?' · '+t.zones:'')),el('small','',t.activation_required?'Invitación pendiente de activar':t.linked?'Cuenta vinculada':'Cuenta de acceso pendiente'));const a=el('div','job-actions');a.append(button(t.active?'Desactivar':'Activar',()=>techAction('set_technician_active',{id:t.id,active:!t.active})));if(t.active&&(!t.linked||t.activation_required||t.invitation_status==='failed'||t.invitation_status==='none'))a.append(button('Enviar invitación',()=>invite(t.id)));card.append(a);techs.append(card);}if(!data.technicians.length)techs.append(el('p','card jobs-empty','Todavía no has dado de alta antenistas.'));
  }
 }
 async function techAction(action,p){const current=generation;try{await api(action,p);if(current!==generation)return;await refresh();notify('Antenista actualizado.');}catch(e){if(current===generation)notify(e.message,true);}}
 async function refresh(){const current=generation;if(!api)return;const rows=await api('list',{});if(current!==generation)return;data=rows;render();}
 async function dispatch(){
  if(!mail)return;try{const result=await mail('dispatch');lastMailNote=result.failed?'Aviso guardado. Correo pendiente; puedes reintentarlo.':result.sent?'Aviso guardado y correo aceptado por el servicio.':null;}catch{lastMailNote='Aviso guardado. Correo pendiente de envío.';}
 }
 async function invite(id){if(role!=='admin'||!mail)return;try{const r=await mail('invite',{id});await dispatch();await refresh();notify(r.message||'Invitación enviada.');}catch(e){await refresh();notify(e.message,true);}}
 function addTech(){if(role!=='admin')return;showEditor('Dar de alta antenista',f=>{formField(f,'Nombre','name','','text',null,true);formField(f,'Correo','email','','email',null,true);formField(f,'Teléfono','phone','','tel');formField(f,'Zonas de trabajo','zones');},async p=>{const t=await api('add_technician',p);if(mail){try{const r=await mail('invite',{id:t.id});lastMailNote=r.message||'Antenista registrado e invitado.';}catch{lastMailNote='Antenista guardado. Invitación pendiente.';}}});}
 function mount(){for(const [v,l] of [['','Todos los estados'],...Object.entries(states)]){const o=el('option','',l);o.value=v;$('jobs-state-filter').append(o);}
  $('jobs-search').addEventListener('input',e=>{search=e.target.value.toLowerCase().trim();render();});$('jobs-state-filter').addEventListener('change',e=>{stateFilter=e.target.value;render();});$('jobs-tech-filter').addEventListener('change',e=>{techFilter=e.target.value;render();});$('job-new').addEventListener('click',()=>create());$('tech-new').addEventListener('click',addTech);$('jobs-reload').addEventListener('click',()=>refresh().catch(e=>notify(e.message,true)));$('jobs-retry-mail').addEventListener('click',async()=>{if(role!=='admin')return;lastMailNote=null;await dispatch();await refresh();notify(lastMailNote||'No hay correos pendientes.');});
 }
 function clear(){generation++;api=null;mail=null;lastMailNote=null;role=null;data={jobs:[],technicians:[]};search=stateFilter=techFilter='';for(const id of ['jobs-list','jobs-summary','technicians-list','job-editor'])$(id).replaceChildren();$('job-editor').hidden=true;$('jobs-search').value='';$('jobs-state-filter').value='';notify('');}
 function start(r,call,send){clear();role=r;api=call;mail=send||null;$('jobs-retry-mail').hidden=r!=='admin';$('job-new').hidden=r!=='admin';$('tech-new').hidden=r!=='admin';$('jobs-tech-filter').hidden=r!=='admin';return refresh();}
 window.RapidJobs={mount,start,clear,create,refresh,money};
})();
