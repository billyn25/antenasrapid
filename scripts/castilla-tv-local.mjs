import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const plan='https://www.boe.es/buscar/act.php?id=BOE-A-2025-6004#ai-2';
const localPlan='https://digital.gob.es/content/dam/portal-mtdfp/avance-digital/telecomunicacion-e-infraestructuras-digitales/areas_interes/espectro-radioelectrico/television-digital/tdlocal/demarcacionestdcastillalamancha.pdf';
const cmm='https://www.cmmedia.es/play/tv';
const madrid='https://www.telemadrid.es/donde-ver-telemadrid/';
const guada='https://www.guadatv.tv/';
const teletoledo='https://www.teletoledo.es/sintonizanos';
const diocesano='https://rtvd.org/rtvd/nuestra-frecuencia/';

const capitales={
 guadalajara:{
  provincialPath:'/Antenas-Guadalajara/', display:'Guadalajara',
  intro:'CMM es televisión autonómica. GuadaTV Media es televisión local del Corredor del Henares. No tienen por qué llegar por el mismo canal UHF: si desaparece solo una de las dos, comprueba cuál falta antes de tocar la antena.',
  rows:[
   ['CMM','UHF 28 · 530 MHz','Múltiple autonómico (MAUT) planificado para el área técnica Guadalajara.'],
   ['TDT local de Guadalajara','UHF 23 · 490 MHz','Demarcación TL02GU: Guadalajara, Cabanillas del Campo, Marchamalo, Horche y Chiloeches. El plan local indica UHF 23; la web de GuadaTV anuncia el canal 25 para la capital. Como las referencias no coinciden, confirma qué emisión llega a tu toma antes de buscar manualmente.'],
   ['GuadaTV Media en Azuqueca','UHF 30 · 546 MHz','Referencia del operador para Azuqueca de Henares; el plan TL01GU incluye también Alovera y Villanueva de la Torre.']
  ],
  checks:[
   ['Si CMM se ve pero falta GuadaTV','Apunta si el televisor está en TV o Antena y si ocurre en otra toma. En Azuqueca, no uses el número de la demarcación de la capital solo porque ambas se llamen Guadalajara. El número UHF tampoco es la posición del canal en el mando.'],
   ['Si aparece Telemadrid','Es el servicio autonómico de Madrid, no un sustituto de CMM. Recibirlo en una toma no confirma qué centro emisor aporta el resto de canales. No cambies la orientación solo por ese canal; revisa la señal que entra y sale de la instalación.'],
   ['Si buscas un programa y no el canal','Un directo de CMMPlay llega por internet y su oferta puede diferir de la emisión por antena. Si CMM aparece y el resto de canales se ven, comprueba dónde se anuncia ese programa antes de resintonizar.']
  ],
  towns:[
   ['guadalajara','Guadalajara capital'],['azuqueca-de-henares','Azuqueca de Henares'],['cabanillas-del-campo','Cabanillas del Campo'],['marchamalo','Marchamalo']
  ],
  sources:[[plan,'Plan de TDT estatal y autonómica'],[localPlan,'Demarcaciones de televisión local'],[guada,'GuadaTV Media'],[madrid,'Dónde ver Telemadrid'],[cmm,'CMMPlay']]
 },
 toledo:{
  provincialPath:'/Antenas-Toledo/', display:'Toledo',
  intro:'CMM es el canal autonómico. TeleToledo y Canal Diocesano son servicios locales: no hay un único canal UHF local para toda la provincia. Para una búsqueda manual, confirma primero desde qué centro recibe tu antena.',
  rows:[
   ['CMM','UHF 23 · 490 MHz','Múltiple autonómico (MAUT) planificado para el área técnica Toledo, no para todos los emisores que puedan recibirse en la provincia.'],
   ['TeleToledo y Canal Diocesano','UHF 27 · 522 MHz','Referencia coincidente de ambos operadores para Toledo. TeleToledo identifica, entre sus emisores de esta demarcación, Cerro de los Palos y Toledo II.'],
   ['TeleToledo en Illescas y Ontígola','UHF 44 · 658 MHz','Referencia publicada por TeleToledo para esas señales. No se aplica como un canal único para todos los servicios de La Sagra.'],
   ['TeleToledo en Torrijos','UHF 42 · 642 MHz','Referencia de TeleToledo para Torrijos, coincidente con la asignación de la demarcación TL06TO.']
  ],
  checks:[
   ['Si faltan los dos locales en Toledo capital','Si antes veías TeleToledo y Canal Diocesano por antena y ambos faltan en varias viviendas, anota si CMM y los canales nacionales siguen funcionando. Esa diferencia orienta la prueba del canal común sin empezar por borrar todas las listas.'],
   ['Si falla al cambiar de edificio o de repetidor','No copies los números de Toledo capital para Talavera o La Sagra. Pide confirmar la señal que llega a la entrada y a la salida de la central, sobre todo si un vecino con otra antena ve los canales que faltan.'],
   ['Si falla solo en varias tomas después de la central','Una lectura correcta en el armario no prueba que la señal llegue bien a una planta o a la última toma. En Ocaña puedes ver un ejemplo real de central programable, sin confundir ese equipo con el repetidor.']
  ],
  towns:[
   ['toledo','Toledo capital'],['illescas','Illescas'],['ocana','Ocaña'],['talavera-de-la-reina','Talavera de la Reina'],['torrijos','Torrijos']
  ],
  sources:[[plan,'Plan de TDT estatal y autonómica'],[localPlan,'Demarcaciones de televisión local'],[teletoledo,'TeleToledo: sintonización'],[diocesano,'Canal Diocesano: frecuencias']]
 }
};
const municipality={
 '19130':['Guadalajara capital','CMM y GuadaTV: comprueba qué señal te falta','Para CMM, el plan del área técnica Guadalajara indica UHF 28. Para la televisión local de la capital, la demarcación TL02GU tiene asignado el UHF 23. La web de GuadaTV indica el canal 25 para Guadalajara, distinto del UHF 23 del plan local. Antes de hacer una búsqueda manual, confirma la señal que llega a tu toma. Si CMM aparece pero GuadaTV no, compara con otra toma del edificio.','guadalajara'],
 '19046':['Azuqueca de Henares','Si has perdido GuadaTV pero sigues viendo CMM','GuadaTV publica el UHF 30 para Azuqueca. Si buscas el canal manualmente, utiliza esa referencia solo si tu antena recibe la señal local de esta demarcación. Antes de borrar la lista, anota si Telemadrid o CMM se mantienen y si el televisor indica señal en la entrada Antena.','guadalajara'],
 '19058':['Cabanillas del Campo','La televisión local no se busca como en Azuqueca','Cabanillas pertenece a la demarcación local de Guadalajara, no a la de Azuqueca. Si el mismo canal aparece en otra vivienda con antena independiente pero no en tu bloque, comunica las dos situaciones: es más útil que copiar la frecuencia de otro municipio.','guadalajara'],
 '19171':['Marchamalo','Cuando la TDT local se corta a ratos','Si GuadaTV se pixela pero CMM se mantiene, apunta a qué hora pasa y qué otras cadenas se cortan en la misma toma. En Marchamalo, que otro televisor tenga una lista distinta no identifica la avería: compara durante el corte sin cambiar el orden de los canales.','guadalajara'],
 '45168':['Toledo capital','TeleToledo, Canal Diocesano y CMM no son la misma señal','TeleToledo y Canal Diocesano citan el UHF 27 para Toledo. CMM tiene UHF 23 de referencia para el área técnica Toledo. Si los dos locales fallan al mismo tiempo, pero CMM funciona, indica al técnico qué tomas se probaron y si la antena recibe desde un centro de esta demarcación.','toledo'],
 '45081':['Illescas','Antes de copiar las frecuencias de Toledo capital','TeleToledo publica el UHF 44 para la señal de Illescas. Si tienes imagen por internet pero el canal no aparece al seleccionar Antena, comprueba primero si otros televisores del edificio lo reciben por TDT. La app y la instalación colectiva se revisan por separado.','toledo'],
 '45121':['Ocaña','Una central programable no sustituye al repetidor','En el trabajo documentado en Ocaña se ve una central Televés Avant 12 en el armario de distribución. Si falta Canal Diocesano, indica si conservas CMM y si el fallo llega a varias tomas. El propio Canal Diocesano señala UHF 44 para su emisor de Ocaña; no presupongas que tu antena recibe de él.','toledo'],
 '45165':['Talavera de la Reina','Canales locales: comprueba desde dónde recibe tu instalación','Si antes recibías TeleToledo o Canal Diocesano y ahora solo falla uno, anota el nombre exacto de la emisora y el resto de canales que se conservan. Ambos operadores publican sus propias referencias de emisión; el número de Toledo capital no sirve para diagnosticar por sí solo un corte en Talavera.','toledo'],
 '45173':['Torrijos','Comprueba si se pierde TeleToledo o toda la TDT','TeleToledo indica UHF 42 para Torrijos. Si las cadenas nacionales funcionan y el problema solo afecta a ese servicio, compara la misma emisión en dos viviendas antes de buscar un fallo general de la antena. Si falla solo en un televisor, revisa primero su entrada y su conexión visible.','toledo']
};

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const href=(url,copy)=>`<a href="${esc(url)}">${esc(copy)}</a>`;
export function renderMunicipalLocalTv(code) {
 const data=municipality[String(code)];
 if(!data)return '';
 const [name,title,copy,province]=data;
 return `<div id="tdt-local" data-local-tv-town="${esc(code)}"><h3>${esc(title)}</h3><p>${esc(copy)}</p><p>${href(capitales[province].provincialPath+'#tdt-local',`Canales autonómicos y locales en ${capitales[province].display} →`)}${name==='Ocaña'?' · '+href('#galeria','Ver la central del trabajo en Ocaña →'):''}</p></div>`;
}

export function renderProvincialLocalTv(slug) {
 const data=capitales[slug];
 if(!data)return '';
 const cards=data.rows.map(([heading,reference,explanation])=>`<article><h3>${esc(heading)}</h3><p class="tdt-mux-channel">${esc(reference)}</p><p>${esc(explanation)}</p></article>`).join('');
 const checks=data.checks.map(([heading,copy])=>`<article><h3>${esc(heading)}</h3><p>${esc(copy)}</p></article>`).join('');
 const links=data.towns.map(([slug,label])=>`<li>${href(data.provincialPath+slug+'.html#tdt-local',label)}</li>`).join('');
 return `<section class="section soft" id="tdt-local" data-local-tv-province="${esc(slug)}"><div class="wrap"><h2>Canales locales y autonómicos de TDT en ${esc(data.display)}</h2><p>${esc(data.intro)}</p><div class="tdt-mux-grid">${cards}</div><h3>Antes de volver a sintonizar</h3><div class="tdt-mux-grid">${checks}</div><h3>Comprobaciones por municipio</h3><ul>${links}</ul><p class="tdt-mux-source">${href('https://television.digital.gob.es/television-digital/tdt/consulta-la-cobertura-tdt-de-tu-localidad','Cobertura orientativa por código postal (TDT estatal y autonómica)')}. Referencias: ${data.sources.map(([url,label])=>href(url,label)).join(' · ')}.</p></div></section>`;
}

export function applyProvincialLocalTv(root,style){
 for(const [slug,data] of Object.entries(capitales)){
  const file=path.join(root,data.provincialPath.slice(1),'index.html');
  let html=fs.readFileSync(file,'utf8');
  html=html.replace(/<section\b[^>]*id="tdt-local"[^>]*>[\s\S]*?<\/section>/g,'');
  const marker=html.match(/<section\b[^>]*id="localidades"[^>]*>/)?.[0];
  assert(marker,slug+': falta directorio provincial');
  html=html.replace(marker,renderProvincialLocalTv(slug)+marker);
  if(!html.includes('id="tdt-mux-style"'))html=html.replace('</head>',style+'</head>');
  fs.writeFileSync(file,html);
 }
}
