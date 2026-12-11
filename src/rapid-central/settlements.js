(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const el=(tag,cls='',value='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!=='')n.textContent=String(value);return n;};
 const button=(label,run,cls='secondary')=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',run);return b;};
 const money=c=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format((Number(c)||0)/100);
 const value=c=>((Number(c)||0)/100).toFixed(2).replace('.',',');
 const dateKey=(d=new Date())=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');};
 const fmtDate=s=>{if(!s)return '—';const d=new Date(s.length===10?s+'T12:00:00Z':s);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',dateStyle:'short'}).format(d):'—';};
 const ref=n=>'R-'+String(n).padStart(5,'0');
 let role=null,api=null,selected='',data=null,seq=0,working=false,pendingRequest=null;
 function status(text='',error=false){const n=$('settlement-status');n.textContent=text;n.classList.toggle('error',error);}
 function amountTile(label,c,cls=''){const box=el('div','settlement-tile '+cls);box.append(el('small','',label),el('strong','',money(c)));return box;}
 function total(rows,key){return rows.reduce((s,r)=>s+(Number(r[key])||0),0);}
 function selection(){return role==='admin'&&selected||'';}
 function mount(){
  $('settlement-month').addEventListener('change',()=>{if(!working){if(pendingRequest){$('settlement-month').value=pendingRequest.month;status('Actualiza primero para comprobar el pago anterior.',true);}else void load();}});
  $('settlement-tech').addEventListener('change',e=>{if(!working){selected=e.target.value;render();}});
  $('settlement-refresh').addEventListener('click',()=>{if(!working)void load();});
 }
 function clear(){seq++;role=null;api=null;data=null;selected='';working=false;pendingRequest=null;$('settlement-tech').replaceChildren();$('settlement-body').replaceChildren();$('settlement-month').value='';setWorking(false);status();}
 function start(r,call){clear();role=r;api=call;const m=$('settlement-month');m.value=dateKey().slice(0,7);m.max=m.value;$('settlement-tech-label').hidden=r!=='admin';}
 async function load(keepStatus=false){
  if(!api||working)return;const month=$('settlement-month').value,request=++seq;
  if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)||month>dateKey().slice(0,7)){status('Selecciona un mes válido.',true);return;}
  const loadMsg=keepStatus?null:'Cargando liquidaciones…';if(loadMsg)status(loadMsg);$('settlement-body').replaceChildren();
  try{const result=await api('settlement_data',{month});if(seq!==request||!api)return;data=result;const recovered=pendingRequest&&pendingRequest.month===month&&result.batches.some(b=>b.id===pendingRequest.id&&!b.voided_at);if(pendingRequest&&pendingRequest.month===month)pendingRequest=null;render();if(recovered)status('El pago estaba registrado correctamente.');else if(!keepStatus)status('');}
  catch(e){if(seq===request){data=null;status(e.message||'No se pudieron cargar las liquidaciones.',true);}}
 }
 function setWorking(b){working=b;for(const id of ['settlement-month','settlement-tech','settlement-refresh'])$(id).disabled=b;for(const control of $('settlement-body').querySelectorAll('button,input'))control.disabled=b;}
 function paymentForm(row){
  const box=el('section','card settlement-pay'),h=el('h2','','Registrar pago recibido'),note=el('p','fine','Se aplica primero a los avisos terminados más antiguos. Solo registra dinero que hayas recibido.');
  const form=el('form','settlement-pay-form'),moneyLabel=el('label','','Importe recibido (sin IVA)'),input=el('input');input.name='amount';input.inputMode='decimal';input.required=true;input.value=value(row.pending);input.autocomplete='off';moneyLabel.append(input);
  const dateLabel=el('label','','Fecha del pago'),date=el('input');date.name='payment_date';date.type='date';date.required=true;date.value=dateKey();date.min=$('settlement-month').value+'-01';date.max=dateKey();dateLabel.append(date);
  const submit=el('button','job-primary','Registrar pago');submit.type='submit';
  const fill=button('Saldo completo',()=>{input.value=value(row.pending);},'secondary');const actions=el('div','settlement-pay-actions');actions.append(fill,submit);
  form.append(moneyLabel,dateLabel,actions);box.append(h,note,form);
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(working||role!=='admin')return;const raw=input.value.trim().replace(',','.');
   if(!/^\d+(\.\d{1,2})?$/.test(raw)){status('Introduce un importe válido, con hasta dos decimales.',true);return;}
   const amount=Math.round(Number(raw)*100),month=$('settlement-month').value;
   if(!Number.isSafeInteger(amount)||amount<=0||amount>Number(row.pending)||!date.value||date.value>dateKey()||date.value<month+'-01'){status('Comprueba el importe y la fecha. No puede superar el saldo.',true);return;}
   const fields={technician_id:row.technician_id,month,amount_cents:amount,payment_date:date.value,expected_pending:Number(row.pending)};
   const key=JSON.stringify(fields);
   if(pendingRequest&&pendingRequest.key!==key){status('Hay un registro anterior sin confirmar. Pulsa Actualizar antes de volver a registrar.',true);return;}
   if(!confirm('¿Has recibido '+money(amount)+' de '+row.technician+'? Se registrará el pago, sin realizar ninguna transferencia.'))return;
   if(!pendingRequest)pendingRequest={key,month,id:crypto.randomUUID()};
   const current=seq;setWorking(true);status('Registrando pago…');
   try{await api('settlement_pay',{...fields,id:pendingRequest.id});if(current!==seq||!api)return;pendingRequest=null;status('Pago registrado correctamente.');setWorking(false);await load(true);}
   catch(err){if(current===seq&&api){status((err.message||'No se pudo confirmar el registro.')+' Actualiza para comprobarlo antes de repetir.',true);}}
   finally{if(current===seq&&api)setWorking(false);}
  });return box;
 }
 async function voidBatch(b){
  if(role!=='admin'||working||b.voided_at||!confirm('¿Anular el registro de '+money(b.amount_cents)+'? Los avisos correspondientes volverán a quedar pendientes. Esto no mueve dinero.'))return;
  const current=seq;setWorking(true);status('Anulando registro…');
  try{await api('settlement_void',{id:b.id});if(seq!==current||!api)return;status('Registro anulado.');setWorking(false);await load(true);}
  catch(err){if(seq===current&&api)status(err.message||'No se pudo anular.',true);}
  finally{if(seq===current&&api)setWorking(false);}
 }
 function jobRow(j){
  const article=el('article','settlement-job'),heading=el('div','settlement-job-head'),title=el('div');title.append(el('strong','',ref(j.number)+' · '+j.locality),el('small','fine',j.completed_at?'Finalizado '+fmtDate(j.completed_at):'Revisar estado del aviso'));heading.append(title);
  const state=Number(j.adjustment)>0?'Revisar':Number(j.pending)===0?'Pagado':Number(j.paid)>0?'Parcial':'Pendiente';
  heading.append(el('span','settlement-badge '+({Revisar:'review',Pagado:'paid',Parcial:'partial',Pendiente:'pending'}[state]),state));article.append(heading);
  if(j.band==='previous')article.append(el('small','settlement-prior','Saldo de mes anterior'));
  const amounts=el('div','settlement-job-amounts');for(const [label,cents] of [['Mano de obra',j.labor_cents],['Comisión 30 %',j.commission],['Pagado',j.paid],['Pendiente',j.pending]]){const item=el('div');item.append(el('small','',label),el('strong','',money(cents)));amounts.append(item);}article.append(amounts);if(Number(j.adjustment)>0)article.append(el('p','month-adjustment','Revisar exceso registrado: '+money(j.adjustment)));return article;
 }
 function render(){
  if(!data||!role)return;
  const techSelect=$('settlement-tech');if(role==='admin'){techSelect.replaceChildren();const all=el('option','','Todos los antenistas');all.value='';techSelect.append(all);for(const t of data.technicians||[]){const opt=el('option','',t.name);opt.value=t.id;techSelect.append(opt);}if(selected&&!data.technicians.some(t=>t.id===selected))selected='';techSelect.value=selected;}
  const root=$('settlement-body');root.replaceChildren();
  const filter=r=>!selection()||r.technician_id===selection();
  const summaries=(data.summaries||[]).filter(filter),jobs=(data.jobs||[]).filter(filter),batches=(data.batches||[]).filter(filter);
  const totalBox=el('div','settlement-summary');for(const [label,key,cls] of [['Comisión del mes','month_commission',''],['Pagado de trabajos del mes','month_paid','paid'],['Pendiente de meses anteriores','previous_pending',''],['Total pendiente de liquidar','pending','pending']])totalBox.append(amountTile(label,total(summaries,key),cls));root.append(totalBox);
  if(total(summaries,'adjustment')>0)root.append(el('p','month-adjustment','Hay liquidaciones que revisar por cambios en avisos: '+money(total(summaries,'adjustment'))+'. No se descuentan automáticamente.'));
  if(role==='admin'&&!selection()){
   const list=el('section','card settlement-section');list.append(el('h2','','Por antenista'));
   for(const t of data.technicians||[]){const s=summaries.find(r=>r.technician_id===t.id)||{pending:0,month_commission:0,month_paid:0,previous_pending:0};const row=el('div','settlement-tech-row');const title=el('div');title.append(el('strong','',t.name),el('small','fine','Comisión del mes: '+money(s.month_commission)+' · Liquidado: '+money(s.month_paid)));row.append(title,el('strong','settlement-tech-balance',money(s.pending)),button('Ver liquidación',()=>{selected=t.id;render();}));list.append(row);}if(!data.technicians?.length)list.append(el('p','fine','No hay antenistas registrados.'));root.append(list);
  }else{
   const chosen=summaries[0];if(role==='admin'&&chosen&&Number(chosen.pending)>0)root.append(paymentForm(chosen));
   const section=el('section','card settlement-section');section.append(el('h2','','Avisos finalizados'),el('p','fine','Comisión sin IVA; incluye el mes seleccionado y saldos anteriores.'));
   if(!jobs.length)section.append(el('p','empty','No hay avisos con comisión en este periodo.'));else for(const j of jobs)section.append(jobRow(j));root.append(section);
  }
  const history=el('section','card settlement-section');history.append(el('h2','','Pagos registrados · '+money(total(batches.filter(b=>!b.voided_at),'amount_cents'))),el('p','fine','Fecha real de cada pago de esta liquidación.'));
  for(const b of batches){const row=el('div','settlement-receipt');const info=el('div');info.append(el('strong','',money(b.amount_cents)+' · '+fmtDate(b.payment_date)),el('small','fine',b.technician+' · '+b.allocations.length+' '+(b.allocations.length===1?'aviso':'avisos')));row.append(info,el('span','settlement-badge '+(b.voided_at?'review':'paid'),b.voided_at?'Anulado':'Registrado'));if(role==='admin'&&!b.voided_at)row.append(button('Anular',()=>voidBatch(b),'job-quiet job-danger'));const details=el('details','settlement-receipt-detail'),summary=el('summary','','Ver desglose');details.append(summary);for(const a of b.allocations)details.append(el('p','fine',ref(a.number)+' · '+money(a.amount_cents)));row.append(details);history.append(row);}
  if(!batches.length)history.append(el('p','empty','Todavía no hay pagos registrados en este periodo.'));root.append(history);

 }
 window.RapidSettlements={mount,start,clear,load};
})();
