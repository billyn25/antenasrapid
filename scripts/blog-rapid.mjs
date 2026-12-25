import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import site from '../config/site.json' with {type:'json'};
import articles from '../content/blog-rapid.json' with {type:'json'};
import photos from '../content/trabajos-reales.json' with {type:'json'};
import {canonicalPath} from './canonical-urls.mjs';
import {renderFooter} from './footer.mjs';

export const BLOG_ROUTE='/blog/';
export const blogArticleRoute=article=>BLOG_ROUTE+article.slug+'/';
export const blogRoutes=[BLOG_ROUTE,...articles.map(blogArticleRoute)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const css='<link rel="stylesheet" href="/assets/blog-rapid.css?v=20261214-blog1">';
const faq=/<section\b[^>]*\bid="preguntas"[^>]*>/;
const mainNav=/(<nav id="primary-nav"[^>]*>[\s\S]*?)(<\/nav>)/;
const homeLink='<a href="/blog/">Guías</a>';
const generalWatch='https://www.canalsur.es/television/directo-television/';
const ownPhotoURL=g=>'/assets/blog-fotos/'+g.casePhoto.file;
const ownPhotoSource=g=>new URL('../src/blog-fotos/'+g.casePhoto.file,import.meta.url);
const imageURL=g=>g.casePhoto?ownPhotoURL(g):g.photo?'/assets/galeria/'+g.photo:'';

export function validateBlog(entries=articles){
 assert(entries.length>0&&new Set(entries.map(g=>g.slug)).size===entries.length,'Guías vacías o rutas repetidas');
 for (const g of entries){
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(g.slug),g.slug);
  for(const key of ['category','label','title','description','summary','intro'])assert(g[key]?.trim(),key+': '+g.slug);
  assert(g.sections.length>=3&&g.sections.every(s=>s.title?.trim()&&s.paragraphs.length&&s.paragraphs.every(p=>p.trim())),g.slug);
  assert(g.sources.length&&g.sources.every(s=>s.name?.trim()&&new URL(s.url).protocol==='https:'),g.slug);
  assert(!Object.hasOwn(g,'scope')||g.scope==='general','Ámbito editorial desconocido: '+g.slug);
  if(g.scope==='general'){
   assert(['town','photo','case','casePhoto','caseTitle','help'].every(key=>!Object.hasOwn(g,key)),'Guía general sin ficha ni trabajo atribuido: '+g.slug);
   if(Object.hasOwn(g,'watch'))assert(g.watch?.label?.trim()&&g.watch.url===generalWatch,'Enlace al directo no autorizado: '+g.slug);
   continue;
  }
  assert(g.town?.name&&g.town?.lead&&/^Antenas-[A-Za-z-]+\/[a-z0-9-]+\.html$/.test(g.town.file)&&canonicalPath('/'+g.town.file)===g.town.path,g.slug);
  if(g.watch){
   const url=new URL(g.watch.url);
   assert(g.watch.label?.trim()&&url.protocol==='https:'&&url.hostname==='www.cmmplay.es','Enlace al directo no autorizado: '+g.slug);
  }
  if(g.help){
   assert(g.help.label?.trim()&&g.help.url==='https://www.llega700.es/','Enlace de asistencia no autorizado: '+g.slug);
  }
  if(g.casePhoto){
   const p=g.casePhoto;
   assert(!g.photo&&g.case?.trim()&&g.caseTitle?.trim()&&p.alt?.trim()&&/^[a-z0-9-]+\.webp$/.test(p.file)&&Number.isSafeInteger(p.width)&&p.width>0&&Number.isSafeInteger(p.height)&&p.height>0,'Foto editorial sin atribución: '+g.slug);
   assert(fs.statSync(ownPhotoSource(g)).size<350000,'Foto editorial demasiado pesada: '+g.slug);
  } else if(g.photo||g.case||!g.watch){
   const photo=photos.localPhotos.find(p=>p.file===g.photo);
   assert(g.case?.trim()&&photo&&photo.alt&&photo.width&&photo.height&&photo.town===g.town.name&&canonicalPath(photo.townPath)===g.town.path,'Foto no atribuida en Rapid: '+g.slug);
  }
 }
}
function picture(g,{small=false}={}){
 const p=g.casePhoto??photos.localPhotos.find(p=>p.file===g.photo);
 const url=g.casePhoto?ownPhotoURL(g):'/assets/galeria/'+(small&&p.thumbnail?p.thumbnail:p.file);
 return `<img src="${esc(url)}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async">`;
}
function linkHeader(h,articlePage=false){
 assert(mainNav.test(h),'Menú principal no localizado');
 const active='<a href="/blog/" aria-current="true">Guías</a>';
 return h.replace(mainNav,(all,b,c)=>b.includes(homeLink)?(articlePage?all.replace(homeLink,active):all):b+(articlePage?active:homeLink)+c);
}
function sharedHeader(h){
 return linkHeader(h,true).replace(/(<a\b[^>]*\bhref=")#(servicios|porteros-videoporteros|cobertura-movil|zonas|contacto)"/g,'$1/#$2"')
   .replace(/<div class="contact-top">[\s\S]*?<\/div>/,'<div class="contact-top"><a href="/#contacto">Contacto</a><small>Elige tu localidad</small></div>');
}
function layout({title,description,route,header,body,article}){
 const url=site.domain+route;
 const metadata=article?{'@context':'https://schema.org','@type':'Article',headline:article.title,description,url,mainEntityOfPage:url,inLanguage:'es',author:{'@type':'Organization',name:site.brand},...(imageURL(article)?{image:site.domain+imageURL(article)}:{})}:{'@context':'https://schema.org','@type':'CollectionPage',url,name:title,description,inLanguage:'es'};
 const crumb='<a href="/">Inicio</a><span aria-hidden="true">/</span>'+(article?'<a href="/blog/">Blog</a><span aria-hidden="true">/</span><span aria-current="page">'+esc(article.label)+'</span>':'<span aria-current="page">Blog</span>');
 return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="noindex,nofollow"><link rel="canonical" href="${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:type" content="${article?'article':'website'}"><meta property="og:site_name" content="Antenas Rapid"><meta name="theme-color" content="#222327"><link rel="icon" href="/favicon.ico"><link rel="icon" type="image/png" sizes="96x96" href="/favicon.png"><link rel="stylesheet" href="/assets/site.css?v=typography-20261024">${css}<link rel="stylesheet" href="/assets/regional-contact.css?v=20261015"><script src="/assets/site.js?v=consulta-telefono-20261209" defer></script><script type="application/ld+json">${JSON.stringify(metadata).replace(/</g,'\\u003c')}</script></head><body class="rapid-editorial-page"><a class="skip" href="#contenido">Saltar al contenido</a>${header}<main id="contenido"><nav class="wrap blog-breadcrumb" aria-label="Ruta de navegación">${crumb}</nav>${body}</main>${renderFooter()}</body></html>`;
}
function indexBody(){
 return `<section class="blog-masthead"><div class="wrap"><p class="blog-kicker">Blog de Antenas Rapid</p><h1>Guías de antenas y televisión</h1><p>Qué probar cuando falla la señal, qué acordar antes de una obra y qué conviene dejar anotado en una instalación comunitaria.</p></div></section><section class="wrap blog-shelf" aria-labelledby="temas"><h2 id="temas">Guías para averías, obras y comunidades</h2><ul class="blog-grid">${articles.map(g=>`<li class="blog-card">${imageURL(g)?picture(g,{small:true}):''}<div class="blog-card-content"><p class="blog-kicker">${esc(g.category)}</p><h3><a href="${blogArticleRoute(g)}">${esc(g.title)}</a></h3><p>${esc(g.summary)}</p>${g.town?`<p class="blog-card-town">${imageURL(g)?'Trabajo ilustrado: ':''}${esc(g.town.name)}</p>`:''}</div></li>`).join('')}</ul></section>`;
}
function articleBody(g){
 const watch=g.watch?`<p><a href="${esc(g.watch.url)}">${esc(g.watch.label)} →</a></p>`:'';
 const help=g.help?`<p><a href="${esc(g.help.url)}">${esc(g.help.label)} →</a></p>`:'';
 const local=g.scope==='general'?'':g.casePhoto?`<aside class="blog-case" aria-labelledby="blog-caso">${picture(g)}<div><p class="blog-kicker">Trabajo de Antenas Rapid</p><h2 id="blog-caso">${esc(g.caseTitle)}</h2><p>${esc(g.case)}</p><a href="${g.town.path}#guia-rapid">Servicio de antenas en ${esc(g.town.name)} →</a></div></aside>`:
  g.photo?`<aside class="blog-case" aria-labelledby="blog-caso"><a href="${g.town.path}#galeria">${picture(g)}</a><div><p class="blog-kicker">Trabajo de Antenas Rapid</p><h2 id="blog-caso">${esc(g.town.name)}</h2><p>${esc(g.case)}</p><a href="${g.town.path}#galeria">Ver el trabajo y la ficha de ${esc(g.town.name)} →</a></div></aside>`:
  `<section class="blog-text" aria-labelledby="blog-local"><h2 id="blog-local">Si necesitas ayuda en ${esc(g.town.name)}</h2><p>Indica si antes veías CMM, si tienes antena propia o comunitaria y si alguien más del portal ha perdido el canal.</p><p><a href="${g.town.path}">Volver a la ficha de ${esc(g.town.name)} →</a></p></section>`;
 return `<article class="wrap blog-story"><p class="blog-kicker">${esc(g.category)} · Antenas Rapid</p><h1>${esc(g.title)}</h1><p class="blog-article-intro">${esc(g.intro)}</p>${watch}${g.casePhoto?local:''}<nav class="blog-contents" aria-label="En esta guía"><strong>En esta guía</strong><ol>${g.sections.map((s,i)=>`<li><a href="#paso-${i+1}">${esc(s.title)}</a></li>`).join('')}</ol></nav>${g.sections.map((s,i)=>`<section class="blog-text" id="paso-${i+1}"><h2>${esc(s.title)}</h2>${s.paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}</section>`).join('')}${help}${g.casePhoto?'':local}<div class="blog-end"><a href="/blog/">← Todas las guías</a><a href="/#contacto">Consultar con Antenas Rapid →</a></div></article>`;
}
function writePage(root,route,html){
 const file=path.join(root,route.slice(1),'index.html');
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file,html);
}
function insertPanel(html,id,section){
 assert(faq.test(html),'No se encontró el punto de inserción '+id);
 if(html.includes('id="'+id+'"'))return html;
 return html.replace('</head>',css+'</head>').replace(faq,marker=>section+marker);
}
export function applyRapidBlog(root){
 validateBlog();
 const file=path.join(root,'index.html');
 const home=fs.readFileSync(file,'utf8');
 const h=home.match(/<header>[\s\S]*?<\/header>/)?.[0];
 assert(h,'Falta cabecera de Rapid');
 const header=sharedHeader(h);
 writePage(root,BLOG_ROUTE,layout({title:'Blog de guías de antenas y televisión | Antenas Rapid',description:'Guías de Antenas Rapid para averías de TDT, obras de cubierta y televisión comunitaria, con ejemplos de instalaciones propias.',route:BLOG_ROUTE,header,body:indexBody()}));
 for (const g of articles){
  if(g.casePhoto){
   const dest=path.join(root,ownPhotoURL(g).slice(1));
   fs.mkdirSync(path.dirname(dest),{recursive:true});
   fs.copyFileSync(ownPhotoSource(g),dest);
  }
  const route=blogArticleRoute(g);
  writePage(root,route,layout({title:g.title+' | Antenas Rapid',description:g.description,route,header,article:g,body:articleBody(g)}));
 }
 const feature='<section class="section blog-home-link" id="guias-rapid"><div class="wrap"><p class="blog-kicker">Blog de Antenas Rapid</p><h2>Guías para resolver dudas antes de tocar la instalación</h2><p>En el blog encontrarás comprobaciones de señal, consejos para coordinar una obra y pautas para comunidades.</p><a href="/blog/">Ver las guías de Rapid →</a></div></section>';
 fs.writeFileSync(file,insertPanel(linkHeader(home),'guias-rapid',feature));
 const townGroups=Map.groupBy(articles.filter(g=>g.town),g=>g.town.file);
 for(const [townFile,group] of townGroups){
  const target=path.join(root,townFile);
  const html=fs.readFileSync(target,'utf8');
  assert(html.includes('id="galeria"'),'Falta galería existente: '+townFile);
  const panel=`<aside class="wrap section blog-town-link" id="guia-rapid" aria-labelledby="titulo-guia-rapid"><div class="blog-town-box"><p class="blog-kicker">Guías de Antenas Rapid</p><h2 id="titulo-guia-rapid">Para preparar tu consulta en ${esc(group[0].town.name)}</h2>${group.map(g=>`<div><p>${esc(g.town.lead)}</p><a href="${blogArticleRoute(g)}">${esc(g.title)} →</a></div>`).join('')}</div></aside>`;
  fs.writeFileSync(target,insertPanel(html,'guia-rapid',panel));
 }
 // The gallery is built before the guides, so guide links are added here, after the destinations exist.
 const bySlug=new Map(articles.map(g=>[g.slug,g]));
 for(const photo of photos.localPhotos.filter(p=>p.nearbyNotes)){
  for(const [route,note] of Object.entries(photo.nearbyNotes)){
   if(typeof note!=='object'||!note?.guideSlug)continue;
   const target=path.join(root,route.slice(1));
   assert(fs.existsSync(target),'Falta ficha cercana: '+route);
   const html=fs.readFileSync(target,'utf8');
   const guide=bySlug.get(note.guideSlug);
   assert(guide,'Guía cercana inexistente: '+note.guideSlug);
   const tag=`data-nearby-work-note="${esc(photo.file)}" data-nearby-guide="${esc(guide.slug)}"`;
   const start=html.indexOf(tag);
   assert(start!==-1,'Falta la nota cercana: '+route);
   const end=html.indexOf('</div>',start);
   assert(end>start,'Nota cercana sin cierre: '+route);
   const href=blogArticleRoute(guide);
   if(html.slice(start,end).includes(href))continue;
   fs.writeFileSync(target,html.slice(0,end)+`<p><a href="${href}">${esc(guide.title)} →</a></p>`+html.slice(end));
  }
 }
 const mobileGuide=bySlug.get('mejorar-cobertura-movil-casa-campo-4g-5g');
 const localGuide=bySlug.get('instalacion-antenas-tdt-satelite-torreta-nates-voto');
 if(mobileGuide&&localGuide){
  const home=fs.readFileSync(file,'utf8');
  const mobileSection=/(<section class="mobile-coverage section" id="cobertura-movil">[\s\S]*?<p class="town-intro">[\s\S]*?<\/p>)/;
  const coverageText = 'Una antena exterior compatible con el router 4G/5G puede ayudar con los datos si hay señal fuera, pero no amplifica las llamadas de los móviles de la casa. Si necesitas un repetidor activo de telefonía o datos móviles, consulta primero con tu operador: le corresponde tramitar la instalación y la autorización para ponerlo en funcionamiento.';
  if(mobileSection.test(home)&&!home.includes('data-nates-mobile-guides="1"'))fs.writeFileSync(file,home.replace(mobileSection, section=>section.replace(/<p class="town-intro">[\s\S]*?<\/p>/,`<p class="town-intro">${coverageText}</p>`)+`<p data-nates-mobile-guides="1"><a href="${blogArticleRoute(mobileGuide)}">Cómo mejorar la cobertura móvil en una casa de campo →</a><br><a href="${localGuide.town.path}#galeria">Ver el trabajo de TDT, satélite y 5G en Nates (Voto) →</a></p>`));
 }
 fs.copyFileSync(new URL('../src/blog-rapid.css',import.meta.url),path.join(root,'assets/blog-rapid.css'));
 console.log('BLOG RAPID OK: '+articles.length+' guías y '+townGroups.size+' fichas enlazadas; sin entradas de terceros.');
}
