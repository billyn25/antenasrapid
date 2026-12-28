import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import plan from '../content/rapid-tv-plan.json' with {type:'json'};
import stations from '../content/rapid-tv-stations.json' with {type:'json'};
import autonomy from '../content/rapid-tv-autonomous.json' with {type:'json'};
import {multiplexFor} from './tdt-multiplex.mjs';
import {canonicalPath,PRODUCTION_DOMAIN} from './canonical-urls.mjs';
import {renderFooter} from './footer.mjs';
import {networkGuide,symptoms} from '../src/tv-channel-guide.js';

export const route='/canales-tdt/';
const dir='canales-tdt';
const official='https://television.digital.gob.es/television-digital/tdt/consulta-la-cobertura-tdt-de-tu-localidad';
const sourcePlan='https://www.boe.es/buscar/act.php?id=BOE-A-2025-6004#ai-2';
const sourceLocal='https://digital.gob.es/telecomunicaciones-infraestructuras-digitales/areas-interes/espectro-radioelectrico/servicio-radiodifusion-sonora-tv/estaciones-television-digital/estaciones-td-ambito-local';
const localPrefix='https://digital.gob.es/content/dam/portal-mtdfp/avance-digital/telecomunicacion-e-infraestructuras-digitales/areas_interes/espectro-radioelectrico/television-digital/tdlocal/demarcacionestd';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const title='Canales de TDT por pueblo: frecuencias y televisión local | Antenas Rapid';
const description='Busca tu municipio y consulta los canales UHF de la TDT estatal, autonómica y local. Distingue la referencia oficial de la señal que recibe tu antena.';
const examples=['48020','28079','19130','19046','45168','45121','45173','39079','31201','33024'];
const primary='https://television.digital.gob.es/television-digital/tdt/canales-tdt';
const baseInteractive=`${route}#buscar`;
export function makeTvIndex(manifest){
 const ids=new Set(manifest.map(x=>String(x.municipioId)));
 assert.equal(ids.size,manifest.length,'Municipios duplicados');
 const localById=new Map();
 for(const [code,row] of Object.entries(plan.demarcations)){
  assert(/^TL\d{2}[A-Z]{1,2}$/.test(code)&&row.municipalities.length>0&&row.uhf>=21&&row.uhf<=48);
  for(const id of row.municipalities){
   assert(ids.has(id),'Municipio local inexistente: '+id);
   if(!localById.has(id))localById.set(id,[]);
   localById.get(id).push(code);
  }
 }
 for(const [id,references] of Object.entries(stations.byTown)){
  assert(ids.has(id),'Municipio de operador inexistente: '+id);
  for(const row of references)assert(row[1]>=21&&row[1]<=48&&stations.sources[row[2]]);
 }
 for(const [code,rows] of Object.entries(stations.licenseByZone)){
  assert(plan.demarcations[code],'Demarcación de licencia desconocida');
  for(const row of rows)assert(stations.sources[row[1]]);
 }
 for(const [code,rows] of Object.entries(stations.localWithoutChannelByProvince??{})){
  assert(manifest.some(p=>String(p.municipioId).startsWith(code)));
  for(const row of rows)assert(stations.sources[row[1]]);
 }
 const {regions}=autonomy;
 const byArea={},byProvince={};
 for(const [key,region] of Object.entries(regions)){
  assert(!region.channels||/^https:\/\//.test(region.source),'Cadena autonómica sin referencia');
  for(const area of region.areas){
   assert(plan.frequencies[area]&&!byArea[area],'Área autonómica no identificada o duplicada: '+area);
   byArea[area]=key;
  }
  for(const code of region.provinceCodes){assert(!byProvince[code]);byProvince[code]=key;}
 }
 assert.equal(Object.keys(byArea).length,Object.keys(plan.frequencies).length);
 const data=manifest.map(p=>{
  const id=String(p.municipioId);
  const known=multiplexFor(id);
  const frequencies=plan.frequencies[known?.area];
  assert(frequencies?.length===8&&frequencies.every(n=>Number.isInteger(n)&&n>=21&&n<=48),p.name+' sin cuadro de TDT');
  assert.equal(known.rge2,frequencies[1],p.name+' RGE2 inconsistente');
  assert.equal(known.mpe5,frequencies[6],p.name+' MPE5 inconsistente');
  return [id,p.name,p.province,canonicalPath(p.path),known.area,localById.get(id)??[]];
 });
 return {towns:data,frequencies:plan.frequencies,demarcations:Object.fromEntries(Object.entries(plan.demarcations).map(([id,row])=>[id,[row.name,row.uhf,localPrefix+row.source+'.pdf']])),stations,autonomy:{regions,byArea,byProvince}};
}

function exampleRows(data){
 return examples.map(id=>{
  const [,,province,url,area,codes]=data.towns.find(t=>t[0]===id);
  const name=data.towns.find(t=>t[0]===id)[1];
  const operator=data.stations.byTown[id]?.[0];
  const planUhf=codes.map(c=>data.demarcations[c][1]).join(' y ');
  const namedLicenses=codes.flatMap(c=>(data.stations.licenseByZone[c]??[]).map(row=>row[0])).join(' · ');
  const known=[planUhf?'Plan local: UHF '+planUhf:'',operator?'Referencia de '+operator[0]+': UHF '+operator[1]:'',namedLicenses?'Licencias: '+namedLicenses:''].filter(Boolean).join(' · ');
  const auto=data.autonomy.regions[data.autonomy.byArea[area]];
  const origin=data.autonomy.regions[data.autonomy.byProvince[id.slice(0,2)]];
  const crossing=origin&&origin!==auto&&origin.channels;
  const autoArea=(crossing?auto.label+': ':'')+(auto.channels||auto.label)+' · UHF '+data.frequencies[area][7];
  const regionalNote=crossing?`<small>En tu comunidad: ${esc(origin.channels)}. Referencia aparte, sin UHF asignado aquí.</small>`:'';
  return `<tr><th scope="row"><a href="${esc(url)}#sintonizar-tdt">${esc(name)}</a><small>${esc(province)}</small></th><td>${esc(autoArea)}${regionalNote}</td><td>${esc(known||'Sin referencia local en esta tabla')}</td></tr>`;
 }).join('');
}
function channelHelp(){
 const opts=Object.entries(networkGuide).map(([id,ch])=>`<option value="${id}">${esc(ch.label)}</option>`).join('');
 const signals=Object.entries(symptoms).map(([id,label])=>`<option value="${id}">${esc(label)}</option>`).join('');
 return `<section class="section wrap tv-guide tv-channel-help" id="canal-que-falta" aria-labelledby="tv-help-title">
 <div class="tv-card"><h2 id="tv-help-title">¿No ves un canal de la TDT?</h2>
 <p>Elige el canal y te decimos qué probar primero. El municipio es opcional: solo se usa para consultar la frecuencia de referencia.</p>
 <form data-channel-form hidden><div class="tv-fields tv-channel-fields">
 <div><label for="tv-missing">Canal que falta</label><select id="tv-missing" aria-describedby="tv-check-status" required><option value="">Elige HD o UHD</option>${opts}</select></div>
 <div><label for="tv-symptom">¿Qué ocurre?</label><select id="tv-symptom">${signals}</select></div>
 <div><label for="tv-check-town">Municipio (opcional)</label><input id="tv-check-town" type="search" maxlength="90" autocomplete="off" placeholder="Ej.: Mungia" aria-controls="tv-check-towns"></div>
 <button class="tv-primary" type="submit">Ver qué comprobar</button></div></form>
 <p class="tv-status" id="tv-check-status" data-channel-status role="status"></p><ul class="tv-choices" id="tv-check-towns" data-channel-towns></ul>
 <div class="tv-channel-answer" data-channel-answer hidden></div></div>
 <div class="tv-guide-grid tv-channel-examples">
 <article><h3>No veo laSexta</h3><p>Prueba Antena 3 HD en la misma tele. Si se ve bien, revisa si laSexta quedó al final de la lista o fuera de favoritos.</p></article>
 <article><h3>No veo Antena 3</h3><p>Compara Antena 3 HD con laSexta HD. Si solo te falta Antena 3 UHD, comprueba que el equipo admite DVB-T2 y HEVC.</p></article>
 <article><h3>No veo Telecinco</h3><p>Prueba Cuatro HD si te falta Telecinco HD. Para Telecinco UHD, la comparación es con Antena 3 UHD, no con la versión HD.</p></article>
 </div>
 <p class="tv-guide-links"><a href="#buscar">Ver todos los canales por municipio →</a><a href="${official}">Comprobar cobertura oficial por código postal →</a></p>
 <details class="tv-sources"><summary>Referencias de estos canales</summary><ul><li><a href="https://www.asturias.es/temas/infraestructuras-movilidad/telecomunicaciones-audiovisuales/tdt-difusion-adecuacion-4g-5g">Principado de Asturias: canales estatales por grupo</a></li><li><a href="https://television.digital.gob.es/atencion-a-la-ciudadania/notas-prensa/tdt/la-nueva-tdt-en-dvb-t2---que-hacer-si-el-dia-5-de-noviembre-no-p">Ministerio: recepción de la TDT en UHD</a></li></ul></details>
 </section>`;
}
export function renderTvFinder(data,nav){
 const header=nav.replace(/href="(#(?:servicios|porteros-videoporteros|zonas|contacto|cobertura-movil))"/g,'href="/$1"')
  .replace(/<div class="contact-top">[\s\S]*?<\/div>/,'<div class="contact-top"><a href="/#contacto">Contacto</a><small>Elige tu localidad</small></div>');
 return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${title}</title><meta name="description" content="${description}"><meta name="robots" content="noindex,nofollow"><link rel="canonical" href="${PRODUCTION_DOMAIN+route}"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><link rel="icon" type="image/x-icon" sizes="96x96" href="/favicon.ico"><link rel="icon" type="image/png" sizes="96x96" href="/favicon.png"><link rel="stylesheet" href="/assets/site.css?v=typography-20261024"><link rel="stylesheet" href="/assets/tv-finder.css?v=4"><link rel="stylesheet" href="/assets/regional-contact.css?v=20261015"><script src="/assets/site.js?v=consulta-telefono-20261209" defer></script><script type="module" src="/assets/tv-finder.js?v=4"></script></head><body><a class="skip" href="#contenido">Saltar al contenido</a>${header}<main id="contenido" class="tv-directory"><nav class="wrap breadcrumb" aria-label="Ruta de navegación"><a href="/">Inicio</a><span aria-hidden="true">/</span><span aria-current="page">Canales de TDT</span></nav>
<section class="tv-hero"><div class="wrap"><span class="tv-kicker">Antenas Rapid · Consulta de sintonización</span><h1>Canales de TDT por pueblo</h1><p>Busca dónde está tu antena. Consulta las frecuencias de referencia y distingue la televisión estatal, autonómica y local.</p><div class="tv-hero-notes"><span>${new Intl.NumberFormat('es-ES',{useGrouping:'always'}).format(data.towns.length)} municipios</span><span>19 provincias</span><span>Sin registro ni ubicación GPS</span></div></div></section>
${channelHelp()}
<section class="wrap tv-search" id="buscar" aria-labelledby="tv-search-title">
 <div class="tv-card"><h2 id="tv-search-title">Encuentra tu municipio</h2>
  <div data-tv-fallback><p>También puedes ver los ejemplos de la tabla o consultar el comprobador del Ministerio.</p><a href="${official}">Consultar cobertura oficial por código postal →</a></div>
  <div data-tv-search hidden>
   <form role="search" data-tv-form><div class="tv-fields"><div><label for="tv-town">Municipio</label><input id="tv-town" type="search" maxlength="90" autocomplete="off" placeholder="Ej.: Ocaña, Bilbao o Azuqueca" aria-controls="tv-choices"></div><div><label for="tv-province">Provincia</label><select id="tv-province"><option value="">Todas las provincias</option>${[...new Set(data.towns.map(r=>r[2]))].sort((a,b)=>a.localeCompare(b,'es')).map(p=>`<option>${esc(p)}</option>`).join('')}</select></div><button class="tv-primary" type="submit">Buscar</button></div></form>
   <div class="tv-examples" aria-label="Ejemplos rápidos"><span>Prueba:</span><button type="button" data-tv-example="48020">Bilbao</button><button type="button" data-tv-example="19130">Guadalajara</button><button type="button" data-tv-example="45121">Ocaña</button></div>
   <p role="status" class="tv-status" data-tv-status></p><ul id="tv-choices" class="tv-choices" data-tv-choices></ul>
  </div>
 </div>
 <div data-tv-result hidden></div>
</section>
<section class="section wrap tv-guide" id="ejemplos"><h2>Ejemplos de canales autonómicos y locales</h2><p>El canal UHF es el número que se pone en una búsqueda manual, no el número del mando. Una demarcación describe una zona planificada, no la señal comprobada de tu vivienda.</p><div class="tv-table"><table><thead><tr><th scope="col">Municipio</th><th scope="col">Autonómica del área técnica</th><th scope="col">TV local</th></tr></thead><tbody>${exampleRows(data)}</tbody></table></div></section>
<section class="section soft" id="sintonizar"><div class="wrap tv-guide"><h2>Antes de volver a sintonizar</h2><div class="tv-guide-grid"><article><h3>Si falta un solo grupo de canales</h3><p>Anota cuáles faltan y cuáles siguen funcionando. Si conoces el centro emisor de tu antena, mira si el televisor muestra señal en el UHF de ese grupo antes de guardar cambios.</p></article><article><h3>Si la señal se corta a ratos</h3><p>No borres la lista durante el corte. Compara el mismo canal en otra toma o con un vecino a la misma hora. Si les falla a varios, avisa al responsable de la antena colectiva.</p></article><article><h3>Si se ve HD pero no UHD</h3><p>Comprueba en el manual del televisor que su sintonizador admite DVB-T2 y HEVC. Que la pantalla sea 4K no basta para recibir la TDT en UHD.</p></article></div><p class="tv-guide-links"><a href="/#diagnostico-tdt">Asistente de averías TDT →</a><a href="/comunidades-de-vecinos/#diagnostico-comunidad">Diagnóstico de antena colectiva →</a><a href="/comunidades-de-vecinos/#guia-resintonizar-tdt">Guía de resintonización →</a></p>
<details class="tv-sources"><summary>Fuentes de las frecuencias</summary><p>Referencias revisadas el 14 de diciembre de 2026. La recepción depende del emisor al que apunta la antena, el terreno y la instalación. Una licencia no confirma una emisión ni su recepción.</p><ul><li><a href="${sourcePlan}">BOE: frecuencias estatales y autonómicas</a></li><li><a href="${sourceLocal}">Ministerio: demarcaciones de TV local</a></li><li><a href="${primary}">Ministerio: cadenas de la TDT</a></li><li><a href="${official}">Ministerio: consulta orientativa de cobertura</a></li>${Object.values(autonomy.regions).filter(r=>r.source).map(r=>`<li><a href="${esc(r.source)}">TV autonómica: ${esc(r.label)}</a></li>`).join('')}${Object.values(stations.sources).map(([label,url])=>`<li><a href="${esc(url)}">${esc(label)}</a></li>`).join('')}</ul></details></div></section>
</main>${renderFooter()}</body></html>`;
}

export function applyTvFinder(root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'local-pages-manifest.json'),'utf8'));
 const data=makeTvIndex(manifest);
 const homeFile=path.join(root,'index.html');
 const home=fs.readFileSync(homeFile,'utf8');
 const header=home.match(/<header>[\s\S]*?<\/header>/)?.[0];
 assert(header,'Falta cabecera de portada');
 fs.mkdirSync(path.join(root,dir),{recursive:true});
 fs.writeFileSync(path.join(root,dir,'index.html'),renderTvFinder(data,header));
 fs.writeFileSync(path.join(root,'assets/rapid-tv-index-v1.json'),JSON.stringify(data));
 for(const asset of ['tv-finder.css','tv-finder.js','tv-channel-guide.js'])fs.copyFileSync(new URL('../src/'+asset,import.meta.url),path.join(root,'assets',asset));
 const marker='<p class="community-local-link" data-tdt-update-link="1">';
 assert(home.includes(marker),'Falta acceso de portada para el buscador');
 if(!home.includes('href="'+baseInteractive+'"'))fs.writeFileSync(homeFile,home.replace(marker,`<p class="community-local-link"><a href="${baseInteractive}">Consultar canales de TDT y TV local por pueblo →</a></p>`+marker));
 console.log(`BUSCADOR TDT OK: ${data.towns.length} municipios, ${Object.keys(data.demarcations).length} demarcaciones, ${data.towns.filter(t=>t[5].length).length} municipios con planificación local.`);
}
