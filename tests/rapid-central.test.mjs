import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

const tracker=fs.readFileSync('src/rapid-central/tracker.js','utf8');
const panel=fs.readFileSync('src/rapid-central/panel.js','utf8');
function storage(initial={}){const m=new Map(Object.entries(initial));return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),has:k=>m.has(k)};}
function node(tag='div'){return {tag,hidden:false,disabled:false,textContent:'',value:'',dataset:{},children:[],handlers:{},classList:{toggle(){}},append(...xs){this.children.push(...xs)},replaceChildren(){this.children=[];this.textContent=''},addEventListener(k,h){this.handlers[k]=h},setAttribute(){},querySelectorAll(){return this.children.filter(x=>x.tag==='button')},focus(){},click(){this.handlers.click?.({preventDefault(){}})}};}
function trackerFixture(choice=null) {
 const accept=node('button'),reject=node('button'),settings=node('button'),banner=node(),events=[],handlers={};
 banner.querySelector=s=>s.includes('accept')?accept:reject;
 const localStorage=storage(choice?{'rapid-analytics-choice-v1':JSON.stringify({choice,at:Date.now()})}:{});
 const sessionStorage=storage(),location={hostname:'www.antenasrapid.com',protocol:'https:',href:'https://www.antenasrapid.com/antenas-madrid/alcala-de-henares?private=secret'};
 const document={referrer:'https://unknown.person.example/page?x=private',querySelector:s=>s.includes('canonical')?{href:'https://www.antenasrapid.com/antenas-madrid/alcala-de-henares'}:banner,querySelectorAll:()=>[settings],addEventListener:(k,h)=>handlers[k]=h};
 const window={RAPID_CENTRAL_CONFIG:{url:'https://test.invalid',apikey:'test'}};const fetch=(url,opts)=>{events.push({url,opts,p:JSON.parse(opts.body).p});return Promise.resolve({ok:true,json:()=>Promise.resolve(true)});};
 vm.runInNewContext(tracker,{window,location,document,localStorage,sessionStorage,crypto:{randomUUID},fetch,URL});
 return {window,accept,reject,settings,banner,events,handlers,sessionStorage};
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
async function panelFixture(empty=false){
 const ids=new Map(),handlers={};const get=id=>{if(!ids.has(id))ids.set(id,node(id));return ids.get(id)};
 get('period').value='7';get('login-form').querySelector=()=>node('button');
 const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const today=['year','month','day'].map(t=>date.find(x=>x.type===t).value).join('-');
 let printed=0;const window={RAPID_CENTRAL_CONFIG:{url:'https://test.invalid',apikey:'test'},print:()=>printed++};
 const sessionStorage=storage();const requests=[];
 const document={getElementById:get,createElement:node,addEventListener:(n,h)=>handlers[n]=h};
 const dateRow=empty?[]:[{date:today,visits:7,pages:12,phone:2,whatsapp:3,form_open:1,form_submit:1,leads:1}];
 const summary=empty?{}:{visits:7,pages:12,phone:2,whatsapp:3,form_open:1,form_submit:1,leads:1};
 const data={current:summary,previous:{visits:2},days:dateRow,pages:empty?[]:[{path:'/antenas-madrid/alcala-de-henares',n:10}],entries:[],sources:empty?[]:[{source:'google',n:7}],localities:[],capture:{stats_enabled:false,leads_enabled:false}};
 const leads=empty?[]:[{received_at:new Date().toISOString(),phone:'000000000',lead_id:'private-id',locality:'Cliente ficticio',province:'madrid',details:'secreto de prueba',service:'tdt'}];
 const fetch=async (url,opts)=>{requests.push({url,p:JSON.parse(opts.body||'{}')});return {ok:true,json:async()=>url.includes('/auth/v1/token')?{access_token:'synthetic',expires_in:3600}:url.endsWith('rapid_dashboard')?data:leads};};
 vm.runInNewContext(panel,{window,document,sessionStorage,fetch,Intl,Date,navigator:{clipboard:{writeText:async()=>{}}}});
 get('email').value='synthetic@example.invalid';get('password').value='synthetic';await get('login-form').handlers.submit({preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));
 const flatten=n=>[n.textContent,...n.children.flatMap(c=>[flatten(c)])].join(' ');
 return {get,flatten,printed:()=>printed,requests,sessionStorage};
}
test('informe agregado usa intervalo y totales, nunca el teléfono, texto ni identificador de avisos',async()=>{
 const f=await panelFixture();assert.ok(f.flatten(f.get('leads')).includes('000000000'));
 f.get('report-button').click();const report=f.flatten(f.get('report-content'));
 assert.ok(report.includes('Informe de avisos y estadísticas'));assert.ok(report.includes('Google'));assert.ok(report.includes('Visitas con permiso'));
 for(const s of ['000000000','private-id','secreto de prueba','Cliente ficticio'])assert.ok(!report.includes(s),s);
 f.get('print-report').click();assert.equal(f.printed(),1);
});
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
