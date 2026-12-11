(() => {
 'use strict';
 const $=id=>document.getElementById(id), origin='https://www.antenasrapid.com';
 let generation=0,api=null,reg=null,key=null,sub=null,busy=false;
 const active=()=>!!api;
 const notice=(s,error=false)=>{const n=$('push-status');n.textContent=s;n.classList.toggle('error',error);};
 const button=$('push-toggle');
 const standalone=()=>window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true;
 const ios=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const supported=()=>location.origin===origin&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
 function clear(){generation++;api=null;reg=null;key=null;sub=null;busy=false;$('push-settings').hidden=true;button.hidden=true;button.disabled=true;notice('');}
 function draw(on){button.hidden=false;button.disabled=busy;button.textContent=on?'Desactivar avisos en este dispositivo':'Activar avisos en este dispositivo';button.dataset.active=String(on);notice(on?'Notificaciones activas, incluso con el panel cerrado.':'Recibe una notificación cuando te asignen un aviso.');}
 async function start(role,call,edge){
  clear();if(role!=='technician')return;api=call;const current=generation;$('push-settings').hidden=false;
  if(location.origin!==origin){notice('Abre la central desde www.antenasrapid.com para activar los avisos.');return;}
  if(ios()&&!standalone()){notice('En iPhone: Safari → Compartir → Añadir a pantalla de inicio. Abre después el icono Rapid Avisos y activa las notificaciones.');return;}
  if(!supported()){notice('Este navegador no permite notificaciones. Seguirás recibiendo el correo.');return;}
  if(Notification.permission==='denied'){notice('Has bloqueado las notificaciones. Puedes permitirlas en los ajustes del navegador.');return;}
  notice('Comprobando notificaciones…');
  try{
   await navigator.serviceWorker.register('/central-avisos/push-worker.js',{scope:'/central-avisos/'});
   const service=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Tiempo de espera')),10000))]);
   const existing=await service.pushManager.getSubscription();
   const response=await edge('key');
   if(current!==generation)return;
   const decoded=atob(response.publicKey.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-response.publicKey.length%4)%4));
   reg=service;key=Uint8Array.from(decoded,c=>c.charCodeAt(0));sub=existing;
   const state=existing?await call('status',{endpoint:existing.endpoint}):{active:false};
   if(current!==generation)return;draw(state.active);
  }catch{if(current===generation)notice('No se pudieron preparar las notificaciones. El correo seguirá funcionando.',true);}
 }
 button.addEventListener('click',async()=>{
  if(!active()||busy||!reg||!key)return;const current=generation,call=api,oldSub=sub,service=reg;busy=true;button.disabled=true;
  try{
   if(button.dataset.active==='true'&&oldSub){
    await oldSub.unsubscribe();await call('remove',{endpoint:oldSub.endpoint});if(current!==generation)return;sub=null;busy=false;draw(false);notice('Notificaciones desactivadas en este dispositivo.');return;
   }
   // No network wait before invoking subscribe; Safari requires a direct gesture.
   const next=oldSub||await service.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
   if(current!==generation){if(!oldSub)await next.unsubscribe();return;}
   try{
    const json=next.toJSON();await call('register',{endpoint:json.endpoint,p256dh:json.keys?.p256dh,auth:json.keys?.auth});
   }catch(e){if(!oldSub)await next.unsubscribe();throw e;}
   if(current!==generation){await next.unsubscribe();return;}
   sub=next;busy=false;draw(true);
  }catch{if(current===generation){notice(Notification.permission==='denied'?'Notificaciones bloqueadas. Puedes permitirlas en Ajustes.':'No se han podido cambiar las notificaciones. El correo sigue disponible.',true);}}
  finally{if(current===generation){busy=false;button.disabled=false;}}
 });
 window.RapidPush={start,clear};
})();
