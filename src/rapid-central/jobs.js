(() => {
 'use strict';
 const states={pendiente:'Sin asignar',asignado:'Asignado',aceptado:'Aceptado',concertado:'Cita concertada',en_curso:'En curso',material:'Pendiente de material',cliente:'Pendiente del cliente',terminado:'Terminado',cerrado:'Cerrado',cancelado:'Cancelado'};
 const coveredProvinces=['Álava','Asturias','Ávila','Bizkaia','Burgos','Cantabria','Gipuzkoa','Guadalajara','La Rioja','León','Madrid','Navarra','Palencia','Salamanca','Segovia','Soria','Toledo','Valladolid','Zamora'];
 const stateGroups={pending:['pendiente','asignado'],active:['aceptado','concertado','en_curso','material','cliente'],done:['terminado','cerrado'],cancelled:['cancelado']};
 const payments={pendiente:'Pendiente de cobro',parcial:'Cobro parcial',cobrado:'Cobrado',no_procede:'No procede'};
 const commission=c=>Math.floor(((Number(c)||0)*30+50)/100);
 const euros=c=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format((Number(c)||0)/100);
 const money=v=>{const s=String(v??'').trim().replace(',','.');if(!s)return 0;if(!/^\d+(\.\d{1,2})?$/.test(s)||Number(s)>1000000)throw Error('Introduce un importe válido (máximo dos decimales).');return Math.round(Number(s)*100);};
 const $=id=>document.getElementById(id);
 const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const button=(text,callback,cls='secondary')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',callback);return b;};
 let commissions=null, api=null, mail=null, push=null, pushCounts=null, lastMailNote=null, role=null, generation=0, data={jobs:[],technicians:[]}, search='', stateFilter='', techFilter='', groupFilter='', monthFilter='', sortMode='newest', editorEpoch=0, editorBusy=false;
 const inviteFeedback=new Map(),invitePending=new Set();let techSearch='',techStatus='';
 function notify(text,error=false){const n=$('jobs-status');n.textContent=text;n.classList.toggle('error',error);}
 function formField(form,label,name,value='',type='text',options=null,required=false) {
  const wrap=el('label','job-field');wrap.append(el('span','',label));
  const input=el(options?'select':type==='textarea'?'textarea':'input');input.name=name;if(!options&&type!=='textarea')input.type=type;
  if(options)for(const [v,l] of options){const o=el('option','',l);o.value=v;input.append(o);}
  input.value=value??'';input.required=required;if(type==='money'){input.type='text';input.inputMode='decimal';input.placeholder='0,00';}
  wrap.append(input);form.append(wrap);return input;
 }
 function zoneKey(value){return value.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es').trim();}
 function splitZones(value){return String(value||'').split(/[,;\n]+/).map(v=>v.trim()).filter(Boolean);}
 function zonesField(form,value=''){
  const field=el('fieldset','job-zones job-wide'),legend=el('legend','','Zonas de trabajo');field.append(legend,el('p','zone-help','Selecciona tantas provincias como necesites. También puedes añadir otra zona.'));
  const selected=el('div','zone-selected');selected.setAttribute('aria-live','polite');
  const select=el('select');select.setAttribute('aria-label','Provincia de trabajo');
  const other=el('input');other.type='text';other.maxLength=120;other.placeholder='Otra provincia o zona';other.setAttribute('aria-label','Otra provincia o zona');
  const add=button('Añadir zona',()=>{if(other.value.trim())appendZone(other.value);});add.disabled=true;
  const custom=el('div','zone-custom');custom.append(other,add);
  const hidden=el('input');hidden.type='hidden';hidden.name='zones';
  const error=el('p','zone-error');error.setAttribute('role','status');
  const zones=splitZones(value);
  const draw=()=>{
   hidden.value=zones.join(', ');select.replaceChildren();
   const placeholder=el('option','','Elegir provincia…');placeholder.value='';select.append(placeholder);
   for(const name of coveredProvinces){if(zones.some(z=>zoneKey(z)===zoneKey(name)))continue;const option=el('option','',name);option.value=name;select.append(option);}
   select.value='';selected.replaceChildren();
   for(let i=0;i<zones.length;i++){
    const chip=el('span','zone-chip');chip.append(el('span','',zones[i]));const remove=button('×',()=>{zones.splice(i,1);error.textContent='';draw();},'zone-remove');remove.setAttribute('aria-label','Quitar '+zones[i]);chip.append(remove);selected.append(chip);
   }
   if(!zones.length)selected.append(el('span','zone-empty','Sin zonas asignadas'));
   error.textContent=hidden.value.length>500?'El máximo es de 500 caracteres en total.':'';
  };
  function appendZone(raw){
   const name=raw.trim();if(!name)return;
   if(/[,;\n]/.test(name)){error.textContent='Añade las zonas de una en una.';return;}
   const matched=coveredProvinces.find(p=>zoneKey(p)===zoneKey(name))||name;
   if(zones.some(z=>zoneKey(z)===zoneKey(matched))){error.textContent='Esta zona ya está añadida.';return;}
   if([...zones,matched].join(', ').length>500){error.textContent='El máximo es de 500 caracteres en total.';return;}
   zones.push(matched);other.value='';add.disabled=true;draw();
  }
  select.addEventListener('change',()=>{if(select.value)appendZone(select.value);select.value='';});
  other.addEventListener('input',()=>{add.disabled=!other.value.trim();});
  other.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();appendZone(other.value);}});
  // Preserve pending typed text if the administrator presses Guardar without Añadir.
  form.addEventListener('submit',e=>{if(other.value.trim()){appendZone(other.value);if(other.value.trim()){e.preventDefault();e.stopImmediatePropagation();}}if(hidden.value.length>500){e.preventDefault();e.stopImmediatePropagation();}},true);
  field.append(select,selected,custom,error,hidden);form.append(field);draw();
 }
  function localTime(value){if(!value)return '';const d=new Date(value);if(!Number.isFinite(d.getTime()))return '';return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
 function valForm(form){return Object.fromEntries(new FormData(form));}
 function technicianOptions(){return [['','Sin asignar'],...data.technicians.filter(t=>t.active).map(t=>[t.id,t.name+(t.zones?' · '+t.zones:'')+(t.activation_required||!t.linked?' · activación pendiente':'')])];}
 function closeEditor(force=false){
  if(editorBusy&&!force)return;
  editorEpoch++;editorBusy=false;
  const box=$('job-editor');if(box.open&&typeof box.close==='function')box.close();else box.removeAttribute('open');
  box.hidden=true;box.replaceChildren();
 }
 function openEditor(title){
  const box=$('job-editor');closeEditor(true);box.hidden=false;
  const header=el('div','job-editor-head'),heading=el('h2','',title);heading.id='job-editor-title';
  header.append(heading,button('Cerrar',()=>closeEditor()));box.append(header);
  return box;
 }
 function revealEditor(box){if(typeof box.showModal==='function')box.showModal();else box.setAttribute('open','');box.scrollTop=0;box.scrollLeft=0;box.querySelector('.job-editor-head button')?.focus({preventScroll:true});}
 function showEditor(title,build,onSave){
  const box=openEditor(title),form=el('form','job-form');build(form);
  const inline=el('p','status job-wide editor-status');inline.setAttribute('role','status');inline.setAttribute('aria-live','polite');form.append(inline);
  const footer=el('div','job-form-actions'),submit=el('button','primary','Guardar');submit.type='submit';footer.append(submit,button('Cancelar',()=>closeEditor()));form.append(footer);box.append(form);
  form.addEventListener('submit',async e=>{e.preventDefault();if(editorBusy)return;submit.disabled=true;editorBusy=true;const current=generation,epoch=editorEpoch;
   try{lastMailNote=null;inline.textContent='Guardando…';inline.classList.remove('error');await onSave(valForm(form));if(current!==generation||epoch!==editorEpoch)return;closeEditor(true);notify(lastMailNote||'Guardado correctamente.');try{await refresh();}catch{if(current===generation)notify((lastMailNote||'Guardado correctamente.')+' No se pudo actualizar el listado; pulsa Actualizar.',true);}}
   catch(err){if(current===generation&&epoch===editorEpoch){inline.textContent=err.message||'No se pudo guardar.';inline.classList.add('error');}}
   finally{if(epoch===editorEpoch){editorBusy=false;submit.disabled=false;}}});
  revealEditor(box);
 }
 function view(j){
  const box=openEditor('Aviso '+num(j)+' · '+j.locality);
  const info=el('dl','job-detail');
  const add=(label,value)=>{if(value===null||value===undefined||String(value).trim()==='')return;const row=el('div');row.append(el('dt','',label),el('dd','',String(value)));info.append(row);};
  add('Estado',states[j.state]);add('Prioridad',j.priority==='urgente'?'Urgente':'Normal');add('Cliente',j.customer);add('Teléfono',j.phone);add('Dirección',j.address);add('Municipio',j.locality);add('Servicio',j.service);add('Descripción',j.description);
  if(role==='admin')add('Antenista',data.technicians.find(t=>t.id===j.technician_id)?.name||'Sin asignar');
  add('Cita',formatDate(j.appointment));add('Alta',formatDate(j.created_at));add('Última modificación',formatDate(j.updated_at));
  add('Trabajo realizado',j.work_done);add('Material y observaciones',j.material_detail);for(const [label,key] of [['Desplazamiento','transport_cents'],['Material','material_cents'],['Mano de obra','labor_cents'],['Otros gastos','extra_cents'],['Total cliente (sin IVA)','client_total_cents'],['Importe antenista (sin IVA)','tech_total_cents']])add(label,euros(j[key]));if(role==='admin')add('Diferencia',euros((Number(j.client_total_cents)||0)-(Number(j.tech_total_cents)||0)));
  if(role==='admin'){add('Comisión 30 % mano de obra (sin IVA)',euros(commission(j.labor_cents)));if(commissions)add('Comisión liquidada',euros(paidFor(j)));}add('Cobro del cliente',payments[j.payment_state]);box.append(info);revealEditor(box);
 }
 function arrivalDay(value){const date=new Date(value||'');if(!Number.isFinite(date.getTime()))return '';const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');}
 function arrivalTime(value){const date=new Date(value||'');return Number.isFinite(date.getTime())?new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',hour12:false}).format(date):'—';}
 function monthKey(j){return arrivalDay(j.created_at).slice(0,7);}
 function monthTitle(key){if(!key)return 'Sin fecha de entrada';const label=new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',month:'long',year:'numeric'}).format(new Date(key+'-15T12:00:00Z'));return label.charAt(0).toUpperCase()+label.slice(1);}
 function paidFor(j){return Number(commissions?.receipts?.[j.id])||0;}
 function dueFor(j){return j.technician_id&&['terminado','cerrado'].includes(j.state)&&j.payment_state!=='no_procede'?commission(j.labor_cents):0;}
 function monthHeading(key,count){
  const head=el('section','job-month-heading'),title=el('div','job-month-title');title.append(el('h2','',monthTitle(key)),el('span','job-day-count',count+' '+(count===1?'aviso':'avisos')));head.append(title);
  if(role==='admin'){
   if(!commissions){head.append(el('p','fine','Liquidaciones no disponibles. Pulsa Actualizar.'));return head;}
   const rows=commissions.months.filter(r=>r.month===key&&(!techFilter||(techFilter==='none'?!r.technician_id:r.technician_id===techFilter)));
   const sum=k=>rows.reduce((n,r)=>n+(Number(r[k])||0),0),tiles=el('div','job-month-totals');
   for(const [label,value,cls] of [['Pendiente de liquidar',sum('pending'),'month-pending'],['Liquidado',sum('paid'),'month-paid'],['Comisión prevista',sum('estimated'),'month-estimated']]){
    const cell=el('div','month-tile '+cls);cell.append(el('small','',label),el('strong','',euros(value)));tiles.append(cell);
   }
   head.append(tiles,el('p','fine','Sin IVA · 30 % de la mano de obra · Totales del mes de alta'+(techFilter?' del antenista seleccionado':' (todos los antenistas)')+'. Pendiente: avisos terminados o cerrados.'));
   if(sum('adjustment')>0)head.append(el('p','month-adjustment','Revisar liquidaciones anteriores: '+euros(sum('adjustment'))+' (importe superior a la comisión actual).'));
  }return head;
 }
 async function settle(j,undo=false){
  if(role!=='admin'||!commissions)return;
  const paid=paidFor(j),due=dueFor(j);
  if(!confirm(undo?'¿Anular el registro de liquidación de '+num(j)+'?':'¿Registrar como recibida la comisión pendiente de '+euros(due-paid)+' de '+num(j)+'?'))return;
  const current=generation;try{await api(undo?'commission_undo':'commission_settle',{id:j.id,revision:j.revision,previous_paid:paid});if(current!==generation)return;await refresh();notify(undo?'Liquidación anulada.':'Comisión registrada como liquidada.');}catch(e){if(current===generation)notify(e.message,true);}
 }
 function dayTitle(key){if(!key)return 'Sin fecha de entrada';const date=new Date(key+'T12:00:00Z'),today=arrivalDay(new Date()),yesterday=new Date(today+'T12:00:00Z');yesterday.setUTCDate(yesterday.getUTCDate()-1);const prior=arrivalDay(yesterday);const label=new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(date);return (key===today?'Hoy · ':key===prior?'Ayer · ':'')+label;}
 function formatDate(value){const d=new Date(value||'');return Number.isFinite(d.getTime())?d.toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'}):'';}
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
   const h=el('h3','job-wide job-money-heading','Importes sin IVA');f.append(h);
   for(const [key,label] of [['transport_cents','Desplazamiento'],['material_cents','Material'],['labor_cents','Mano de obra'],['extra_cents','Otros gastos']])formField(f,label,key,(Number(j[key]||0)/100).toFixed(2).replace('.',','),'money');
   const total=el('p','job-wide job-total');f.append(total);
   const recompute=()=>{try{const p=valForm(f);total.textContent='Total del aviso (sin IVA): '+euros(['transport_cents','material_cents','labor_cents','extra_cents'].reduce((s,k)=>s+money(p[k]),0))+(role==='admin'?' · Tu 30 % de mano de obra: '+euros(commission(money(p.labor_cents))):'');}catch{total.textContent='Revisa los importes.';}};
   f.addEventListener('input',recompute);recompute();
   formField(f,'Importe solicitado por el antenista (sin IVA)','tech_total_cents',(Number(j.tech_total_cents||0)/100).toFixed(2).replace('.',','),'money');
   formField(f,'Cobro del cliente','payment_state',j.payment_state,'text',Object.entries(payments));
  },p=>{for(const k of ['transport_cents','material_cents','labor_cents','extra_cents','tech_total_cents'])p[k]=money(p[k]);return api('update',{...p,id:j.id,revision:j.revision,appointment:p.appointment?new Date(p.appointment).toISOString():null});});
 }
 const num=j=>'R-'+String(j.number).padStart(5,'0');
 async function history(j){const current=generation,epoch=editorEpoch;try{const rows=await api('history',{id:j.id});if(current!==generation||epoch!==editorEpoch)return;const box=openEditor('Historial · '+num(j));for(const h of rows)box.append(el('p','',formatDate(h.at)+' · '+(h.previous_state?states[h.previous_state]+' → ':'')+(states[h.new_state]||({commission_settle:'Comisión liquidada',commission_undo:'Liquidación anulada'}[h.kind])||h.kind)));if(!rows.length)box.append(el('p','','Sin cambios registrados.'));revealEditor(box);}catch(e){if(current===generation)notify(e.message,true);}}

 async function change(action,j){if(['cancel','close','reopen'].includes(action)&&!confirm(({cancel:'¿Cancelar el aviso?',close:'¿Cerrar el aviso?',reopen:'¿Reabrir el aviso?'})[action]))return;
  const current=generation;try{await api(action,{id:j.id,revision:j.revision});if(current!==generation)return;await refresh();notify('Aviso actualizado.');}catch(e){if(current===generation)notify(e.message,true);}
 }
 function whatsappPhone(value){const raw=String(value||'').trim().replace(/[ .()-]/g,'');if(/^(?:0034|\+34|34)?[6789]\d{8}$/.test(raw))return '34'+raw.slice(-9);if(/^\+\d{8,15}$/.test(raw))return raw.slice(1);if(/^00\d{8,15}$/.test(raw))return raw.slice(2);return null;}
 function whatsappLink(j){const t=data.technicians.find(t=>t.id===j.technician_id&&t.active),phone=whatsappPhone(t?.phone);if(!phone)return null;
  const message=['Antenas Rapid · Nuevo aviso '+num(j),'Municipio: '+j.locality,'Servicio: '+j.service,'Prioridad: '+(j.priority==='urgente'?'Urgente':'Normal'),j.appointment?'Cita: '+formatDate(j.appointment):'Cita pendiente de concertar','Consulta los detalles en tu área privada: https://www.antenasrapid.com/central-avisos/'].join('\n');
  const link=el('a','secondary job-whatsapp','WhatsApp al antenista');link.href='https://wa.me/'+phone+'?text='+encodeURIComponent(message);link.target='_blank';link.rel='noopener noreferrer';return link;
 }
 const iconPaths={phone:'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.69 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.33 1.85.56 2.81.69A2 2 0 0 1 22 16.92z',user:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',pin:'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',mail:'M3 5h18v14H3zM3 6l9 7 9-7',chat:'M4 5h16v12H9l-5 4zM8 10h8'};
 function glyph(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'16',height:'16',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',iconPaths[name]);svg.append(path);return svg;}
 function chip(text,cls='',iconName){const a=el('span','job-chip '+cls);if(iconName)a.append(glyph(iconName));a.append(el('span','',text));return a;}
 function jobCard(j){
  const closed=['cerrado','cancelado'].includes(j.state),card=el('article','card job-card job-state-'+j.state+(j.priority==='urgente'&&!closed?' job-urgent':''));
  const head=el('div','job-card-head job-header'),title=el('div','job-title'),reference=el('div','job-reference');
  reference.append(el('span','job-number',num(j)));if(j.created_at){const stamp=el('time','job-arrival-time','Entrada '+(['newest','oldest'].includes(sortMode)?arrivalTime(j.created_at):formatDate(j.created_at)));stamp.dateTime=j.created_at;reference.append(stamp);}if(j.priority==='urgente')reference.append(el('span','job-badge urgent','Urgente'));
  title.append(reference,el('h3','',j.service),chip(j.locality,'job-locality','pin'));
  head.append(title,el('span','job-badge job-status state-'+j.state,states[j.state]||j.state));card.append(head);
  const meta=el('div','job-meta job-meta-chips');
  if(role==='admin')meta.append(chip(data.technicians.find(t=>t.id===j.technician_id)?.name||'Sin asignar',j.technician_id?'job-assignee':'job-unassigned','user'));
  if(j.appointment)meta.append(chip('Cita · '+formatDate(j.appointment),'job-appointment','calendar'));else if(!closed)meta.append(chip('Cita por concertar','job-no-appointment','calendar'));
  if(meta.childNodes.length)card.append(meta);
  const customer=el('div','job-customer-box'),customerText=el('div','job-customer-info');
  customerText.append(el('span','job-mini-label','Cliente'),el('strong','job-client',j.customer||'Sin nombre'));
  if(j.address)customerText.append(el('span','job-address',j.address));customer.append(customerText);
  const phone=String(j.phone||'').trim(),dial=phone.replace(/[^+0-9]/g,'');
  if(/^\+?\d{6,15}$/.test(dial)){const link=el('a','job-call');link.href='tel:'+dial;link.setAttribute('aria-label','Llamar al cliente: '+phone);link.append(glyph('phone'));const label=el('span','job-call-label');label.append(el('strong','','Llamar'),el('small','',phone));link.append(label);customer.append(link);}else if(phone)customerText.append(el('span','job-address',phone));
  card.append(customer);

  const amounts=el('div','job-amounts job-costs');
  const rawCommission=commission(j.labor_cents),due=dueFor(j),paid=paidFor(j);
  for(const [label,value,cls] of [['Total cliente · sin IVA',j.client_total_cents,'cost-client'],['Importe antenista · sin IVA',j.tech_total_cents,'cost-tech'],...(role==='admin'?[['Tu 30 % · sin IVA',rawCommission,'cost-positive']]:[])]){
   const col=el('div','job-cost '+cls);col.append(el('small','',label),el('strong','',euros(value)));amounts.append(col);
  }card.append(amounts);
  if(j.description){const desc=el('div','job-desc-box');desc.append(el('span','job-mini-label','Avería / solicitud'),el('p','job-description',j.description));card.append(desc);}
  const footer=el('div','job-footer'),info=el('div','job-footer-info');

  if(role==='admin'&&j.email_status){const statusText={pending:'pendiente',sending:'enviando',sent:'enviado',failed:'error de envío',cancelled:'cancelado'}[j.email_status]||j.email_status;info.append(chip('Correo: '+statusText,'job-email mail-'+j.email_status,'mail'));}
  if(role==='admin'&&commissions&&(rawCommission||paid)){
   const text=paid>due?'Revisar liquidación: '+euros(paid-due):due>paid?'Pendiente: '+euros(due-paid):paid>0?'Liquidado: '+euros(paid):j.state==='cancelado'||j.payment_state==='no_procede'?'No procede':'Comisión prevista: '+euros(rawCommission);
   info.append(chip(text,paid&&paid===due?'commission-paid':'commission-pending'));
  }
  if(info.childNodes.length)footer.append(info);
  const actions=el('div','job-actions job-main-actions');actions.append(button('Ver aviso',()=>view(j),'secondary'));
  if(!closed&&j.technician_id)actions.append(button('Actualizar trabajo',()=>update(j),'job-primary'));
  if(role==='admin'&&!closed&&!j.technician_id)actions.append(button('Asignar',()=>assign(j),'job-primary'));
  if(role==='admin'&&j.state==='terminado')actions.append(button('Cerrar aviso',()=>change('close',j),'job-primary'));
  if(role==='admin'&&j.technician_id&&!closed){const link=whatsappLink(j);if(link){link.prepend(glyph('chat'));actions.append(link);}}
  footer.append(actions);
  const secondary=el('div','job-secondary-actions');if(role==='admin'&&commissions&&due>paid)secondary.append(button('Registrar liquidación',()=>settle(j),'job-quiet commission-action'));if(role==='admin'&&commissions&&paid>0)secondary.append(button('Anular liquidación',()=>settle(j,true),'job-quiet'));secondary.append(button('Historial',()=>history(j),'job-quiet'));
  if(role==='admin'&&!closed){secondary.append(button('Editar',()=>edit(j),'job-quiet'));if(j.technician_id)secondary.append(button('Asignar',()=>assign(j),'job-quiet'));secondary.append(button('Cancelar aviso',()=>change('cancel',j),'job-quiet job-danger'));}
  if(role==='admin'&&['cerrado','cancelado','terminado'].includes(j.state))secondary.append(button('Reabrir',()=>change('reopen',j),'job-quiet'));
  footer.append(secondary);card.append(footer);return card;
 }
 function render(){const list=$('jobs-list');list.replaceChildren();
  const availableMonths=[...new Set([...data.jobs.map(monthKey),...(role==='admin'&&commissions?commissions.months.map(r=>r.month):[])])].filter(Boolean).sort().reverse();
  const monthSelect=$('jobs-month-filter');monthSelect.replaceChildren();for(const key of ['',...availableMonths]){const opt=el('option','',key?monthTitle(key):'Todos los meses');opt.value=key;monthSelect.append(opt);}if(monthFilter&&!availableMonths.includes(monthFilter))monthFilter='';monthSelect.value=monthFilter;
  const filtered=data.jobs.filter(j=>(!monthFilter||monthKey(j)===monthFilter)&&(!stateFilter||j.state===stateFilter)&&(!groupFilter||stateGroups[groupFilter]?.includes(j.state))&&(!techFilter||(techFilter==='none'?!j.technician_id:j.technician_id===techFilter))&&(!search||zoneKey([num(j),j.number,j.customer,j.locality,j.service,j.phone,j.address].join(' ')).includes(search)));
  const time=(v,fallback=0)=>{const n=Date.parse(v);return Number.isFinite(n)?n:fallback;};
  const recent=(a,b)=>time(b.updated_at)-time(a.updated_at)||Number(b.number)-Number(a.number);
  filtered.sort((a,b)=>{switch(sortMode){case 'newest':return time(b.created_at)-time(a.created_at)||Number(b.number)-Number(a.number);case 'oldest':return time(a.created_at)-time(b.created_at)||Number(a.number)-Number(b.number);case 'urgent':return Number(b.priority==='urgente')-Number(a.priority==='urgente')||recent(a,b);case 'appointment':{const now=Date.now(),next=j=>{const t=time(j.appointment,Infinity);return t>=now?t:Infinity;};return next(a)-next(b)||recent(a,b);}case 'locality':return String(a.locality||'').localeCompare(String(b.locality||''),'es')||recent(a,b);default:return recent(a,b);}});
  $('jobs-count').textContent=filtered.length+' de '+data.jobs.length+' avisos';
  $('jobs-reset').hidden=!(groupFilter||stateFilter||techFilter||monthFilter||search||sortMode!=='newest');
  const summary=$('jobs-summary');summary.replaceChildren();
  for(const [key,label] of [['','Todos'],['pending','Pendientes'],['active','En marcha'],['done','Terminados'],['cancelled','Cancelados']]){
   const count=key?data.jobs.filter(j=>stateGroups[key].includes(j.state)).length:data.jobs.length;
   const n=button('',()=>{groupFilter=key;stateFilter='';$('jobs-state-filter').value='';render();},'card jobs-kpi group-'+(key||'all'));
   n.setAttribute('aria-pressed',String(!stateFilter&&groupFilter===key));n.append(el('span','',label),el('strong','',String(count)));summary.append(n);
  }
   const chronological=['newest','oldest'].includes(sortMode);
   list.classList.toggle('is-chronological',chronological);
   const dayCounts=new Map(),monthCounts=new Map();if(chronological)for(const j of filtered){const day=arrivalDay(j.created_at),month=monthKey(j);dayCounts.set(day,(dayCounts.get(day)||0)+1);monthCounts.set(month,(monthCounts.get(month)||0)+1);}
   let lastDay=null,lastMonth=null;if(monthFilter&&(!chronological||!filtered.length))list.append(monthHeading(monthFilter,filtered.length));
   for(const j of filtered){
    if(chronological){const month=monthKey(j);if(month!==lastMonth){lastMonth=month;list.append(monthHeading(month,monthCounts.get(month)));}const day=arrivalDay(j.created_at);if(day!==lastDay){lastDay=day;const h=el('div','job-day-heading');h.append(el('h3','',dayTitle(day)),el('span','job-day-count',dayCounts.get(day)+(dayCounts.get(day)===1?' aviso':' avisos')));list.append(h);}}
    list.append(jobCard(j));
   }
   if(!filtered.length)list.append(el('p','card jobs-empty','No hay avisos en esta selección.'));if(data.jobs.length>=1000)list.append(el('p','fine','El listado muestra hasta 1.000 avisos recientes; las liquidaciones mensuales incluyen todos los avisos.'));
   const orderLabels={newest:'Entrada: más recientes primero',oldest:'Entrada: más antiguos primero',recent:'Última modificación',urgent:'Urgentes primero',appointment:'Próxima cita',locality:'Pueblo A–Z'};
   $('jobs-order-note').textContent=orderLabels[sortMode]||orderLabels.newest;
  const techs=$('technicians-list');techs.replaceChildren();
  if(role==='admin'){const select=$('jobs-tech-filter');select.replaceChildren();for(const [v,l] of [['','Todos los antenistas'],['none','Sin asignar'],...data.technicians.map(t=>[t.id,t.name])]){const o=el('option','',l);o.value=v;select.append(o);}select.value=techFilter;
   const available=t=>t.active&&t.linked&&!t.activation_required&&t.invitation_status==='established';
   const pending=t=>t.active&&!available(t);
   const techMatches=data.technicians.filter(t=>(!techSearch||zoneKey([t.name,t.email,t.phone,t.zones].join(' ')).includes(techSearch))&&(!techStatus||(techStatus==='available'?available(t):techStatus==='pending'?pending(t):!t.active)));
   const techSummary=$('tech-summary');techSummary.replaceChildren();
   for(const [label,n] of [['Acceso activo',data.technicians.filter(available).length],['Pendientes',data.technicians.filter(pending).length],['Desactivados',data.technicians.filter(t=>!t.active).length]]){const k=el('div','tech-stat');k.append(el('strong','',String(n)),el('span','',label));techSummary.append(k);}
   $('tech-count').textContent=techMatches.length+' de '+data.technicians.length+' antenistas';
   for(const t of techMatches){const card=el('article','card tech-card'),head=el('div','job-card-head');head.append(el('h3','',t.name),el('span','job-badge '+(available(t)?'state-terminado':pending(t)?'state-material':'state-cancelado'),available(t)?'Acceso activo':pending(t)?'Pendiente de activar':'Inactivo'));card.append(head,el('p','',t.email+(t.phone?' · '+t.phone:'')),el('small','',t.activation_required?'Invitación pendiente de activar':t.linked?'Cuenta vinculada':'Cuenta de acceso pendiente'));const coverage=el('div','tech-coverage');coverage.append(el('strong','','Zonas de trabajo'));const chips=el('div','zone-selected');for(const z of splitZones(t.zones))chips.append(el('span','zone-chip',z));if(!t.zones?.trim())chips.append(el('span','zone-empty','Sin zonas asignadas'));coverage.append(chips);card.append(coverage);
    const feedback=inviteFeedback.get(t.id);
    const mailState=el('p','tech-invite-status'+(feedback?.error?' error':''),invitePending.has(t.id)?'Enviando invitación…':feedback?.text||(t.invitation_status==='sent'?'Invitación enviada'+(t.invited_at?' · '+formatDate(t.invited_at):'')+' (pendiente de activar)':t.invitation_status==='failed'?'Error de envío. Puedes reintentarlo.':t.invitation_status==='established'?'Acceso activado':'Invitación aún no enviada.'));
    mailState.setAttribute('role','status');mailState.setAttribute('aria-live','polite');card.append(mailState);if(pushCounts)card.append(el('small','push-count',pushCounts[t.id]?'Push activo · '+pushCounts[t.id]+' dispositivo(s)':'Push sin activar'));
    const a=el('div','job-actions');a.append(button('Editar zonas',()=>editZones(t)),button(t.active?'Desactivar':'Activar',()=>techAction('set_technician_active',{id:t.id,active:!t.active})));if(t.active&&(!t.linked||t.activation_required||t.invitation_status==='failed'||t.invitation_status==='none')){const sendBtn=button(invitePending.has(t.id)?'Enviando…':t.invitation_status==='sent'?'Reenviar invitación':'Enviar invitación',()=>invite(t.id),'job-primary');sendBtn.disabled=invitePending.has(t.id);a.append(sendBtn);}card.append(a);techs.append(card);}if(!techMatches.length)techs.append(el('p','card jobs-empty',data.technicians.length?'No hay antenistas que coincidan con el filtro.':'Todavía no has dado de alta antenistas.'));
  }
 }
 async function techAction(action,p){const current=generation;try{await api(action,p);if(current!==generation)return;await refresh();notify('Antenista actualizado.');}catch(e){if(current===generation)notify(e.message,true);}}
 async function refresh(){const current=generation;if(!api)return;const rows=await api('list',{});if(current!==generation)return;data=rows;commissions=null;if(role==='admin'){try{const c=await api('commission_data',{});if(current!==generation)return;if(Array.isArray(c?.months)&&c?.receipts)commissions=c;}catch{if(current!==generation)return;}}render();if(role==='admin'&&push){void push('counts').then(result=>{if(current===generation){pushCounts=result.counts||{};render();}}).catch(()=>{});}}
 async function dispatch(){
  const result=await Promise.allSettled([mail?mail('dispatch'):Promise.resolve(null),push?push('dispatch'):Promise.resolve(null)]);
  const m=result[0],p=result[1],notes=[];
  if(m.status==='rejected'||m.value?.failed)notes.push('Correo pendiente');else if(m.value?.sent)notes.push('correo aceptado por el servicio');
  if(p.status==='rejected'||p.value?.failed)notes.push('push pendiente');else if(p.value?.sent)notes.push('push aceptado por el servicio');
  lastMailNote=notes.length?'Aviso guardado. '+notes.join(' · ')+'.':null;
 }
 async function invite(id){
  if(role!=='admin'||invitePending.has(id))return;
  if(!mail){inviteFeedback.set(id,{text:'El envío de correo no está disponible.',error:true});render();return;}
  const current=generation;invitePending.add(id);inviteFeedback.delete(id);render();notify('Enviando invitación…');
  try{const r=await mail('invite',{id});if(current!==generation)return;inviteFeedback.set(id,{text:r.linked?'Cuenta vinculada. Puede iniciar sesión.':'Invitación enviada. Pendiente de confirmar recepción.',error:false});await dispatch();}
  catch(e){if(current===generation)inviteFeedback.set(id,{text:e.message||'No se pudo enviar la invitación.',error:true});}
  finally{if(current===generation){invitePending.delete(id);try{await refresh();}catch{}render();const result=inviteFeedback.get(id);notify(result?.text||'Operación finalizada.',result?.error);}}
 }
 function editZones(t){if(role!=='admin')return;showEditor('Zonas de trabajo · '+t.name,f=>zonesField(f,t.zones),p=>api('set_technician_zones',{id:t.id,zones:p.zones,previous_zones:t.zones||''}));}
 function addTech(){if(role!=='admin')return;showEditor('Dar de alta antenista',f=>{formField(f,'Nombre','name','','text',null,true);formField(f,'Correo','email','','email',null,true);formField(f,'Teléfono','phone','','tel');zonesField(f);},async p=>{const t=await api('add_technician',p);if(mail){try{const r=await mail('invite',{id:t.id});lastMailNote=r.linked?'Cuenta vinculada. Puede iniciar sesión.':'Invitación enviada. Pendiente de confirmar recepción.';inviteFeedback.set(t.id,{text:lastMailNote,error:false});}catch(e){lastMailNote='Antenista guardado. '+(e.message||'Invitación pendiente.');inviteFeedback.set(t.id,{text:lastMailNote,error:true});}}});}
 function mount(){for(const [v,l] of [['','Todos los estados'],...Object.entries(states)]){const o=el('option','',l);o.value=v;$('jobs-state-filter').append(o);}
  $('jobs-search').addEventListener('input',e=>{search=zoneKey(e.target.value);render();});$('jobs-state-filter').addEventListener('change',e=>{stateFilter=e.target.value;groupFilter='';render();});$('jobs-tech-filter').addEventListener('change',e=>{techFilter=e.target.value;render();});$('jobs-month-filter').addEventListener('change',e=>{monthFilter=e.target.value;render();});$('jobs-sort').addEventListener('change',e=>{sortMode=e.target.value;render();});$('tech-search').addEventListener('input',e=>{techSearch=zoneKey(e.target.value);render();});$('tech-status-filter').addEventListener('change',e=>{techStatus=e.target.value;render();});$('jobs-reset').addEventListener('click',()=>{search=stateFilter=techFilter=groupFilter=monthFilter='';sortMode='newest';$('jobs-search').value='';$('jobs-state-filter').value='';$('jobs-sort').value='newest';render();});$('job-editor').addEventListener('cancel',e=>{e.preventDefault();closeEditor();});$('job-new').addEventListener('click',()=>create());$('tech-new').addEventListener('click',addTech);$('jobs-reload').addEventListener('click',()=>refresh().catch(e=>notify(e.message,true)));$('jobs-retry-mail').addEventListener('click',async()=>{if(role!=='admin')return;lastMailNote=null;await dispatch();await refresh();notify(lastMailNote||'No hay notificaciones pendientes.');});
 }
 function clear(){generation++;commissions=null;inviteFeedback.clear();invitePending.clear();api=null;mail=null;push=null;pushCounts=null;lastMailNote=null;role=null;data={jobs:[],technicians:[]};search=stateFilter=techFilter=groupFilter=monthFilter=techSearch=techStatus='';sortMode='newest';$('tech-search').value='';$('tech-status-filter').value='';$('tech-summary').replaceChildren();$('tech-count').textContent='';closeEditor(true);for(const id of ['jobs-list','jobs-summary','technicians-list'])$(id).replaceChildren();$('jobs-sort').value='newest';$('jobs-month-filter').replaceChildren();$('jobs-search').value='';$('jobs-state-filter').value='';notify('');}
 function start(r,call,send,notifyPush){clear();role=r;api=call;mail=send||null;push=notifyPush||null;$('jobs-retry-mail').hidden=r!=='admin';$('job-new').hidden=r!=='admin';$('tech-new').hidden=r!=='admin';$('jobs-tech-filter').hidden=r!=='admin';return refresh();}
 window.RapidJobs={mount,start,clear,create,refresh,money,closeEditor};
})();
