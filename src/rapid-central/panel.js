(() => {
 'use strict';
 const config=window.RAPID_CENTRAL_CONFIG, $=id=>document.getElementById(id);
 const login=$('login'), panel=$('panel'), loginForm=$('login-form');
 let token=null, expires=0, dashboard=null, currentRange=null, selectedDay=null, leadRows=[], loadGeneration=0, leadGeneration=0;
 const labels={visits:'Visitas con permiso',pages:'Páginas vistas',phone:'Clics en teléfono',whatsapp:'WhatsApp directo',form_open:'Aperturas del formulario',form_submit:'Consultas preparadas',leads:'Avisos guardados'};
 const sources={directo:'Directo / sin referencia',interno:'Navegación interna',google:'Google',bing:'Bing',duckduckgo:'DuckDuckGo',yahoo:'Yahoo',facebook:'Facebook',instagram:'Instagram',whatsapp:'WhatsApp',otros:'Otros referidores'};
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
 function forgetSession(){token=null;expires=0;}
 function showLogin(message=''){loadGeneration++;leadGeneration++;forgetSession();dashboard=null;currentRange=null;leadRows=[];$('report-preview').hidden=true;clear($('report-content'));for(const id of ['metrics','daily','leads','pages','entries','sources','localities'])clear($(id));panel.hidden=true;login.hidden=false;$('logout').hidden=true;$('password').value='';if(message)status($('login-status'),message,true);}
 async function rpc(name,payload){
  if(!token||expires<Date.now())throw Object.assign(Error('Sesión caducada'),{unauthorized:true});
  const r=await fetch(config.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:config.apikey,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok)throw Object.assign(Error('No se pudo cargar la central'),{unauthorized:r.status===401||r.status===403});
  return r.json();
 }
 async function signIn(event){event.preventDefault();status($('login-status'),'Comprobando acceso…');const button=loginForm.querySelector('[type=submit]');button.disabled=true;
  try{const r=await fetch(config.url+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:config.apikey,'Content-Type':'application/json'},body:JSON.stringify({email:$('email').value.trim(),password:$('password').value}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
   $('password').value='';if(!r.ok)throw Error('Correo o contraseña incorrectos');const data=await r.json();if(!data.access_token)throw Error('No se pudo iniciar sesión');setSession(data);await load(true);
  }catch(e){showLogin(e.unauthorized?'Esta cuenta no tiene acceso a Rapid.':e.message||'No se pudo iniciar sesión');}finally{button.disabled=false;}
 }
 function metric(key,current,previous){const card=el('article','card metric');card.append(el('span','metric-label',labels[key]),el('strong','',fmt.format(current)));
  const change=current-previous;card.append(el('span','delta '+(change>0?'up':change<0?'down':''),change===0?'Sin cambios vs. anterior':(change>0?'+':'')+fmt.format(change)+' vs. anterior'));return card;}
 function rank(id,rows,label){const c=$(id);clear(c);if(!rows?.length){c.append(el('p','empty','Sin datos en este periodo.'));return;}for(const row of rows){const r=el('div','rank');r.append(el('span','',label(row)),el('span','',fmt.format(row.n)));c.append(r);}}
 function renderLocalities(rows){const c=$('localities');clear(c);if(!rows?.length){c.append(el('p','empty','Sin visitas registradas por localidad.'));return;}const t=el('table'),head=el('thead'),tr=el('tr');for(const v of ['Localidad','Vistas','Tel.','WA','Form.'])tr.append(el('th','',v));head.append(tr);t.append(head);const tbody=el('tbody');for(const row of rows){const tr=el('tr');for(const v of [row.locality+', '+row.province,row.pages,row.phone,row.whatsapp,row.form_submit])tr.append(el('td','',v));tbody.append(tr);}t.append(tbody);c.append(t);}
 function render(){const data=dashboard;clear($('metrics'));for(const key of ['visits','pages','phone','whatsapp','form_open','form_submit','leads'])$('metrics').append(metric(key,Number(data.current?.[key]||0),Number(data.previous?.[key]||0)));const capture=$('capture');capture.textContent=data.capture?.stats_enabled&&data.capture?.leads_enabled?'Captura activa':data.capture?.stats_enabled?'Solo estadísticas activas':data.capture?.leads_enabled?'Solo avisos activos':'Captura todavía desactivada';capture.classList.toggle('paused',!(data.capture?.stats_enabled&&data.capture?.leads_enabled));
  clear($('daily'));for(const d of data.days||[]){const b=el('button','day');b.type='button';b.dataset.day=d.date;b.setAttribute('aria-pressed',String(d.date===selectedDay));b.classList.toggle('selected',d.date===selectedDay);b.append(el('strong','',dayLabel(d.date)),el('span','',fmt.format(d.visits)+' visitas · '+fmt.format(d.pages)+' vistas'),el('span','',fmt.format(d.phone)+' tel. · '+fmt.format(d.whatsapp)+' WA · '+fmt.format(d.form_open)+' aperturas'),el('span','',fmt.format(d.leads)+' avisos guardados'));b.addEventListener('click',()=>void selectDay(d.date));$('daily').append(b);}
  rank('pages',data.pages,r=>r.path==='/'?'Portada':r.path);rank('entries',data.entries,r=>r.path==='/'?'Portada':r.path);rank('sources',data.sources,r=>sources[r.source]||'Otros');renderLocalities(data.localities);
 }
 async function load(initial=false){const generation=++loadGeneration;const end=$('end-date').value,period=$('period').value,start=period==='custom'?$('start-date').value:end?shift(end,-Number(period)+1):'';if(!end||!start||start>end||start<shift(today(),-89)||end>today()){status($('load-status'),'Elige un intervalo válido dentro de los últimos 90 días.',true);return;}status($('load-status'),'Cargando…');$('refresh').disabled=true;
  try{const data=await rpc('rapid_dashboard',{p_start:start,p_end:end});if(generation!==loadGeneration)return;dashboard=data;currentRange={start,end};selectedDay=(data.days||[]).some(d=>d.date===selectedDay)?selectedDay:end;login.hidden=true;panel.hidden=false;$('logout').hidden=false;render();status($('load-status'),'Datos actualizados.');void selectDay(selectedDay);
  }catch(e){if(generation!==loadGeneration)return;if(e.unauthorized||initial){showLogin(e.unauthorized?'Acceso no autorizado o sesión caducada.':'No se pudo comprobar la cuenta.');}else status($('load-status'),e.message,true);}finally{if(generation===loadGeneration)$('refresh').disabled=false;}
 }
 function leadText(r){return ['Consulta preparada · Antenas Rapid','Provincia: '+r.province,'Localidad: '+r.locality,'Teléfono de contacto: '+r.phone,'Servicio: '+(services[r.service]||r.service),...(r.channels?['Canales: '+r.channels]:[]),...(r.timing?['Cuándo ocurre: '+r.timing]:[]),...(r.issue?['Qué ocurre: '+r.issue]:[]),...(r.scope?['Afecta a: '+r.scope]:[]),...(r.details?['Detalles: '+r.details]:[])].join('\n');}
 function renderLeads(){clear($('leads'));if(!leadRows.length)$('leads').append(el('p','empty','No hay avisos guardados en este día.'));for(const r of leadRows){const article=el('article','lead'),head=el('div','lead-head');head.append(el('span','lead-title',r.locality+' · '+(services[r.service]||r.service)),el('span','lead-time',timeLabel(r.received_at)));const copy=el('button','','Copiar aviso');copy.type='button';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(leadText(r));copy.textContent='Copiado';}catch{copy.textContent='Selecciona el texto para copiarlo';}});article.append(head,el('p','',leadText(r)),copy);$('leads').append(article);}}
 async function selectDay(day,more=false){if(!day)return;const generation=++leadGeneration;if(!more){selectedDay=day;leadRows=[];clear($('leads'));$('leads').append(el('p','empty','Cargando avisos…'));$('leads-title').textContent='Avisos · '+dayLabel(day);for(const b of $('daily').querySelectorAll('button')){const active=b.dataset.day===day;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));}}$('more-leads').hidden=true;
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
 function buildReport(){if(!dashboard||!currentRange)return;const out=$('report-content');clear(out);
  const top=el('div','report-brand');top.append(el('div','report-logo','ANTENAS RAPID'),el('span','','Informe de actividad web'));out.append(top);
  const title=el('h1','','Informe de avisos y estadísticas');title.id='report-title';out.append(title);
  out.append(el('p','report-period',currentRange.start+' a '+currentRange.end+' · Horario peninsular'));
  out.append(el('p','report-disclaimer','Estadísticas de usuarios que han dado permiso. Los clics en teléfono y WhatsApp indican intención de contacto, no llamadas realizadas ni mensajes enviados. Las consultas guardadas se cuentan aparte. No se incluyen datos personales de clientes.'));
  const keys=['visits','pages','phone','whatsapp','form_open','form_submit','leads'];
  reportTable(out,'Resumen y comparación',['Indicador','Periodo','Anterior','Variación'],keys.map(k=>{const a=Number(dashboard.current?.[k]||0),b=Number(dashboard.previous?.[k]||0);return [labels[k],fmt.format(a),fmt.format(b),(a>b?'+':'')+fmt.format(a-b)];}));
  reportTable(out,'Evolución diaria',['Día','Visitas','Vistas','Tel.','WA','Form.','Avisos'],[...(dashboard.days||[])].reverse().map(d=>[d.date,fmt.format(d.visits),fmt.format(d.pages),fmt.format(d.phone),fmt.format(d.whatsapp),fmt.format(d.form_submit),fmt.format(d.leads)]));
  reportTable(out,'Localidades destacadas',['Localidad','Vistas','Tel.','WA','Form.'],(dashboard.localities||[]).slice(0,10).map(r=>[r.locality+', '+r.province,r.pages,r.phone,r.whatsapp,r.form_submit]));
  reportTable(out,'Páginas más vistas',['Página','Vistas'],(dashboard.pages||[]).slice(0,10).map(r=>[r.path==='/'?'Portada':r.path,fmt.format(r.n)]));
  reportTable(out,'Páginas de entrada',['Página','Entradas'],(dashboard.entries||[]).slice(0,10).map(r=>[r.path==='/'?'Portada':r.path,fmt.format(r.n)]));
  reportTable(out,'Procedencia de visitas',['Origen','Visitas'],(dashboard.sources||[]).map(r=>[sources[r.source]||'Otros',fmt.format(r.n)]));
  out.append(el('p','report-foot','Antenas Rapid · Informe generado el '+today()+' · Retención de datos: 90 días. Comparación con el periodo anterior de igual duración, limitada a los datos disponibles.'));
  $('report-preview').hidden=false;$('close-report').focus();
 }
 $('report-button').addEventListener('click',buildReport);
 $('close-report').addEventListener('click',()=>{$('report-preview').hidden=true;clear($('report-content'));$('report-button').focus();});
 $('print-report').addEventListener('click',()=>window.print());
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('report-preview').hidden)$('close-report').click();});
 loginForm.addEventListener('submit',signIn);
})();
