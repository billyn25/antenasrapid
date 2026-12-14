const bands=[
 ['RGE1','RTVE · señales de alcance estatal'],
 ['RGE2','Emisiones UHD · comprueba DVB-T2 y HEVC'],
 ['MPE1','Net TV y Veo Televisión'],
 ['MPE2','Atresmedia'],
 ['MPE3','Mediaset'],
 ['MPE4','Atresmedia, Mediaset y TRECE'],
 ['MPE5','La Séptima, TEN, DKISS y Real Madrid TV']
];

export function normalize(value){
 return String(value).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}
export const mhz=uhf=>474+8*(uhf-21);
export function autonomyFor(town,index){
 const [id,,,,area]=town;
 const assignment=index.autonomy??{};
 const fromArea=assignment.byArea?.[area];
 const fromProvince=assignment.byProvince?.[id.slice(0,2)];
 return {
  technical:assignment.regions?.[fromArea]??null,
  homeRegion:fromProvince&&fromProvince!==fromArea?assignment.regions?.[fromProvince]??null:null
 };
}
export function matchTowns(towns,input,province=''){
 const query=normalize(input);
 if(!query||query.length<2)return [];
 const words=query.split(' ');
 return towns.map(row=>{
  const [,name,area,url]=row;
  const n=normalize(name), slug=normalize(url.split('/').at(-1)), p=normalize(area);
  const score=n===query||slug===query?0:n.startsWith(query)||slug.startsWith(query)?1:words.every(w=>(n+' '+slug+' '+p).split(' ').some(x=>x.startsWith(w)))?2:9;
  return {row,score};
 }).filter(x=>x.score<9&&(!province||x.row[2]===province))
 .sort((a,b)=>a.score-b.score||a.row[1].localeCompare(b.row[1],'es')||a.row[2].localeCompare(b.row[2],'es'))
 .map(x=>x.row);
}

function init(root){
 const q=k=>root.querySelector('[data-tv-'+k+']');
 const search=q('search'), form=q('form'), input=root.querySelector('#tv-town'), province=root.querySelector('#tv-province');
 const matchesBox=q('choices'), status=q('status'), result=q('result');
 const official='https://television.digital.gob.es/television-digital/tdt/consulta-la-cobertura-tdt-de-tu-localidad';
 const fallbackText='No hay un canal local confirmado en este buscador para este municipio. No significa que allí no se reciba televisión local.';
 let data, pending, sequence=0;
 const el=(tag,copy,classname)=>{
  const node=document.createElement(tag);
  if(copy)node.textContent=copy;
  if(classname)node.className=classname;
  return node;
 };
 const link=(copy,url,cls)=>{
  const a=el('a',copy,cls);a.href=url;return a;
 };
 const ref=(copy,url)=>link(copy,url,'tv-reference');
 const channel=number=>'UHF '+number+' · '+mhz(number)+' MHz';
 function load(){
  if(data)return Promise.resolve(data);
  if(!pending)pending=fetch('/assets/rapid-tv-index-v1.json?v=2',{credentials:'omit'})
   .then(r=>{if(!r.ok)throw Error('Datos no disponibles');return r.json();})
   .then(index=>{if(!Array.isArray(index.towns)||index.towns.length===0)throw Error('Índice no disponible');data=index;return data;})
   .catch(err=>{pending=null;throw err;});
  return pending;
 }
 function render(town,{scroll=true,push=true}={}){
  const [id,name,region,url,area,codes]=town;
  const freq=data.frequencies[area];
  const title=el('h2',name,'tv-result-title');title.tabIndex=-1;
  const header=el('div','','tv-result-head');
  header.append(el('span',region,'tv-label'),title,el('p','Área técnica de referencia: '+area+'. No es una medición en tu domicilio.'));
  const grid=el('div','','tv-result-grid');
  const auto=el('article','','tv-result-card');
  const {technical,homeRegion}=autonomyFor(town,data);
  auto.append(el('h3','Televisión autonómica'));
  if(technical?.channels)auto.append(el('h4',technical.channels,'tv-auto-name'));
  auto.append(el('strong',channel(freq[7]),'tv-channel'),
    el('p','Referencia del grupo autonómico (MAUT) para '+(technical?.label??area)+'.'));
  if(technical?.source)auto.append(ref('Información de la televisión autonómica',technical.source));
  if(homeRegion?.channels){
   const note=el('div','','tv-area-note');
   note.append(el('strong','En tu comunidad: '+homeRegion.channels),
    el('p','El área técnica de referencia es distinta de tu comunidad autónoma. No uses la frecuencia de arriba para buscar esta cadena sin confirmar el emisor.'),
    ref('Información de '+homeRegion.label,homeRegion.source));
   auto.append(note);
  }

  const loc=el('article','','tv-result-card tv-local');
  loc.append(el('h3','Televisión local'));
  const published=data.stations.byTown[id]??[];
  if(!codes.length&&!published.length)loc.append(el('p',fallbackText));
  if(codes.length)loc.append(el('p','Asignación del Ministerio por demarcación. No confirma emisoras activas ni cobertura.'));
  if(codes.length){
   const list=el('ul','','tv-local-list');
   for(const code of codes){
    const [areaName,no,source]=data.demarcations[code];
    const row=el('li');
    row.append(el('strong',channel(no),'tv-channel'),el('span',areaName+' · '+code),ref('Ficha oficial de la demarcación',source));
    for(const [label,key,comment] of data.stations.licenseByZone[code]??[]){
     const [caption,href]=data.stations.sources[key];
     row.append(el('p',label+': '+comment),ref(caption,href));
    }
    list.append(row);
   }
   loc.append(list);
  }
  if(published.length){
   loc.append(el('h4','Referencias publicadas por las emisoras'));
   const list=el('ul','','tv-local-list');
   for(const [name,no,source,note] of published){
    const row=el('li');
    const [caption,href]=data.stations.sources[source];
    row.append(el('strong',name+' · '+channel(no),'tv-channel'),el('p',note),ref(caption,href));
    list.append(row);
   }
   loc.append(list);
  }
  const other=data.stations.localWithoutChannelByProvince?.[id.slice(0,2)]??[];
  if(other.length){
   loc.append(el('h4','Emisoras de la zona sin UHF confirmado'));
   const list=el('ul','','tv-local-list');
   for(const [label,key,note] of other){
    const row=el('li'), [caption,href]=data.stations.sources[key];
    row.append(el('strong',label),el('p',note),ref(caption,href));
    list.append(row);
   }
   loc.append(list);
  }
  grid.append(auto,loc);
  const table=el('details','','tv-result-card tv-national');
  table.append(el('summary','Ver los 7 grupos de canales estatales'));
  const list=el('ul','','tv-band-list');
  bands.forEach(([code,desc],i)=>{
   const item=el('li');
   item.append(el('strong',channel(freq[i]),'tv-channel'),el('span',code+' · '+desc));list.append(item);
  });
  table.append(el('p','Cada grupo comparte una frecuencia. Si faltan varias cadenas a la vez, comprueba si pertenecen al mismo grupo.'),list);
  const footer=el('div','','tv-result-links');
  footer.append(link('Ver ficha de '+name,url),link('Cómo sintonizar sin borrar la lista','#sintonizar'),link('Consultar cobertura oficial',official));
  result.replaceChildren(header,grid,table,footer);
  result.hidden=false; input.value=name; province.value=region;
  matchesBox.replaceChildren(); status.textContent='Resultado disponible para '+name+'.';
  if(push&&location.hash!=='#municipio-'+id){
   history.pushState(null,'','#municipio-'+id);
  }
  if(scroll){
    title.focus({preventScroll:true});
    result.scrollIntoView({block:'start'});
  }
 }
 function loadFailure(){
  status.replaceChildren('El buscador no ha podido cargar sus datos. ',link('Consultar cobertura oficial',official));
 }
 async function searchMatches(commit=false){
  const token=++sequence;
  matchesBox.replaceChildren();
  if(normalize(input.value).length<2){
   status.textContent='Escribe al menos dos letras del municipio.';
   return;
  }
  if(!data)status.textContent='Cargando municipios…';
  let index;
  try {index=await load();}catch {if(token===sequence)loadFailure();return;}
  if(token!==sequence)return;
  const matches=matchTowns(index.towns,input.value,province.value);
  const exact=matches.filter(t=>normalize(t[1])===normalize(input.value)||normalize(t[3].split('/').at(-1))===normalize(input.value));
  if(commit&&(matches.length===1||exact.length===1)){render(exact[0]??matches[0]);return;}
  status.textContent=matches.length===0?'Sin coincidencias. Prueba otro nombre o elige «Todas las provincias».':
    matches.length>12?'Más de 12 coincidencias. Escribe más letras o elige provincia.':
     matches.length+' '+(matches.length===1?'coincidencia.':'coincidencias.');
  for(const town of matches.slice(0,12)){
   const li=el('li'),button=el('button');button.type='button';
   button.append(el('strong',town[1]),el('span',town[2]));
   button.addEventListener('click',()=>render(town));
   li.append(button);matchesBox.append(li);
  }
 }
 async function openId(id,{scroll=true,push=true}={}){
  const token=++sequence;
  let index;
  try {index=await load();}catch {if(token===sequence)loadFailure();return;}
  if(token!==sequence)return;
  const town=index.towns.find(t=>t[0]===id);
  if(town)render(town,{scroll,push});else status.textContent='Ese municipio no está en el buscador.';
 }
 form.addEventListener('submit',e=>{e.preventDefault();searchMatches(true);});
 input.addEventListener('input',()=>{result.hidden=true;searchMatches();});
 province.addEventListener('change',()=>{result.hidden=true;searchMatches();});
 root.querySelectorAll('[data-tv-example]').forEach(button=>button.addEventListener('click',()=>openId(button.dataset.tvExample)));
 function fromHash(){
  const id=location.hash.match(/^#municipio-(\d{5})$/)?.[1];
  if(id)openId(id,{push:false});else if(!location.hash||location.hash==='#buscar')result.hidden=true;
 }
 window.addEventListener('hashchange',fromHash);
 search.hidden=false;q('fallback').hidden=true;
 fromHash();
}
if(typeof document!=='undefined')document.querySelectorAll('.tv-directory').forEach(init);
