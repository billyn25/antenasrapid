// Private Web Push. No customer details or access tokens in notifications.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import webpush from 'npm:web-push@3.6.7';
const origin='https://www.antenasrapid.com';
const allowed=new Set([origin,'https://antenasrapid.com','https://antenasrapid.netlify.app']);
const endpointOk=(e:string)=>/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\/[A-Za-z0-9_./~%:+-]+$/.test(e)&&e.length<=1500;
Deno.serve(async req=>{
 const o=req.headers.get('origin')||'';
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin',...(allowed.has(o)?{'Access-Control-Allow-Origin':o,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS'}:{})};
 const out=(status:number,value:unknown)=>new Response(JSON.stringify(value),{status,headers});
 if(!allowed.has(o))return out(403,{ok:false});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return out(405,{ok:false});
 const bearer=req.headers.get('authorization');if(!bearer?.startsWith('Bearer '))return out(401,{ok:false});
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!anon||!secret)return out(503,{ok:false});
 const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
 const client=createClient(url,anon,{...opts,global:{headers:{Authorization:bearer}}});
 const svc=createClient(url,secret,opts);
 const rpc=async(action:string,p:Record<string,unknown>={})=>{const {data,error}=await svc.rpc('rapid_jobs_push_service',{p_action:action,p});if(error)throw Error('Operación no disponible');return data;};
 try{
  const {data:role,error}=await client.rpc('rapid_jobs_api',{p_action:'role',p:{}});
  if(error||!['admin','technician'].includes(role?.role)||role.activation_required)return out(403,{ok:false});
  const raw=await req.text();if(raw.length>1024)return out(400,{ok:false});const body=JSON.parse(raw);
  if(body.action==='counts'&&role.role==='admin')return out(200,{ok:true,counts:await rpc('counts')});
  if(!['key','dispatch'].includes(body.action)||body.action==='dispatch'&&role.role!=='admin'||body.action==='key'&&role.role!=='technician')return out(403,{ok:false});
  let keys=await rpc('keys');
  if(!keys&&body.action==='key')keys=await rpc('init',webpush.generateVAPIDKeys());
  if(body.action==='key')return out(200,{ok:true,publicKey:keys.publicKey});
  if(!keys)return out(200,{ok:true,sent:0,failed:0});
  let sent=0,failed=0;
  for(let i=0;i<10;i++){
   const n=await rpc('claim');if(!n)break;let result='failed';
   if(endpointOk(n.endpoint)){
    try{
     const details=webpush.generateRequestDetails({endpoint:n.endpoint,keys:{p256dh:n.p256dh,auth:n.auth}},JSON.stringify({number:'R-'+String(n.number).padStart(5,'0')}),{TTL:3600,urgency:'high',vapidDetails:{subject:'mailto:antenista@antenasrapid.com',publicKey:keys.publicKey,privateKey:keys.privateKey}});
     const h=new Headers();for(const [name,value] of Object.entries(details.headers))h.set(name,String(value));
     const delivered=await fetch(n.endpoint,{method:'POST',headers:h,body:new Uint8Array(details.body),redirect:'error',signal:AbortSignal.timeout(5000)});
     result=delivered.ok?'sent':[404,410].includes(delivered.status)?'expired':'failed';
    }catch{}
   }else result='expired';
   await rpc('result',{id:n.id,lease_token:n.lease_token,result});
   if(result==='sent')sent++;else if(result==='failed')failed++;
  }
  return out(200,{ok:true,sent,failed});
 }catch{return out(500,{ok:false});}
});
