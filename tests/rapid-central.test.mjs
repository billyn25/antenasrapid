import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

const tracker=fs.readFileSync('src/rapid-central/tracker.js','utf8');
const panel=fs.readFileSync('src/rapid-central/panel.js','utf8');
function storage(initial={}){const m=new Map(Object.entries(initial));return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),has:k=>m.has(k)};}
function node(tag='div'){return {tag,hidden:false,disabled:false,textContent:'',value:'',dataset:{},children:[],handlers:{},classList:{toggle(){}},append(...xs){this.children.push(...xs)},replaceChildren(){this.children=[];this.textContent=''},addEventListener(k,h){this.handlers[k]=h},attributes:{},setAttribute(k,v){this.attributes[k]=v},querySelectorAll(){return this.children.filter(x=>x.tag==='button')},focus(){},remove(){},click(){return this.handlers.click?.({preventDefault(){}})}};}
function trackerFixture(choice=null, options={}) {
 const accept=node('button'),reject=node('button'),settings=node('button'),banner=node(),events=[],handlers={};
 banner.querySelector=s=>s.includes('accept')?accept:reject;
 const localStorage=options.localStorage||storage(choice?{'rapid-analytics-choice-v1':JSON.stringify({choice,at:Date.now()})}:{});
 const sessionStorage=options.sessionStorage||storage(),hostname=options.hostname||'www.antenasrapid.com',location={hostname,protocol:'https:',href:'https://'+hostname+'/antenas-madrid/alcala-de-henares?private=secret'};
 const document={referrer:'https://unknown.person.example/page?x=private',querySelector:s=>s.includes('canonical')?{href:'https://www.antenasrapid.com/antenas-madrid/alcala-de-henares'}:banner,querySelectorAll:()=>[settings],addEventListener:(k,h)=>handlers[k]=h};
 const cookieJar=options.cookieJar||{value:''};
 Object.defineProperty(document,'cookie',{get:()=>cookieJar.value,set:s=>{cookieJar.value=s.split(';')[0];}});
 const window={RapidJobs:{mount(){},start:async()=>{},clear(){},create(){},refresh:async()=>{}},RapidSettlements:{mount(){},start(){},clear(){},load:async()=>{}},RAPID_CENTRAL_CONFIG:{url:'https://test.invalid',apikey:'test'},addEventListener:(k,h)=>handlers[k]=h};const fetch=(url,opts)=>{events.push({url,opts,p:JSON.parse(opts.body).p});return Promise.resolve({ok:true,json:()=>Promise.resolve(true)});};
 vm.runInNewContext(tracker,{window,location,document,localStorage,sessionStorage,crypto:{randomUUID},fetch,URL});
 return {window,accept,reject,settings,banner,events,handlers,sessionStorage,localStorage,cookieJar};
}
test('no almacena sesión ni envía eventos sin aceptación; rechazo mantiene funcionamiento',()=>{
 const f=trackerFixture();assert.equal(f.events.length,0);assert.equal(f.sessionStorage.has('rapid-analytics-visit-v1'),false);
 f.reject.click();assert.equal(f.events.length,0);f.handlers.click({isTrusted:true,target:{closest:()=>({getAttribute:()=> 'tel:000000000'})}});assert.equal(f.events.length,0);
});
test('consentimiento registra solo categorías, rutas canónicas y tipos permitidos; revocación detiene medición',()=>{
 const f=trackerFixture();f.accept.click();assert.equal(f.events.length,1);const p=f.events[0].p;
 assert.equal(p.path,'/antenas-madrid/alcala-de-henares');assert.equal(p.source,'otros');assert.equal(p.kind,'page_view');
 assert.equal(Object.keys(p).sort().join(','),'event_id,kind,path,source,visit_id');assert.ok(!JSON.stringify(p).includes('private'));
 f.handlers.click({isTrusted:true,target:{closest:()=>({getAttribute:()=> 'tel:000000000'})}});assert.equal(f.events.at(-1).p.kind,'phone');
 f.handlers.click({isTrusted:true,target:{closest:()=>({getAttribute:()=> '#contacto',href:'https://www.antenasrapid.com/antenas-madrid/alcala-de-henares#contacto'})}});assert.equal(f.events.at(-1).p.kind,'form_open');
 f.handlers.click({isTrusted:true,target:{closest:()=>({getAttribute:()=> 'https://wa.me/34614789945',href:'https://wa.me/34614789945'})}});assert.equal(f.events.at(-1).p.kind,'whatsapp');
 f.settings.click();f.reject.click();assert.equal(f.sessionStorage.has('rapid-analytics-visit-v1'),false);
 const count=f.events.length;f.handlers.click({isTrusted:true,target:{closest:()=>({getAttribute:()=> 'tel:000000000'})}});assert.equal(f.events.length,count);
});
test('el aviso se guarda solo al enviar el formulario, separado de estadísticas incluso si se rechazan',async()=>{
 const f=trackerFixture('deny');assert.equal(f.events.length,0);
 await f.window.RapidCentral.submitLead({province:'madrid',locality:'Prueba ficticia',phone:'000000000',service:'tdt',details:'texto ficticio',unexpected:'no'});
 assert.equal(f.events.length,1);assert.ok(f.events[0].url.endsWith('rapid_record_lead'));
 const p=f.events[0].p;assert.equal(p.phone,'000000000');assert.equal(p.details,'texto ficticio');assert.ok(!('visit_id'in p));assert.ok(!('unexpected'in p));
 const accepted=trackerFixture('allow');await accepted.window.RapidCentral.submitLead({phone:'000000000',service:'tdt'});
 assert.equal(accepted.events.length,3);assert.equal(accepted.events[1].p.kind,'form_submit');assert.ok(!('phone' in accepted.events[1].p));
});
async function panelFixture(empty=false,customRows=null,biometric=null){
 const ids=new Map(),handlers={};const get=id=>{if(!ids.has(id))ids.set(id,node(id));return ids.get(id)};
 get('period').value='7';get('login-form').querySelector=()=>node('button');
 const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const today=['year','month','day'].map(t=>date.find(x=>x.type===t).value).join('-');
 let downloads=0;const generated=[];const window={RapidJobs:{mount(){},start:async()=>{},clear(){},create(){},refresh:async()=>{}},RapidSettlements:{mount(){},start(){},clear(){},load:async()=>{}},RAPID_CENTRAL_CONFIG:{url:'https://test.invalid',apikey:'test'},confirm:()=>true,RapidPDF:{buildClient:d=>{generated.push({kind:'client',d});return new Uint8Array([1]);},buildInternal:d=>{generated.push({kind:'internal',d});return new Uint8Array([2]);}}};
 if(biometric){window.location={origin:"https://www.antenasrapid.com"};window.PublicKeyCredential=function(){};window.supabase={createClient:(url,key,opts)=>{biometric.options=opts;return {auth:biometric.auth};}};}
 const sessionStorage=storage();const requests=[];
 const document={getElementById:get,createElement:node,createElementNS:(_,tag)=>node(tag),body:node('body'),addEventListener:(n,h)=>handlers[n]=h};
 const dateRow=customRows??(empty?[]:[{date:today,visits:7,pages:12,phone:2,whatsapp:3,form_open:1,form_submit:1,leads:1}]);
 const summary=empty?{}:{visits:7,pages:12,phone:2,whatsapp:3,form_open:1,form_submit:1,leads:1};
 const data={current:summary,previous:{visits:2},days:dateRow,pages:empty?[]:[{path:'/antenas-madrid/alcala-de-henares',n:10}],entries:[],sources:empty?[]:[{source:'google',n:7}],localities:empty?[]:[{locality:'Coslada',province:'madrid',pages:5,phone:0,whatsapp:1,form_submit:2},{locality:'Alcalá',province:'madrid',pages:9,phone:1,whatsapp:0,form_submit:0}],capture:{stats_enabled:false,leads_enabled:false}};
 const leads=empty?[]:[{received_at:new Date().toISOString(),phone:'000000000',lead_id:'private-id',locality:'Cliente ficticio',province:'madrid',details:'secreto de prueba',service:'tdt'}];
 const fetch=async (url,opts)=>{requests.push({url,p:JSON.parse(opts.body||'{}')});if(biometric?.denyDashboard&&url.endsWith('rapid_dashboard'))return {ok:false,status:403};return {ok:true,json:async()=>url.includes('/auth/v1/token')?{access_token:'synthetic',expires_in:3600}:url.endsWith('rapid_dashboard')?data:url.endsWith('rapid_jobs_api')?{role:biometric?.tech?'technician':'admin'}:leads};};
 vm.runInNewContext(panel,{window,document,sessionStorage,fetch,Intl,Date,Blob,URL:{createObjectURL:()=>{downloads++;return 'blob:test';},revokeObjectURL(){}},setTimeout:()=>{},navigator:{clipboard:{writeText:async()=>{}}}});
 get('email').value='synthetic@example.invalid';get('password').value='synthetic';if(!biometric?.skipPassword)await get('login-form').handlers.submit({preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));
 const flatten=n=>[n.textContent,...n.children.flatMap(c=>[flatten(c)])].join(' ');
 return {get,flatten,downloads:()=>downloads,generated,requests,sessionStorage};
}
test('informe agregado usa intervalo y totales, nunca el teléfono, texto ni identificador de avisos',async()=>{
 const f=await panelFixture();assert.ok(f.flatten(f.get('leads')).includes('000000000'));
 f.get('report-button').click();const report=f.flatten(f.get('report-content'));
 assert.ok(report.includes('Informe de avisos y estadísticas'));assert.ok(report.includes('Google'));assert.ok(report.includes('Visitas con permiso'));
 for(const s of ['000000000','private-id','secreto de prueba','Cliente ficticio'])assert.ok(!report.includes(s),s);
 f.get('print-report').click();assert.equal(f.downloads(),1);assert.equal(f.generated[0].kind,'client');assert.ok(!JSON.stringify(f.generated[0]).includes('000000000'));assert.equal(f.generated[0].d.comparisonAvailable,false);
});
test('exportación privada pide datos del formulario por fecha y los mantiene fuera del informe de clientes',async()=>{const f=await panelFixture();f.get('tab-leads').click();assert.equal(f.get('leads-view').hidden,false);assert.equal(f.get('stats-view').hidden,true);f.get('export-leads').click();await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));assert.equal(f.downloads(),1);assert.equal(f.generated[0].kind,'internal');assert.equal(f.generated[0].d.rows[0].phone,'000000000');assert.equal(f.generated[0].d.rows[0].details,'secreto de prueba');assert.ok(f.get('export-status').textContent.includes('1 avisos incluidos'));});
test('el informe vacío mantiene estructura y advierte que no hay datos',async()=>{
 const f=await panelFixture(true);f.get('report-button').click();assert.ok(f.flatten(f.get('report-content')).includes('Sin datos durante el periodo'));assert.ok(!f.get('report-preview').hidden);
});

test('el periodo personalizado pide el intervalo seleccionado, sin persistir credenciales',async()=>{
 const f=await panelFixture();assert.equal(f.sessionStorage.has('rapid-central-session-v1'),false);
 const end=f.get('end-date').value,start=f.get('start-date').value;
 f.get('period').value='custom';f.get('period').handlers.change();
 await new Promise(resolve=>setImmediate(resolve));
 const request=f.requests.filter(x=>x.url.endsWith('rapid_dashboard')).at(-1);
 assert.equal(request.p.p_start,start);assert.equal(request.p.p_end,end);
});

test('vaciar el campo de fecha no lanza excepción ni envía consulta',async()=>{
 const f=await panelFixture();const count=f.requests.length;f.get('end-date').value='';f.get('end-date').handlers.change();
 await new Promise(resolve=>setImmediate(resolve));assert.equal(f.requests.length,count);assert.ok(f.get('load-status').textContent.includes('intervalo válido'));
});

test('aceptar y rechazar se recuerdan al recargar y navegar sin nuevos avisos',()=>{
 for(const choice of ['allow','deny']){
  const first=trackerFixture();assert.equal(first.banner.hidden,false);(choice==='allow'?first.accept:first.reject).click();assert.equal(first.banner.hidden,true);
  const existing={localStorage:first.localStorage,cookieJar:first.cookieJar,sessionStorage:first.sessionStorage};
  for(const hostname of ['www.antenasrapid.com','antenasrapid.com','www.antenasrapid.com']){
   const fresh=trackerFixture(null,{...existing,hostname});assert.equal(fresh.banner.hidden,true);assert.equal(fresh.events.length,choice==='allow'?1:0);
  }
 }
});
test('la cookie técnica conserva ambas elecciones incluso si localStorage está bloqueado',()=>{
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')},removeItem(){throw Error('blocked')}};
 for(const choice of ['allow','deny']){
  const first=trackerFixture(null,{localStorage:blocked});(choice==='allow'?first.accept:first.reject).click();
  assert.match(first.cookieJar.value,/^rapid_privacy_choice_v1=/);
  const parsed=JSON.parse(decodeURIComponent(first.cookieJar.value.split('=')[1]));
  assert.deepEqual(Object.keys(parsed).sort(),['at','choice']);assert.equal(parsed.choice,choice);
  const fresh=trackerFixture(null,{localStorage:blocked,cookieJar:first.cookieJar,hostname:'antenasrapid.com'});
  assert.equal(fresh.banner.hidden,true);assert.equal(fresh.events.length,choice==='allow'?1:0);
 }
});
test('la antigua elección informativa no activa medición; vencimiento devuelve una única elección',()=>{
 const old=storage({'antenasrapid-cookie-info-v1':'hidden','rapid-analytics-choice-v1':JSON.stringify({choice:'allow',at:Date.now()-181*86400000})});
 const f=trackerFixture(null,{localStorage:old});assert.equal(f.banner.hidden,false);assert.equal(f.events.length,0);
});
test('revocar en otra pestaña interrumpe medición sin pedir consentimiento otra vez',()=>{
 const first=trackerFixture('allow'), second=trackerFixture(null,{localStorage:first.localStorage,cookieJar:first.cookieJar});
 second.reject.click();first.handlers.storage({key:'rapid-analytics-choice-v1'});
 const count=first.events.length;first.handlers.click({isTrusted:true,target:{closest:()=>({getAttribute:()=> 'tel:000000000'})}});
 assert.equal(first.events.length,count);assert.equal(first.banner.hidden,true);assert.equal(first.sessionStorage.has('rapid-analytics-visit-v1'),false);
});

test('gráfica de evolución muestra valores reales y detalle de fecha accesible',async()=>{
 const f=await panelFixture();const chart=f.get('trend').children[0].children[0];
 assert.equal(chart.tag,'svg');const day=chart.children.find(x=>x.tag==='g');assert.ok(day);assert.equal(day.children.filter(x=>x.tag==='rect').length,3);
 day.handlers.click();assert.match(f.flatten(f.get('trend')),/7 visitas con permiso · 12 páginas vistas/);assert.match(f.flatten(f.get('trend')),/Hoy, en curso/);
 assert.match(f.flatten(f.get('trend')),/Ver cifras por día/);
});
test('sin días medidos no se dibujan ceros ficticios',async()=>{
 const f=await panelFixture(true);assert.match(f.flatten(f.get('trend')),/Todavía no hay días medidos/);
 assert.equal(f.get('trend').children.some(x=>x.tag==='svg'),false);
});

test('la gráfica ordena días, conserva ceros registrados y distingue inicio parcial',async()=>{
 const f=await panelFixture(false,[{date:'2026-12-10',visits:0,pages:0},{date:'2026-12-09',visits:8,pages:16},{date:'2026-12-08',visits:0,pages:0}]);
 const chart=f.get('trend').children[0].children[0],days=chart.children.filter(x=>x.tag==='g');
 assert.equal(days.length,2);assert.match(days[0].attributes['aria-label'],/8 visitas con permiso y 16 páginas vistas/);
 assert.match(days[1].attributes['aria-label'],/0 visitas con permiso y 0 páginas vistas/);
 days[0].handlers.pointerenter();assert.match(f.flatten(f.get('trend')),/8 visitas con permiso · 16 páginas vistas/);
 days[1].handlers.keydown({key:'Enter',preventDefault(){}});assert.match(f.flatten(f.get('trend')),/0 visitas con permiso · 0 páginas vistas/);
 assert.equal(days[0].attributes['aria-pressed'],'false');assert.equal(days[1].attributes['aria-pressed'],'true');
});

test('contacto y ranking distinguen acciones de avisos reales y ordenan interés, no vistas',async()=>{
 const f=await panelFixture();let flow=f.flatten(f.get('contact-flow'));
 assert.match(flow,/Acciones de contacto 6/);assert.match(flow,/Avisos guardados \(medición independiente\) 1/);assert.doesNotMatch(flow,/no un embudo de personas únicas/);assert.match(fs.readFileSync('src/rapid-central/index.html','utf8'),/<details id="stats-notes-measure"[\s\S]*?no un embudo de personas únicas[\s\S]*?<\/details>/);
 const ranking=f.flatten(f.get('contact-localities'));assert.ok(ranking.indexOf('Coslada')<ranking.indexOf('Alcalá'));
 assert.match(ranking,/Coslada, madrid 5 vistas · 0 tel. · 1 WA · 2 consultas 3/);
});

test('el acceso biométrico utiliza la sesión validada por Supabase y no persiste credenciales',async()=>{
 const session={access_token:'synthetic',expires_in:3600};let enrolled=0;
 const biometric={auth:{signInWithPassword:async()=>({data:{session}}),registerPasskey:async()=>{enrolled++;return {data:{id:'synthetic-key'}};},signInWithPasskey:async()=>({data:{session}})}};
 const f=await panelFixture(false,null,biometric);assert.equal(f.get('passkey-register').hidden,false);
 assert.equal(biometric.options.auth.persistSession,false);assert.equal(biometric.options.auth.autoRefreshToken,false);
 await f.get('passkey-register').handlers.click();assert.equal(enrolled,1);
 f.get('logout').click();assert.equal(f.get('passkey-register').hidden,true);
 await f.get('passkey-login').handlers.click();assert.equal(f.get('panel').hidden,false);
});
test('una clave rechazada no abre el panel ni consulta datos privados',async()=>{
 const f=await panelFixture(false,null,{skipPassword:true,auth:{signInWithPasskey:async()=>({error:new Error('denied')})}});
 f.get('panel').hidden=true;await f.get('passkey-login').handlers.click();
 assert.equal(f.get('panel').hidden,true);assert.equal(f.requests.length,0);assert.match(f.get('login-status').textContent,/contraseña/);
});

test('una sesión válida sin autorización específica de Rapid no muestra el panel ni permite registrar desde él',async()=>{
 const f=await panelFixture(false,null,{skipPassword:true,denyDashboard:true,auth:{signInWithPasskey:async()=>({data:{session:{access_token:'synthetic',expires_in:3600}}})}});
 f.get('panel').hidden=true;
 await f.get('passkey-login').handlers.click();
 assert.equal(f.get('panel').hidden,true);assert.equal(f.get('passkey-register').hidden,true);
 assert.equal(f.requests.filter(x=>x.url.endsWith('rapid_dashboard')).length,1);assert.equal(f.requests.filter(x=>x.url.endsWith('rapid_get_leads')).length,0);
});

test('Face ID tiene el foco visual y el acceso por contraseña sigue accesible',async()=>{
 const session={access_token:'synthetic',expires_in:3600};
 const f=await panelFixture(false,null,{skipPassword:true,auth:{signInWithPasskey:async()=>({error:new Error('cancelled')})}});
 assert.equal(f.get('passkey-login').hidden,false);assert.equal(f.get('password-access').open,false);
 await f.get('passkey-login').handlers.click();assert.equal(f.get('password-access').open,true);
 const fallback=await panelFixture();assert.equal(fallback.get('passkey-login').hidden,true);assert.equal(fallback.get('password-access').open,true);
});

test('los filtros se agrupan por etiqueta y las acciones de seguridad quedan aparte',()=>{
 const html=fs.readFileSync('src/rapid-central/index.html','utf8');
 for(const id of ['end-date','period','start-date','refresh','report-button','passkey-register','passkey-status','load-status'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
 assert.match(html,/<div class="filter-field"><label for="end-date">Hasta<\/label><input id="end-date"/);
 assert.match(html,/<div class="filter-field"><label for="period">Periodo<\/label><select id="period"/);
 assert.match(html,/<div id="period-actions" class="heading-actions">[\s\S]*?id="refresh"[\s\S]*?id="report-button"[\s\S]*?<\/div>/);
 assert.match(html,/<details class="account-security">[\s\S]*?id="passkey-register"[\s\S]*?id="passkey-status"[\s\S]*?<\/details>/);
});

test('el antenista entra únicamente en sus avisos, sin consultas de estadísticas o formularios',async()=>{
 const f=await panelFixture(false,null,{tech:true,auth:{signInWithPassword:async()=>({data:{session:{access_token:'synthetic',expires_in:3600}}})}});
 assert.equal(f.get('panel').hidden,false);assert.equal(f.get('jobs-view').hidden,false);
 for(const id of ['stats-view','leads-view','stats-filter','tab-stats','tab-leads','tab-techs'])assert.equal(f.get(id).hidden,true,id);
 assert.equal(f.requests.filter(x=>x.url.endsWith('rapid_dashboard')||x.url.endsWith('rapid_get_leads')).length,0);
});

test('marca lleva al listado interno sin solicitar nueva sesión ni recargar',async()=>{
 const f=await panelFixture();f.get('tab-techs').click();assert.equal(f.get('panel-title').textContent,'Antenistas');let prevented=false;const requests=f.requests.length;f.get('panel-home').handlers.click({preventDefault(){prevented=true;}});
 assert.equal(prevented,true);assert.equal(f.get('jobs-view').hidden,false);assert.equal(f.get('techs-view').hidden,true);assert.equal(f.get('panel-title').textContent,'Central de avisos');assert.equal(f.requests.length,requests);
 assert.match(fs.readFileSync('src/rapid-central/index.html','utf8'),/id="panel-home" href="\/central-avisos\/" /);
});
test('consultas web separa el PDF privado del informe estadístico y muestra campos estructurados',async()=>{
 const f=await panelFixture();const before=f.requests.filter(x=>x.url.endsWith('rapid_dashboard')).length;f.get('tab-leads').click();assert.equal(f.get('report-button').hidden,true);assert.equal(f.get('refresh').hidden,true);assert.equal(f.get('period-actions').hidden,true);assert.equal(f.requests.filter(x=>x.url.endsWith('rapid_dashboard')).length,before+1);assert.equal(f.get('leads-view').hidden,false);assert.match(f.flatten(f.get('leads')),/Teléfono de contacto.*000000000/);
 f.get('tab-stats').click();assert.equal(f.get('report-button').hidden,false);assert.equal(f.get('refresh').hidden,false);assert.equal(f.get('period-actions').hidden,false);assert.equal(f.get('stats-view').hidden,false);
});
test('la gráfica de más de diez días conserva etiquetas numéricas para las dos series',async()=>{
 const days=Array.from({length:12},(_,i)=>({date:'2026-12-'+String(9+i).padStart(2,'0'),visits:i+1,pages:(i+1)*2}));const f=await panelFixture(false,days);
 const chart=f.get('trend').children[0].children[0],groups=chart.children.filter(x=>x.tag==='g');
 assert.equal(groups.length,12);for(const g of groups)assert.equal(g.children.filter(x=>x.tag==='text'&&String(x.attributes.class).includes('chart-value')).length,2);
});

test('el colaborador puede consultar sus liquidaciones sin entrar en estadísticas o gestión',async()=>{const f=await panelFixture(false,null,{tech:true,auth:{signInWithPassword:async()=>({data:{session:{access_token:'synthetic',expires_in:3600}}})}});assert.equal(f.get('tab-settlements').hidden,false);f.get('tab-settlements').click();assert.equal(f.get('settlements-view').hidden,false);assert.equal(f.get('job-views').hidden,true);assert.equal(f.get('panel-title').textContent,'Mis liquidaciones');for(const tab of ['stats','leads','techs'])assert.equal(f.get('tab-'+tab).hidden,true);});

test('las notas de medición, conservación y ayuda están al final, plegadas y según la sección',async()=>{
 const html=fs.readFileSync('src/rapid-central/index.html','utf8');
 const index=html.indexOf('id="panel-help"');assert.ok(index>html.indexOf('id="settlements-view"'));assert.ok(index>html.indexOf('id="stats-view"'));
 for(const id of ['stats-coverage','stats-notes-measure','stats-notes-leads','stats-retention','settlement-help']){const tag=html.match(new RegExp('<details id="'+id+'"[^>]*>'))[0];assert.doesNotMatch(tag,/\bopen\b/);assert.ok(html.indexOf(tag)>index);}
 const f=await panelFixture();f.get('tab-stats').click();assert.equal(f.get('panel-help').hidden,false);assert.equal(f.get('stats-coverage').hidden,false);assert.equal(f.get('stats-notes-measure').hidden,false);assert.equal(f.get('stats-notes-leads').hidden,true);assert.match(f.get('coverage-note').textContent,/Medición iniciada el 9 de diciembre/);assert.doesNotMatch(f.flatten(f.get('metrics')),/Sin comparación disponible/);assert.match(f.flatten(f.get('metrics')),/Visitas con permiso 7/);
 f.get('tab-leads').click();assert.equal(f.get('stats-notes-measure').hidden,true);assert.equal(f.get('stats-notes-leads').hidden,false);
 f.get('tab-settlements').click();assert.equal(f.get('settlement-help').hidden,false);assert.equal(f.get('stats-coverage').hidden,true);
 f.get('tab-jobs').click();assert.equal(f.get('panel-help').hidden,true);
});
