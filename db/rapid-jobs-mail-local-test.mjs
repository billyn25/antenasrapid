import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const ts=(await import(process.env.RAPID_TYPESCRIPT_MODULE||'typescript')).default;
const src=fs.readFileSync('supabase/functions/rapid-jobs-mail/index.ts','utf8').replace(/import \{ createClient \} from [^;]+;/,'');
const compiled=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None},reportDiagnostics:true});
assert.equal(compiled.diagnostics?.length||0,0);
let handler,role='tech',calls=[],sent=[],claim=null,invite=null,providerOk=true;
const profile='10000000-0000-4000-8000-000000000001';
const env={SUPABASE_URL:'https://example.invalid',SUPABASE_ANON_KEY:'anon-local',SUPABASE_SERVICE_ROLE_KEY:'service-local',RAPID_RESEND_API_KEY:'resend-local'};
const mockUser={rpc:async()=>({data:{role},error:null})};
const mockSvc={rpc:async(_,args)=>{calls.push(args);switch(args.p_action){case 'claim':{const n=claim;claim=null;return {data:n}}case 'invite_lookup':return{data:invite};default:return{data:{ok:true}}}},auth:{admin:{generateLink:async()=>({data:{user:{id:profile},properties:{hashed_token:'test-token-only-local-abcdefghijklmn'}}})}}};
vm.runInNewContext(compiled.outputText,{Deno:{env:{get:k=>env[k]},serve:h=>handler=h},createClient:(u,k)=>k==='anon-local'?mockUser:mockSvc,Response,Request,AbortSignal,crypto,TextEncoder,Uint8Array,Array,Date,JSON,encodeURIComponent,fetch:async(url,o)=>{sent.push({url,body:JSON.parse(o.body),idem:o.headers['Idempotency-Key']});return new Response('{}',{status:providerOk?200:400})}});
for(const origin of ['https://www.antenasrapid.com','https://antenasrapid.com','https://antenasrapid.netlify.app']){
 const preflight=await handler(new Request('https://example.invalid',{method:'OPTIONS',headers:{origin,'Access-Control-Request-Method':'POST'}}));
 assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),origin);
}
const denied=await handler(new Request('https://example.invalid',{method:'OPTIONS',headers:{origin:'https://example.invalid'}}));
assert.equal(denied.status,403);assert.equal(denied.headers.get('Access-Control-Allow-Origin'),null);
const req=(action,other={})=>new Request('https://example.invalid',{method:'POST',headers:{origin:'https://www.antenasrapid.com',authorization:'Bearer test'},body:JSON.stringify({action,...other})});
assert.equal((await handler(req('dispatch'))).status,403);assert.equal(sent.length,0);assert.equal(calls.length,0);
role='admin';claim={id:profile,lease_token:'test-lease',email:'test@example.invalid',number:7,summary:{locality:'Zalla',service:'Antena TDT',priority:'urgente',appointment:'2026-12-11T13:00:00Z'}};
assert.equal((await handler(req('dispatch'))).status,200);assert.equal(sent.length,1);assert.match(sent[0].body.from,/antenista@antenasrapid.com/);assert.match(sent[0].body.text,/R-00007/);assert.match(sent[0].body.text,/Municipio: Zalla/);assert.match(sent[0].body.text,/Servicio: Antena TDT/);assert.match(sent[0].body.text,/Prioridad: Urgente/);assert.match(sent[0].body.text,/14:00/);assert.doesNotMatch(sent[0].body.text,/test@example|cliente|teléfono/i);assert.equal(calls.find(x=>x.p_action==='result').p.sent,true);
claim={id:profile,lease_token:'test-lease',email:'test@example.invalid',number:7};providerOk=false;await handler(req('dispatch'));assert.equal(sent.at(-1).body.text,'Tienes un nuevo aviso asignado: R-00007.\n\nConsulta los detalles y actualiza el estado desde tu área privada:\nhttps://www.antenasrapid.com/central-avisos/\n\nAntenas Rapid');assert.equal(calls.filter(x=>x.p_action==='result').at(-1).p.sent,false);
providerOk=true;invite={id:profile,email:'test@example.invalid',confirmed:false,existing_user_id:null,linked_user_id:null,activation_required:false};assert.equal((await handler(req('invite',{id:profile}))).status,200);
assert.match(sent.at(-1).body.text,/#alta=test-token-only-local-abcdefghijklmn&tipo=invite/);assert.doesNotMatch(sent.at(-1).idem,/test-token/);assert.equal(calls.filter(x=>x.p_action==='bind').at(-1).p.activation_required,true);
console.log('OK correo: autorización previa, remitente fijo, cola de aviso, fallo del proveedor, invitación y clave idempotente sin token.');
