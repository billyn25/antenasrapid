(() => {
 'use strict';
 const config=window.RAPID_CENTRAL_CONFIG, $=id=>document.getElementById(id);
 const login=$('login'), panel=$('panel'), loginForm=$('login-form');
 let accessRole=null, activationToken=null;
 let token=null, expires=0, dashboard=null, currentRange=null, selectedDay=null, leadRows=[], loadGeneration=0, leadGeneration=0;
 let biometricClient=null, biometricBusy=false;
 const supportsPasskeys=()=>window.location?.origin==='https://www.antenasrapid.com' && !!window.PublicKeyCredential && !!window.supabase?.createClient;
 function createBiometricClient(){return window.supabase.createClient(config.url,config.apikey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,experimental:{passkey:true}},global:{fetch:(url,options)=>fetch(url,{...options,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})}});}
 const labels={visits:'Visitas con permiso',pages:'Páginas vistas',phone:'Clics en teléfono',whatsapp:'WhatsApp directo',form_open:'Aperturas del formulario',form_submit:'Consultas preparadas',leads:'Avisos guardados'};
 const coverageStart='2026-12-09'; // Primer día de recogida (parcial), no reconstruir datos históricos.
 const notes={visits:'Sesiones que permiten medir',pages:'Carga de páginas registradas',phone:'Pulsaciones para llamar',whatsapp:'Pulsaciones en enlace directo',form_open:'Veces que se abre el formulario',form_submit:'Continuar hacia WhatsApp',leads:'Consultas de contacto archivadas'};
 const sources={directo:'Directo / sin referencia',interno:'Entrada interna (origen externo no atribuido)',google:'Google',bing:'Bing',duckduckgo:'DuckDuckGo',yahoo:'Yahoo',facebook:'Facebook',instagram:'Instagram',whatsapp:'WhatsApp',otros:'Otros referidores'};
 const services={tdt:'Antenas TDT',porteros:'Porteros automáticos',videoporteros:'Videoporteros',parabolicas:'Antenas parabólicas','tdt-satelite':'TDT por satélite HD',amplificacion:'Amplificación y distribución','cobertura-movil-servicio':'Cobertura móvil 4G/5G',tomas:'Tomas y cableado de TV',mantenimiento:'Mantenimiento',otros:'Otra consulta'};
 const fmt=new Intl.NumberFormat('es-ES');
 const today=()=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(t=>p.find(x=>x.type===t).value).join('-');};
 const shift=(s,n)=>{let d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
 const dayLabel=s=>new Intl.DateTimeFormat('es-ES',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
 const timeLabel=s=>new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Madrid'}).format(new Date(s));
 function status(el,message,error=false){el.textContent=message;el.classList.toggle('error',error);}
 function el(tag,cls='',value=''){const e=document.createElement(tag);if(cls)e.className=cls;if(value!==null)e.textContent=String(value);return e;}
 function clear(e){e.replaceChildren();}
 // Keep bearer token in memory only, never in the storage shared by public pages.
 function setSession(data){token=data.access_token;expires=Date.now()+Number(data.expires_in||3600)*1000;}
 function forgetSession(){token=null;expires=0;biometricClient=null;$('passkey-register').hidden=true;status($('passkey-status'),'');}
 function showLogin(message=''){accessRole=null;window.RapidJobs.clear();window.RapidSettlements?.clear();window.RapidPush?.clear();loadGeneration++;leadGeneration++;forgetSession();dashboard=null;currentRange=null;leadRows=[];$('report-preview').hidden=true;clear($('report-content'));for(const id of ['metrics','daily','leads','pages','entries','sources','localities','trend','contact-flow','contact-localities'])clear($(id));tab('stats');status($('export-status'),'');status($('report-status'),'');panel.hidden=true;login.hidden=false;$('logout').hidden=true;$('account-role').hidden=true;$('password').value='';$('password-access').open=!supportsPasskeys()||!!message;if(message)status($('login-status'),message,true);}
 async function rpc(name,payload){
  if(!token||expires<Date.now())throw Object.assign(Error('Sesión caducada'),{unauthorized:true});
  const r=await fetch(config.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:config.apikey,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok){const unauth=r.status===401||r.status===403;let message='No se pudo completar la operación';if(!unauth&&name==='rapid_jobs_api'){try{const error=await r.json();if(['22023','40001','23505'].includes(error.code))message=error.code==='23505'?'Este registro ya existe.':error.message;}catch{}}throw Object.assign(Error(message),{unauthorized:unauth});}
  return r.json();
 }
 async function signIn(event){event.preventDefault();status($('login-status'),'Comprobando acceso…');const button=loginForm.querySelector('[type=submit]');if(biometricBusy)return;biometricBusy=true;button.disabled=true;$('passkey-login').disabled=true;
  try{let data;if(supportsPasskeys()){biometricClient=createBiometricClient();const result=await biometricClient.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(result.error)throw Error('Correo o contraseña incorrectos');data=result.data.session;}else{const r=await fetch(config.url+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:config.apikey,'Content-Type':'application/json'},body:JSON.stringify({email:$('email').value.trim(),password:$('password').value}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
   $('password').value='';if(!r.ok)throw Error('Correo o contraseña incorrectos');data=await r.json();} $('password').value='';if(!data?.access_token)throw Error('No se pudo iniciar sesión');setSession(data);await enterPanel();if(!panel.hidden&&biometricClient)$('passkey-register').hidden=false;
  }catch(e){showLogin(e.unauthorized?'Esta cuenta no tiene acceso a Rapid.':e.message||'No se pudo iniciar sesión');}finally{button.disabled=false;biometricBusy=false;$('passkey-login').disabled=false;}
 }
 async function biometricLogin(){if(biometricBusy||!supportsPasskeys())return;biometricBusy=true;$('passkey-login').disabled=true;loginForm.querySelector('[type=submit]').disabled=true;status($('login-status'),'Comprobando tu clave de acceso…');try{biometricClient=createBiometricClient();const {data,error}=await biometricClient.auth.signInWithPasskey();if(error||!data?.session?.access_token)throw Error('No se ha podido acceder con la clave. Puedes usar tu contraseña.');setSession(data.session);await enterPanel();if(!panel.hidden&&biometricClient)$('passkey-register').hidden=false;}catch(e){showLogin('No se ha podido acceder con la clave. Puedes usar tu contraseña.');}finally{biometricBusy=false;$('passkey-login').disabled=false;loginForm.querySelector('[type=submit]').disabled=false;}}
 async function registerBiometric(){const client=biometricClient;if(!client||!token||expires<=Date.now()||panel.hidden||biometricBusy)return;biometricBusy=true;$('passkey-register').disabled=true;try{const {data,error}=await client.auth.registerPasskey();if(client!==biometricClient||panel.hidden)return;if(error||!data?.id)throw Error('No se ha activado la clave de acceso.');status($('passkey-status'),'Clave de acceso activada. Podrás entrar con Face ID en un dispositivo compatible.');}catch{if(client===biometricClient&&!panel.hidden)status($('passkey-status'),'No se ha activado la clave de acceso. Tu contraseña sigue funcionando.',true);}finally{biometricBusy=false;$('passkey-register').disabled=false;}}
 function coverage(){const {start,end}=currentRange;const span=Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;const firstFull=shift(coverageStart,1),retained=shift(today(),-89),prior=shift(start,-span);return {start,end,coverageStart,comparisonAvailable:end<today()&&prior>=firstFull&&prior>=retained,observed: end>=coverageStart,days:(dashboard.days||[]).filter(d=>d.date>=coverageStart)};}
 function coverageMessage(c){if(!c.observed)return 'No hay medición para este intervalo: comenzamos el 9 de diciembre de 2026.';let text='Medición iniciada el 9 de diciembre de 2026 (día parcial). ';if(c.start<coverageStart)text+='Los días anteriores no tienen datos, no son cero. ';if(c.end===today())text+='Hoy aún está en curso. ';if(!c.comparisonAvailable)text+='Comparación no disponible hasta disponer de dos periodos completos de la misma duración.';return text;}
 function tab(name){
  if(accessRole==='technician'&&!['jobs','settlements'].includes(name))name='jobs';
  const admin=accessRole==='admin',stats=admin&&name==='stats',leads=admin&&name==='leads',jobs=name==='jobs',techs=admin&&name==='techs',settlements=name==='settlements';
  $('stats-view').hidden=!stats;$('leads-view').hidden=!leads;$('stats-filter').hidden=!(stats||leads);$('stats-coverage').hidden=!(stats||leads);$('stats-retention').hidden=!(stats||leads);$('report-button').hidden=!stats;$('refresh').hidden=!stats;$('period-actions').hidden=!stats;
  $('settlements-view').hidden=!settlements;$('job-views').hidden=!(jobs||techs);$('jobs-view').hidden=!jobs;$('techs-view').hidden=!techs;
  for(const key of ['stats','leads','techs','jobs','settlements']){$('tab-'+key).hidden=!admin&&!['jobs','settlements'].includes(key);$('tab-'+key).setAttribute('aria-pressed',String(key===name));}
  const titles={jobs:['Central de avisos','Gestiona y asigna los trabajos de los antenistas.'],leads:['Consultas web','Revisa las solicitudes de clientes y conviértelas en avisos de trabajo.'],techs:['Antenistas','Gestiona el acceso, las zonas de trabajo y las invitaciones.'],settlements:['Liquidaciones','Comisiones de trabajos terminados, pagos recibidos y saldo pendiente.'],stats:['Estadísticas','Comprueba las visitas, los contactos y las localidades con más interés.']};
  if(accessRole){const [title,description]=admin?titles[name]:settlements?['Mis liquidaciones','Consulta tus comisiones y los pagos registrados por el administrador.']:['Mis avisos','Consulta y actualiza los trabajos que te han asignado.'];$('panel-title').textContent=title;$('panel-subtitle').textContent=description;}
  if(name!=='jobs'&&name!=='techs'){if(window.RapidJobs.closeEditor)window.RapidJobs.closeEditor(true);else{$('job-editor').hidden=true;clear($('job-editor'));}}
 }
 
 async function pushEdge(action){
  if(!token||expires<Date.now())throw Error('Inicia sesión.');
  const r=await fetch(config.url+'/functions/v1/rapid-jobs-push',{method:'POST',headers:{apikey:config.apikey,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  const result=await r.json();if(!r.ok||!result.ok)throw Error('Notificaciones no disponibles.');return result;
 }
 async function enterPanel(){
   const current=token, result=await rpc('rapid_jobs_api',{p_action:'role',p:{}});if(current!==token)return;
   if(!['admin','technician'].includes(result?.role))throw Object.assign(Error('Cuenta sin acceso'),{unauthorized:true});
   accessRole=result.role;$('account-role').textContent=accessRole==='admin'?'Administrador':'Antenista';$('account-role').hidden=false;$('panel-title').textContent=accessRole==='admin'?'Central de avisos':'Mis avisos';$('panel-subtitle').textContent=accessRole==='admin'?'Gestión, consultas y estadísticas de Antenas Rapid.':'Trabajos que te han asignado.';
   const callJobs=async(action,p)=>{try{return await rpc('rapid_jobs_api',{p_action:action,p});}catch(e){if(e.unauthorized)showLogin('Acceso no autorizado o sesión caducada.');throw e;}};
   await window.RapidJobs.start(accessRole,callJobs,async(action,p={})=>{
    if(accessRole!=='admin'||!token||expires<Date.now())throw Error('Inicia sesión como administrador.');
    let r;try{r=await fetch(config.url+'/functions/v1/rapid-jobs-mail',{method:'POST',headers:{apikey:config.apikey,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,...p}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});}catch{throw Error('No se pudo conectar con el servicio de correo. Prueba desde www.antenasrapid.com.');}
    const result=await r.json().catch(()=>({}));if(!r.ok||!result.ok)throw Error(result.message||'Correo pendiente de envío.');return result;
   },pushEdge);if(current!==token)return;window.RapidSettlements.start(accessRole,callJobs);
   login.hidden=true;panel.hidden=false;$('logout').hidden=false;tab('jobs');if(accessRole==='admin')await load(false);else void window.RapidPush?.start(accessRole,(action,p)=>rpc('rapid_jobs_push_api',{p_action:action,p}),pushEdge);
 }
 function metric(key,current,previous,c){const card=el('article','card metric');card.append(el('span','metric-label',labels[key]),el('strong','',(c.observed?fmt.format(current):'—')),el('span','metric-note',notes[key]));
  if(!c.comparisonAvailable){card.append(el('span','delta','Sin comparación disponible'));return card;}const change=current-previous;card.append(el('span','delta '+(change>0?'up':change<0?'down':''),change===0?'Sin cambios vs. anterior':(change>0?'+':'')+fmt.format(change)+' vs. anterior'+(previous>0?' ('+(change>0?'+':'')+new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(change/previous*100)+' %)':'')));return card;}
 function rank(id,rows,label){const c=$(id);clear(c);if(!rows?.length){c.append(el('p','empty','Sin datos en este periodo.'));return;}for(const row of rows){const r=el('div','rank');r.append(el('span','',label(row)),el('span','',fmt.format(row.n)));c.append(r);}}
 function renderLocalities(rows){const c=$('localities');clear(c);if(!rows?.length){c.append(el('p','empty','Sin visitas registradas por localidad.'));return;}const t=el('table'),head=el('thead'),tr=el('tr');for(const v of ['Localidad','Vistas','Tel.','WA','Form.'])tr.append(el('th','',v));head.append(tr);t.append(head);const tbody=el('tbody');for(const row of rows){const tr=el('tr');for(const v of [row.locality+', '+row.province,row.pages,row.phone,row.whatsapp,row.form_submit])tr.append(el('td','',v));tbody.append(tr);}t.append(tbody);c.append(t);}
 function renderTrend(days){
  const container=$('trend');clear(container);
  if(!days.length){container.append(el('p','empty','Todavía no hay días medidos en este intervalo.'));return;}
  const rows=[...days].sort((a,b)=>a.date.localeCompare(b.date));
  const count=(d,k)=>Math.max(0,Number(d[k])||0);
  const peak=Math.max(1,...rows.flatMap(d=>[count(d,'visits'),count(d,'pages')]));
  const step=Math.max(1,Math.ceil(peak/4));const max=step*4;
  const w=Math.max(480,rows.length*88+60),h=250,l=44,r=16,t=17,b=43,plot=h-t-b,slot=(w-l-r)/rows.length;
  const svg=(tag,attrs={},value)=>{const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(value!==undefined)node.textContent=value;return node;};
  const chart=svg('svg',{class:'trend-chart',viewBox:'0 0 '+w+' '+h,width:w,height:h,role:'group','aria-label':'Gráfica de visitas y páginas vistas por día. Selecciona una fecha para consultar sus cifras.'});
  const scroll=el('div','trend-scroll');scroll.setAttribute('aria-label','Gráfica desplazable');scroll.classList.toggle('trend-dense',rows.length>5);
  const detail=el('div','trend-detail');detail.setAttribute('aria-live','polite');
  const valueLine=el('p','trend-values'),dateLine=el('strong','trend-date');detail.append(dateLine,valueLine);
  const groups=[];
  const choose=i=>{const d=rows[i];groups.forEach((group,index)=>group.setAttribute('aria-pressed',String(index===i)));dateLine.textContent=dayLabel(d.date)+(d.date===today()?' · Hoy, en curso':d.date===coverageStart?' · Inicio parcial':'');valueLine.textContent=fmt.format(count(d,'visits'))+' visitas con permiso · '+fmt.format(count(d,'pages'))+' páginas vistas';};
  for(let i=0;i<=4;i++){const y=t+plot*(1-i/4);chart.append(svg('line',{x1:l,y1:y,x2:w-r,y2:y,class:'chart-grid'}),svg('text',{x:l-9,y:y+4,'text-anchor':'end',class:'chart-axis'},fmt.format(step*i)));}
  const short=s=>new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
  rows.forEach((d,i)=>{
   const x=l+slot*(i+.5),bw=Math.min(30,slot*.32),g=svg('g',{class:'chart-day',tabindex:0,role:'button','aria-pressed':'false','aria-label':dayLabel(d.date)+': '+count(d,'visits')+' visitas con permiso y '+count(d,'pages')+' páginas vistas'+(d.date===today()?' (día en curso)':d.date===coverageStart?' (día parcial)':'')});
   groups.push(g);g.append(svg('rect',{x:x-slot*.48,y:t,width:slot*.96,height:plot+30,rx:5,class:'chart-hit'}));
   for(const [j,k] of ['visits','pages'].entries()){const v=count(d,k),barH=plot*v/max;g.append(svg('rect',{x:x+(j?2:-bw-2),y:t+plot-barH,width:bw,height:barH,rx:Math.min(4,barH/2),class:'chart-bar '+k}));g.append(svg('text',{x:x+(j?bw/2+2:-bw/2-2),y:t+plot-barH-6,'text-anchor':'middle',class:'chart-value '+k},fmt.format(v)));}
   if(rows.length<=15||i%Math.ceil(rows.length/12)===0||i===rows.length-1)g.append(svg('text',{x,y:t+plot+19,'text-anchor':'middle',class:'chart-axis'},short(d.date)));
   g.addEventListener('pointerenter',()=>choose(i));g.addEventListener('focus',()=>choose(i));g.addEventListener('click',()=>choose(i));g.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(i);}});
   chart.append(g);
  });
  scroll.append(chart);container.append(scroll,detail);
  choose(rows.length-1);
  const table=el('details','trend-table');table.append(el('summary','','Ver cifras por día'));const list=el('div','table-scroll');const tabular=el('table'),thead=el('thead'),head=el('tr');for(const text of ['Fecha','Visitas con permiso','Páginas vistas'])head.append(el('th','',text));thead.append(head);tabular.append(thead);const body=el('tbody');for(const d of rows){const row=el('tr');for(const text of [dayLabel(d.date),fmt.format(count(d,'visits')),fmt.format(count(d,'pages'))])row.append(el('td','',text));body.append(row);}tabular.append(body);list.append(tabular);table.append(list);container.append(table);
 }
 function renderContact(data,c){
  const flow=$('contact-flow'),local=$('contact-localities');clear(flow);clear(local);
  if(!c.observed){for(const box of [flow,local])box.append(el('p','empty','No hay medición para este intervalo.'));return;}
  const totals=data.current||{},n=k=>Math.max(0,Number(totals[k])||0),actions=n('phone')+n('whatsapp')+n('form_submit');
  const stats=el('div','contact-summary');for(const [name,value] of [['Acciones de contacto',fmt.format(actions)],['Páginas por visita',n('visits')?new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(n('pages')/n('visits')):'—']]){const box=el('div','contact-kpi');box.append(el('span','',name),el('strong','',value));stats.append(box);}flow.append(stats);
  const steps=el('div','contact-steps'),maximum=Math.max(1,n('visits'),n('form_open'),n('form_submit'));
  for(const [key,label] of [['visits','Visitas medidas'],['form_open','Aperturas del formulario'],['form_submit','Consultas preparadas']]){
   const row=el('div','contact-step'),top=el('div','contact-step-label');top.append(el('span','',label),el('strong','',fmt.format(n(key))));const meter=el('meter');meter.min=0;meter.max=maximum;meter.value=n(key);meter.setAttribute('aria-label',label+': '+fmt.format(n(key)));row.append(top,meter);steps.append(row);
  }flow.append(steps);
  const saved=el('div','contact-saved');saved.append(el('span','','Avisos guardados (medición independiente)'),el('strong','',fmt.format(n('leads'))));flow.append(saved);
  flow.append(el('p','fine','Son conteos de acciones, no un embudo de personas únicas. Las aperturas y consultas pueden repetirse. Los clics no confirman una llamada o un WhatsApp enviado.'));
  const ranking=(data.localities||[]).map(r=>({r,actions:['phone','whatsapp','form_submit'].reduce((a,k)=>a+Math.max(0,Number(r[k])||0),0)})).filter(x=>x.actions>0).sort((a,b)=>b.actions-a.actions||Number(b.r.pages)-Number(a.r.pages)||String(a.r.locality).localeCompare(String(b.r.locality),'es'));
  if(!ranking.length){local.append(el('p','empty','Todavía no hay acciones de contacto registradas en las localidades de este intervalo.'));return;}
  for(const [i,{r,actions}] of ranking.slice(0,8).entries()){const row=el('div','contact-rank'),num=el('span','rank-number',i+1),copy=el('div','rank-copy');copy.append(el('strong','',r.locality+', '+r.province),el('span','',fmt.format(r.pages)+' vistas · '+fmt.format(r.phone)+' tel. · '+fmt.format(r.whatsapp)+' WA · '+fmt.format(r.form_submit)+' consultas'));row.append(num,copy,el('strong','rank-total',fmt.format(actions)));local.append(row);}
  local.append(el('p','fine','Ranking de las localidades incluidas en los datos del panel (hasta 100). Una acción muestra interés, no un trabajo contratado.'));
 }
 function render(){const data=dashboard,c=coverage();$('coverage-title').textContent=c.comparisonAvailable?'Periodo completo':'Disponibilidad de datos';$('coverage-note').textContent=coverageMessage(c);clear($('metrics'));for(const key of ['visits','pages','phone','whatsapp','form_open','form_submit','leads'])$('metrics').append(metric(key,Number(data.current?.[key]||0),Number(data.previous?.[key]||0),c));const capture=$('capture');capture.textContent=data.capture?.stats_enabled&&data.capture?.leads_enabled?'Captura activa':data.capture?.stats_enabled?'Solo estadísticas activas':data.capture?.leads_enabled?'Solo avisos activos':'Captura todavía desactivada';capture.classList.toggle('paused',!(data.capture?.stats_enabled&&data.capture?.leads_enabled));
  renderTrend(c.days);renderContact(data,c);clear($('daily'));if(!c.days.length)$('daily').append(el('p','empty','No hay días con recogida de avisos en este intervalo.'));for(const d of c.days){const b=el('button','day');b.type='button';b.dataset.day=d.date;b.setAttribute('aria-pressed',String(d.date===selectedDay));b.classList.toggle('selected',d.date===selectedDay);b.append(el('strong','',dayLabel(d.date)),el('span','day-count',fmt.format(d.leads)+' '+(Number(d.leads)===1?'consulta':'consultas')),el('span','',d.date===today()?'Hoy, en curso':d.date===coverageStart?'Inicio parcial':'Ver solicitudes'));b.addEventListener('click',()=>void selectDay(d.date));$('daily').append(b);}
  rank('pages',data.pages,r=>r.path==='/'?'Portada':r.path);rank('entries',data.entries,r=>r.path==='/'?'Portada':r.path);rank('sources',data.sources,r=>sources[r.source]||'Otros');renderLocalities(data.localities);
 }
 async function load(initial=false){if(accessRole!=='admin')return;const generation=++loadGeneration;leadGeneration++;const end=$('end-date').value,period=$('period').value,start=period==='custom'?$('start-date').value:end?shift(end,-Number(period)+1):'';if(!end||!start||start>end||start<shift(today(),-89)||end>today()){$('refresh').disabled=false;$('report-button').disabled=true;$('export-leads').disabled=true;status($('load-status'),'Elige un intervalo válido dentro de los últimos 90 días.',true);return;}status($('load-status'),'Cargando…');$('refresh').disabled=true;$('report-button').disabled=true;$('export-leads').disabled=true;
  try{const data=await rpc('rapid_dashboard',{p_start:start,p_end:end});if(generation!==loadGeneration)return;dashboard=data;currentRange={start,end};selectedDay=(data.days||[]).some(d=>d.date===selectedDay&&d.date>=coverageStart)?selectedDay:end>=coverageStart?end:null;login.hidden=true;panel.hidden=false;$('logout').hidden=false;render();status($('load-status'),'Datos actualizados.');if(selectedDay)void selectDay(selectedDay);else{leadRows=[];clear($('leads'));$('leads').append(el('p','empty','No hay medición en este intervalo.'));}
  }catch(e){if(generation!==loadGeneration)return;if(e.unauthorized||initial){showLogin(e.unauthorized?'Acceso no autorizado o sesión caducada.':'No se pudo comprobar la cuenta.');}else {currentRange=null;status($('load-status'),'No se pudo actualizar. Se muestran los datos anteriores.',true);}}finally{if(generation===loadGeneration){$('refresh').disabled=false;$('report-button').disabled=!currentRange;$('export-leads').disabled=!currentRange;}}
 }
 function leadText(r){return ['Consulta preparada · Antenas Rapid','Provincia: '+r.province,'Localidad: '+r.locality,'Teléfono de contacto: '+r.phone,'Servicio: '+(services[r.service]||r.service),...(r.channels?['Canales: '+r.channels]:[]),...(r.timing?['Cuándo ocurre: '+r.timing]:[]),...(r.issue?['Qué ocurre: '+r.issue]:[]),...(r.scope?['Afecta a: '+r.scope]:[]),...(r.details?['Detalles: '+r.details]:[])].join('\n');}
 function renderLeads(){
  clear($('leads'));if(!leadRows.length)$('leads').append(el('p','empty','No hay consultas guardadas en este día.'));
  for(const r of leadRows){
   const article=el('article','lead'),head=el('div','lead-head'),name=el('div','lead-name');
   name.append(el('span','lead-province',r.province||''),el('span','lead-title',r.locality+' · '+(services[r.service]||r.service)));head.append(name,el('span','lead-time',timeLabel(r.received_at)));
   const info=el('dl','lead-details');
   for(const [label,value] of [['Teléfono de contacto',r.phone],['Qué ocurre',r.issue],['Canales',r.channels],['Cuándo ocurre',r.timing],['Afecta a',r.scope],['Detalles',r.details]]){if(!value)continue;const row=el('div',label==='Detalles'?'lead-full':'');row.append(el('dt','',label),el('dd','',value));info.append(row);}
   const actions=el('div','lead-actions');
   const copy=el('button','secondary','Copiar consulta');copy.type='button';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(leadText(r));copy.textContent='Copiado';}catch{copy.textContent='No se pudo copiar';}});
   const create=el('button','job-primary','Crear aviso');create.type='button';create.addEventListener('click',()=>{tab('jobs');window.RapidJobs.create(r);});
   actions.append(copy,create);article.append(head,info,actions);$('leads').append(article);
  }
 }
 async function selectDay(day,more=false){if(!day||day<coverageStart)return;const generation=++leadGeneration;if(!more){selectedDay=day;leadRows=[];clear($('leads'));$('leads').append(el('p','empty','Cargando avisos…'));$('leads-title').textContent='Consultas · '+dayLabel(day);for(const b of $('daily').querySelectorAll('button')){const active=b.dataset.day===day;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));}}$('more-leads').hidden=true;
  try{const rows=await rpc('rapid_get_leads',{p_day:day,p_before:more&&leadRows.length?leadRows.at(-1).received_at:null});if(generation!==leadGeneration)return;leadRows.push(...rows);renderLeads();$('more-leads').hidden=rows.length<100;}catch(e){if(generation!==leadGeneration)return;if(e.unauthorized)showLogin('Acceso no autorizado o sesión caducada.');else{clear($('leads'));$('leads').append(el('p','empty',e.message));}}
 }
 $('end-date').value=today();$('end-date').max=today();$('end-date').min=shift(today(),-89);$('start-date').value=shift(today(),-6);$('start-date').min=shift(today(),-89);$('start-date').max=today();
 $('period').addEventListener('change',()=>{const custom=$('period').value==='custom';$('start-date').hidden=!custom;$('start-label').hidden=!custom;if(custom)$('start-date').max=$('end-date').value;void load();});$('end-date').addEventListener('change',()=>{$('start-date').max=$('end-date').value;void load();});$('start-date').addEventListener('change',()=>void load());$('refresh').addEventListener('click',()=>void load());$('more-leads').addEventListener('click',()=>void selectDay(selectedDay,true));
 $('toggle-password').addEventListener('click',()=>{const p=$('password');p.type=p.type==='password'?'text':'password';$('toggle-password').textContent=p.type==='password'?'Mostrar':'Ocultar';});
 $('logout').addEventListener('click',()=>{const old=token;showLogin();status($('login-status'),'Sesión cerrada.');if(old)void fetch(config.url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:config.apikey,Authorization:'Bearer '+old},credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{});});
 // Aggregate-only client report. Never renders or copies leadRows, contact details or identifiers.
 function reportTable(parent,title,headers,rows){const section=el('section','report-section');section.append(el('h2','',title));
  if(!rows.length){section.append(el('p','empty','Sin datos durante el periodo.'));parent.append(section);return;}
  const table=el('table','report-table'),thead=el('thead'),h=el('tr');for(const label of headers)h.append(el('th','',label));thead.append(h);table.append(thead);
  const tbody=el('tbody');for(const row of rows){const tr=el('tr');for(const v of row)tr.append(el('td','',v));tbody.append(tr);}table.append(tbody);section.append(table);parent.append(section);
 }
 function buildReport(){if(!dashboard||!currentRange)return;const c=coverage();status($('report-status'),'');const out=$('report-content');clear(out);
  const top=el('div','report-brand');top.append(el('div','report-logo','ANTENAS RAPID'),el('span','','Informe de actividad web'));out.append(top);
  const title=el('h1','','Informe de avisos y estadísticas');title.id='report-title';out.append(title);
  out.append(el('p','report-period',currentRange.start+' a '+currentRange.end+' · Horario peninsular'),el('p','report-disclaimer',coverageMessage(c)));
  out.append(el('p','report-disclaimer','Estadísticas de usuarios que han dado permiso. Los clics en teléfono y WhatsApp indican intención de contacto, no llamadas realizadas ni mensajes enviados. Las consultas guardadas se cuentan aparte. No se incluyen datos personales de clientes.'));
  const keys=['visits','pages','phone','whatsapp','form_open','form_submit','leads'];
  reportTable(out,'Resumen y comparación',['Indicador','Periodo','Anterior','Variación'],keys.map(k=>{const a=Number(dashboard.current?.[k]||0),b=Number(dashboard.previous?.[k]||0);return [labels[k],c.observed?fmt.format(a):'—',c.comparisonAvailable?fmt.format(b):'—',c.comparisonAvailable?(a>b?'+':'')+fmt.format(a-b):'—'];}));
  reportTable(out,'Evolución diaria',['Día','Visitas','Vistas','Tel.','WA','Form.','Avisos'],[...c.days].reverse().map(d=>[d.date,fmt.format(d.visits),fmt.format(d.pages),fmt.format(d.phone),fmt.format(d.whatsapp),fmt.format(d.form_submit),fmt.format(d.leads)]));
  reportTable(out,'Localidades destacadas',['Localidad','Vistas','Tel.','WA','Form.'],(dashboard.localities||[]).slice(0,10).map(r=>[r.locality+', '+r.province,r.pages,r.phone,r.whatsapp,r.form_submit]));
  reportTable(out,'Páginas más vistas',['Página','Vistas'],(dashboard.pages||[]).slice(0,10).map(r=>[r.path==='/'?'Portada':r.path,fmt.format(r.n)]));
  reportTable(out,'Páginas de entrada',['Página','Entradas'],(dashboard.entries||[]).slice(0,10).map(r=>[r.path==='/'?'Portada':r.path,fmt.format(r.n)]));
  reportTable(out,'Procedencia de visitas',['Origen','Visitas'],(dashboard.sources||[]).map(r=>[sources[r.source]||'Otros',fmt.format(r.n)]));
  out.append(el('p','report-foot','Antenas Rapid · Informe generado el '+today()+' · Retención de datos: 90 días. Las comparaciones requieren periodos completos equivalentes.'));
  $('report-preview').hidden=false;$('close-report').focus();
 }
 $('report-button').addEventListener('click',buildReport);
 $('close-report').addEventListener('click',()=>{$('report-preview').hidden=true;clear($('report-content'));$('report-button').focus();});
 function downloadPdf(bytes,filename){const blob=new Blob([bytes],{type:'application/pdf'});const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
 $('print-report').addEventListener('click',()=>{if(!dashboard||!currentRange||!token)return;try{const c=coverage();downloadPdf(window.RapidPDF.buildClient({...dashboard,...c,today:today()}),'Rapid-informe-'+c.start+'-'+c.end+'.pdf');status($('report-status'),'PDF preparado.');}catch{status($('report-status'),'No se pudo crear el PDF. Vuelve a intentarlo.',true);}});
for(const key of ['stats','leads','techs','jobs','settlements'])$('tab-'+key).addEventListener('click',()=>{tab(key);if(key==='leads'&&accessRole==='admin')void load();if(key==='settlements'&&accessRole)void window.RapidSettlements.load();if(key==='jobs'&&accessRole)void window.RapidJobs.refresh().catch(()=>{});});
 $('panel-home').addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!accessRole||panel.hidden)return;e.preventDefault();if(window.RapidJobs.closeEditor)window.RapidJobs.closeEditor(true);tab('jobs');window.scrollTo?.({top:0,behavior:'smooth'});});
 async function exportLeads(){if(!dashboard||!currentRange||!token)return;const c=coverage();if(!window.confirm('Este PDF privado contiene teléfonos y datos de contacto. ¿Descargar únicamente para uso interno?'))return;const generation=loadGeneration,button=$('export-leads');button.disabled=true;status($('export-status'),'Preparando avisos del intervalo…');const rows=[];try{for(const day of c.days.filter(d=>Number(d.leads)>0)){let before=null,received=0;for(;;){const batch=await rpc('rapid_get_leads',{p_day:day.date,p_before:before});if(generation!==loadGeneration||!token)throw Error('El intervalo ha cambiado.');if(!Array.isArray(batch))throw Error('Respuesta incompleta.');rows.push(...batch);received+=batch.length;if(batch.length<100)break;const last=batch.at(-1).received_at;if(!last||last===before)throw Error('No se pudo completar la descarga.');before=last;}if(received<Number(day.leads))throw Error('Hay avisos pendientes. Actualiza el periodo y vuelve a intentar.');}if(generation!==loadGeneration||!token||expires<Date.now())throw Error('El intervalo o la sesión ha cambiado.');downloadPdf(window.RapidPDF.buildInternal({start:c.start,end:c.end,coverageStart,rows}),'Rapid-avisos-PRIVADO-'+c.start+'-'+c.end+'.pdf');status($('export-status'),fmt.format(rows.length)+' avisos incluidos en el PDF privado.');}catch(e){if(e.unauthorized)showLogin('Acceso no autorizado o sesión caducada.');else status($('export-status'),e.message||'No se pudo completar la descarga.',true);}finally{button.disabled=false;}}
 $('export-leads').addEventListener('click',()=>void exportLeads());
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('report-preview').hidden)$('close-report').click();});
 function activationMode(){
  if(window.location?.origin!=='https://www.antenasrapid.com'||!window.supabase||!window.location.hash)return;
  const h=new URLSearchParams(window.location.hash.slice(1)),value=h.get('alta'),type=h.get('tipo');
  if(!value||!['invite','magiclink'].includes(type)||!/^[a-zA-Z0-9_-]{20,250}$/.test(value))return;
  activationToken={token_hash:value,type};window.history.replaceState(null,'',window.location.pathname+window.location.search);
  $('activation').hidden=false;$('password-access').hidden=true;$('passkey-login').hidden=true;$('passkey-hint').hidden=true;
 }
 $('activation-form').addEventListener('submit',async event=>{
   event.preventDefault();if(!activationToken||biometricBusy)return;const password=$('activation-password').value;
   if(password.length<8||password!==$('activation-confirm').value){status($('login-status'),'Comprueba que las dos contraseñas coincidan.',true);return;}
   biometricBusy=true;try{
    biometricClient=createBiometricClient();const {data,error}=await biometricClient.auth.verifyOtp(activationToken);activationToken=null;
    if(error||!data?.session?.access_token)throw Error('La invitación ha caducado o ya se ha utilizado. Contacta con el administrador.');
    setSession(data.session);
    const profile=await rpc('rapid_jobs_api',{p_action:'role',p:{}});if(profile?.role!=='technician')throw Error('La invitación no corresponde a un antenista activo.');
    const change=await biometricClient.auth.updateUser({password});if(change.error)throw Error('No se ha podido establecer la contraseña.');await rpc('rapid_jobs_api',{p_action:'finish_activation',p:{}});
    $('activation').hidden=true;$('password-access').hidden=false;await enterPanel();if(!panel.hidden)$('passkey-register').hidden=!supportsPasskeys();
   }catch(e){if(biometricClient)await biometricClient.auth.signOut({scope:'local'}).catch(()=>{});showLogin(e.message);$('activation').hidden=true;$('password-access').hidden=false;$('passkey-login').hidden=!supportsPasskeys();$('passkey-hint').hidden=!supportsPasskeys();}
   finally{$('activation-password').value='';$('activation-confirm').value='';biometricBusy=false;}
 });
 window.RapidJobs.mount();window.RapidSettlements.mount();
 const passkeyAvailable=supportsPasskeys();$('passkey-login').hidden=!passkeyAvailable;$('passkey-hint').hidden=!passkeyAvailable;$('password-access').open=!passkeyAvailable;$('passkey-login').addEventListener('click',biometricLogin);$('passkey-register').addEventListener('click',registerBiometric);loginForm.addEventListener('submit',signIn);activationMode();
})();
