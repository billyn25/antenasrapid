// Only the current Antenas Rapid owner may request a send/invite.
// The API key never enters the browser or any source-control file.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
const origin='https://www.antenasrapid.com';
const panel=origin+'/central-avisos/';
const from='Antenas Rapid <antenista@antenasrapid.com>';
const allowedOrigins=new Set([origin,'https://antenasrapid.com','https://antenasrapid.netlify.app']);
const baseHeaders={'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin','Cache-Control':'no-store','Content-Type':'application/json'};
const fail=(message:string)=>({ok:false,message});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const safe=(x:unknown)=>String(x??'').slice(0,50);
const oneLine=(value:unknown,max:number)=>String(value??'').replace(/[\r\n\t]+/g,' ').trim().slice(0,max);
const assignmentText=(number:string,summary:Record<string,unknown>|null)=>{
 const base='Tienes un nuevo aviso asignado: '+number+'.';
 const footer='\n\nConsulta los detalles y actualiza el estado desde tu área privada:\n'+panel+'\n\nAntenas Rapid';
 // Legacy attempted notifications retain exactly their previous body and idempotency key.
 if(!summary)return base+footer;
 const rows=['Municipio: '+(oneLine(summary.locality,120)||'Sin indicar'),'Servicio: '+(oneLine(summary.service,100)||'Sin indicar'),'Prioridad: '+(summary.priority==='urgente'?'Urgente':'Normal')];
 const appt=summary.appointment?new Date(String(summary.appointment)):null;
 if(appt&&Number.isFinite(appt.getTime()))rows.push('Cita prevista: '+new Intl.DateTimeFormat('es-ES',{dateStyle:'full',timeStyle:'short',timeZone:'Europe/Madrid'}).format(appt));
 else rows.push('Cita prevista: pendiente de concertar');
 return base+'\n\n'+rows.join('\n')+footer;
};
const tokenPattern=/^[a-zA-Z0-9_-]{20,250}$/;
const send=async(key:string,to:string,subject:string,text:string,id:string)=>{
 const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':id},body:JSON.stringify({from,to:[to],subject,text}),signal:AbortSignal.timeout(15000)});
 // Do not log provider bodies: they may contain contact data.
 return r.ok;
};
Deno.serve(async req=>{
 const requestOrigin=req.headers.get('origin')||'';
 const allowed=allowedOrigins.has(requestOrigin);
 const headers=allowed?{...baseHeaders,'Access-Control-Allow-Origin':requestOrigin}:baseHeaders;
 const out=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
 if(!allowed)return out(403,fail('Origen no autorizado. Abre la central desde www.antenasrapid.com.'));
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return out(405,fail('Método no permitido.'));
 const bearer=req.headers.get('authorization');if(!bearer?.startsWith('Bearer '))return out(401,fail('Inicia sesión.'));
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),resend=Deno.env.get('RAPID_RESEND_API_KEY');
 if(!url||!anon||!secret||!resend)return out(503,fail('El correo todavía no está configurado.'));
 const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
 const userClient=createClient(url,anon,{...opts,global:{headers:{Authorization:bearer}}});
 const {data:role,error:roleError}=await userClient.rpc('rapid_jobs_api',{p_action:'role',p:{}});
 if(roleError||role?.role!=='admin')return out(403,fail('Solo el administrador puede realizar esta operación.'));
 const svc=createClient(url,secret,opts);
 const rpc=async(action:string,p:Record<string,unknown>={})=>{
  const {data,error}=await svc.rpc('rapid_jobs_mail_service',{p_action:action,p});if(error)throw Error('Operación no disponible.');return data;
 };
 try{
  const raw=await req.text();if(raw.length>1024)return out(400,fail('Solicitud no válida.'));
  const body=JSON.parse(raw);
  if(body?.action==='dispatch'){
   let sent=0,failed=0;
   for(let i=0;i<10;i++){
    const n=await rpc('claim');if(!n)break;
    let ok=false;
    try{
     const number='R-'+safe(n.number).padStart(5,'0');
     ok=await send(resend,n.email,'Nuevo aviso '+number+' · Antenas Rapid',assignmentText(number,n.summary||null),'rapid-assignment/'+n.id);
    }catch{}
    await rpc('result',{id:n.id,lease_token:n.lease_token,sent:ok});
    if(ok)sent++;else{failed++;break;} // don't immediately consume retries
   }
   return out(200,{ok:true,sent,failed});
  }
  if(body?.action==='invite'&&uuid.test(body.id)){
   const t=await rpc('invite_lookup',{id:body.id});
   if(!t)return out(404,fail('Antenista no disponible.'));
   let subject='Acceso a la central de Antenas Rapid',message='';
   // Existing confirmed accounts may be linked, never change their password.
   if(t.existing_user_id&&t.confirmed&&!t.activation_required){
    await rpc('bind',{id:t.id,user_id:t.existing_user_id,status:'established',activation_required:false});
    return out(200,{ok:true,linked:true,message:'Cuenta existente vinculada. Puede entrar con sus credenciales.'});
   }
   if(t.invitation_status==='sent'&&t.invited_at&&Date.now()-Date.parse(t.invited_at)<60000)return out(429,fail('Espera un minuto antes de reenviar la invitación.'));
   if(t.existing_user_id&&!t.linked_user_id)return out(409,fail('Ya existe una cuenta sin confirmar. Revisa la cuenta antes de invitar.'));
   let linkType:'invite'|'magiclink'='invite';
   if(t.existing_user_id===t.linked_user_id&&t.linked_user_id)linkType='magiclink';
   const {data,error}=await svc.auth.admin.generateLink({type:linkType,email:t.email});
   if(error||!data?.user?.id||!tokenPattern.test(data.properties?.hashed_token||''))return out(400,fail('No se pudo preparar la invitación.'));
   await rpc('bind',{id:t.id,user_id:data.user.id,status:'none',activation_required:true});
   // Fragment keeps the one-time token out of HTTP requests and referrers.
   const link=panel+'#alta='+encodeURIComponent(data.properties.hashed_token)+'&tipo='+linkType;
   message='Te han dado de alta en la central privada de Antenas Rapid.\n\nPara activar tu acceso y elegir tu contraseña, abre este enlace de un solo uso:\n'+link+'\n\nSi no esperabas esta invitación, ignora este mensaje.';
   let ok=false;
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data.properties.hashed_token));
   const idem=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
   try{ok=await send(resend,t.email,subject,message,'rapid-invite/'+t.id+'/'+idem);}catch{}
   await rpc('invite_result',{id:t.id,status:ok?'sent':'failed'});
   return out(ok?200:502,ok?{ok:true,message:'Invitación enviada.'}:fail('No se pudo enviar la invitación. Puedes reintentarlo.'));
  }
  return out(400,fail('Operación no válida.'));
 }catch{return out(500,fail('No se pudo completar la operación.'));}
});
