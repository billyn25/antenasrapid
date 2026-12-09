(() => {
  'use strict';
  const config = window.RAPID_CENTRAL_CONFIG;
  const allowedHosts = new Set(['www.antenasrapid.com','antenasrapid.com']);
  if (!config || !allowedHosts.has(location.hostname) || location.protocol !== 'https:') return;
  const prefKey='rapid-analytics-choice-v1', visitKey='rapid-analytics-visit-v1';
  const banner=document.querySelector('[data-rapid-consent]');
  let preference=null, pageRecorded=false, memoryVisit=null;
  const readPreference=()=>{try{const p=JSON.parse(localStorage.getItem(prefKey));return p && (p.choice==='allow'||p.choice==='deny') && Date.now()-p.at<180*86400000 ? p.choice:null;}catch{return null;}};
  preference=readPreference();
  const canonicalPath=()=>{
    try{ const u=new URL(document.querySelector('link[rel="canonical"]').href);return allowedHosts.has(u.hostname) ? u.pathname:null; }catch{return null;}
  };
  const source=()=>{
    if(!document.referrer)return 'directo';
    try{
      const host=new URL(document.referrer).hostname.toLowerCase();
      if(allowedHosts.has(host))return 'interno';
      if(/(^|\.)google\.[a-z.]{2,12}$/.test(host))return 'google';
      for(const [re,name] of [[/(^|\.)bing\.com$/,'bing'],[/(^|\.)duckduckgo\.com$/,'duckduckgo'],[/(^|\.)yahoo\.com$/,'yahoo'],[/(^|\.)facebook\.com$|(^|\.)fb\.com$/,'facebook'],[/(^|\.)instagram\.com$/,'instagram'],[/(^|\.)whatsapp\.com$|^wa\.me$/,'whatsapp']])if(re.test(host))return name;
      return 'otros';
    }catch{return 'otros';}
  };
  const visit=()=>{
    if(preference!=='allow' || typeof crypto.randomUUID!=='function')return null;
    let p=memoryVisit;
    try{p=JSON.parse(sessionStorage.getItem(visitKey))||p;}catch{}
    if(!p||typeof p.id!=='string'||Date.now()-p.at>30*60000)p={id:crypto.randomUUID(),at:Date.now()};
    p.at=Date.now();memoryVisit=p;
    try{sessionStorage.setItem(visitKey,JSON.stringify(p));}catch{}
    return p.id;
  };
  const rpc=(name,p)=>fetch(config.url+'/rest/v1/rpc/'+name,{
    method:'POST',headers:{apikey:config.apikey,'Content-Type':'application/json'},
    body:JSON.stringify({p}),keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'
  }).then(r=>r.ok?r.json():false).then(x=>x===true).catch(()=>false);
  const track=kind=>{
    if(preference!=='allow'||!canonicalPath()||typeof crypto.randomUUID!=='function')return Promise.resolve(false);
    const visitId=visit();if(!visitId)return Promise.resolve(false);
    return rpc('rapid_record_event',{event_id:crypto.randomUUID(),visit_id:visitId,kind,path:canonicalPath(),source:source()});
  };
  const recordPage=()=>{if(!pageRecorded&&preference==='allow'){pageRecorded=true;void track('page_view');}};
  const choose=choice=>{
    preference=choice;try{localStorage.setItem(prefKey,JSON.stringify({choice,at:Date.now()}));}catch{}
    if(choice==='deny'){memoryVisit=null;pageRecorded=false;try{sessionStorage.removeItem(visitKey);}catch{}}
    if(banner)banner.hidden=true;
    if(choice==='allow')recordPage();
  };
  if(banner){
    banner.hidden=preference!==null;
    banner.querySelector('[data-rapid-accept]')?.addEventListener('click',()=>choose('allow'));
    banner.querySelector('[data-rapid-reject]')?.addEventListener('click',()=>choose('deny'));
  }
  for(const el of document.querySelectorAll('[data-rapid-settings]'))el.addEventListener('click',()=>{if(banner){banner.hidden=false;banner.querySelector('[data-rapid-reject]')?.focus();}});
  recordPage();
  document.addEventListener('click',ev=>{
    if(preference!=='allow'||!ev.isTrusted)return;
    const a=ev.target.closest?.('a[href]');if(!a)return;
    const href=a.getAttribute('href')||'';
    if(href.startsWith('tel:')){void track('phone');return;}
    try{const u=new URL(a.href,location.href);if(u.origin==='https://wa.me'){void track('whatsapp');return;}
    if(allowedHosts.has(u.hostname)&&u.hash==='#contacto')void track('form_open');}catch{}
  },true);
  // Called exclusively by the existing validated WhatsApp form submission handler.
  // This is a prepared enquiry, not a message sent or a completed call; no analytics ID is attached.
  window.RapidCentral=Object.freeze({
    submitLead(data){
      void track('form_submit');
      const path=canonicalPath();
      if(!path || typeof crypto.randomUUID!=='function' || !data.phone)return Promise.resolve(false);
      const fields=['province','locality','phone','service','details','channels','timing','issue','scope'];
      const payload={lead_id:crypto.randomUUID(),path};
      for(const field of fields)payload[field]=String(data[field]||'');
      return rpc('rapid_record_lead',payload);
    }
  });
})();
