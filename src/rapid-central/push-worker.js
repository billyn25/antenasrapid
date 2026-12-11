// No fetch handler or caches: this worker never stores credentials or private data.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
 let number='';try{const data=event.data?.json();if(/^R-\d{5,15}$/.test(data?.number||''))number=data.number;}catch{}
 event.waitUntil(self.registration.showNotification('Antenas Rapid',{
  body:number?'Nuevo aviso '+number+'. Abre la central para consultarlo.':'Tienes un nuevo aviso. Abre la central para consultarlo.',
  icon:'/central-avisos/icon-192.png',tag:number||'rapid-aviso',data:{url:'/central-avisos/'}
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const url=new URL('/central-avisos/',self.location.origin).href;
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const selected=windows.find(w=>w.url.startsWith(url));
  if(selected){await selected.focus();return;}
  await self.clients.openWindow(url);
 })());
});
