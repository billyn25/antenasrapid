import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import guides from '../content/blog-rapid.json' with {type:'json'};
import work from '../content/trabajos-reales.json' with {type:'json'};
import {applyRapidBlog,blogRoutes,validateBlog} from '../scripts/blog-rapid.mjs';

test('catálogo original: rutas únicas y fotos atribuidas al trabajo correcto',()=>{
 assert.doesNotThrow(()=>validateBlog());
 assert.deepEqual(blogRoutes,['/blog/',...guides.map(g=>'/blog/'+g.slug+'/')]);
 assert.throws(()=>validateBlog([guides[0],guides[0]]),/repetidas/);
 const work=guides.filter(g=>g.photo);
 assert.throws(()=>validateBlog([{...work[0],photo:work[1].photo}]),/no atribuida/);
 const stream=guides.find(g=>g.watch&&g.town);
 assert.throws(()=>validateBlog([{...stream,watch:{...stream.watch,url:'https://example.com'}}]),/no autorizado/);
});

test('guía general: sin ficha ni foto; los enlaces de directo se autorizan por destino exacto',()=>{
 const guide=guides.find(g=>g.scope==='general'&&g.watch);
 assert.ok(guide);
 const {watch,...withoutWatch}=guide;
 assert.doesNotThrow(()=>validateBlog([withoutWatch]));
 assert.throws(()=>validateBlog([{...guide,town:guides.find(g=>g.town).town}]),/sin ficha/);
 assert.throws(()=>validateBlog([{...guide,photo:'inventada.webp'}]),/sin ficha/);
 assert.throws(()=>validateBlog([{...guide,watch:{...watch,url:'https://www.canalsur.es/otra-pagina/'}}]),/no autorizado/);
 assert.throws(()=>validateBlog([{...guide,watch:{...watch,url:'https://www.canalsur.es.example.org/television/directo-television/'}}]),/no autorizado/);
});

test('publicación: enlaces específicos, misma ficha y mismo formulario, sin distribución automática',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'rapid-blog-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const write=(file,html)=>{const target=path.join(root,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,html);};
 const read=file=>fs.readFileSync(path.join(root,file),'utf8');
 fs.mkdirSync(path.join(root,'assets'));
 const form='<form id="contacto"><input name="telefono"></form>';
 const fiche='<html><head><title>Ficha existente</title></head><body><main><h1>Antenas</h1><section id="galeria"></section><section id="preguntas"></section>'+form+'</main></body></html>';
 const header='<header><nav id="primary-nav"><a href="#servicios">Antenas</a><a href="#contacto">Contacto</a></nav><div class="contact-top"><a href="tel:+34641589394">Llamar</a></div></header>';
 write('index.html',fiche.replace('<main>',header+'<main>'));
 for(const g of guides)if(g.town)write(g.town.file,fiche);
 const related=new Map();
 for(const photo of work.localPhotos.filter(p=>p.nearbyNotes)){
  for(const [route,note] of Object.entries(photo.nearbyNotes)){
   if(typeof note!=='object'||!note?.guideSlug)continue;
   const file=route.slice(1);
   const html=fs.existsSync(path.join(root,file))?read(file):fiche;
   write(file,html.replace('</main>',`<div data-nearby-work-note="${photo.file}" data-nearby-guide="${note.guideSlug}"><p>Nota contextual</p></div></main>`));
   related.set(file,note.guideSlug);
  }
 }
 write('Antenas-Burgos/lerma.html',fiche);
 applyRapidBlog(root);
 const catalogue=read('blog/index.html');
 for(const id of ['buscar-canal','averia-senal','obra-comunidad','cobertura-movil']){assert.ok(catalogue.includes('href="#'+id+'"'));assert.ok(catalogue.includes('id="'+id+'"'));}
 assert.match(catalogue,/<h1>Guías de antenas y televisión<\/h1>/);
 assert.match(catalogue,/<a href="\/#servicios">/);
 assert.doesNotMatch(catalogue.split("<footer")[0],/href="tel:/);
 assert.match(catalogue.split("<footer")[1],/614 78 99 45/);
 assert.match(catalogue.split("<footer")[1],/641 589 394/);
 assert.match(read('index.html'),/id="guias-rapid"/);
 assert.equal(read('Antenas-Burgos/lerma.html'),fiche);
 for(const g of guides){
  const route='/blog/'+g.slug+'/';
  const article=read(route.slice(1)+'index.html');
  assert.equal(catalogue.split('href="'+route+'"').length,2);
  if(g.town){
   const town=read(g.town.file);
   assert.ok(town.includes('href="'+route+'"')&&town.includes(form));
   assert.ok(!town.includes(g.intro));
   assert.ok(article.includes('href="'+g.town.path+(g.casePhoto?'#guia-rapid':g.photo?'#galeria':'')+'"'));
  }else{
   const editorial=article.split('<article')[1];
   assert.doesNotMatch(editorial,/blog-case|blog-local/);
   if(!g.directos) assert.doesNotMatch(editorial,/Alcalá|CMM/);
   assert.ok(editorial.includes('href="/#contacto"'));
   assert.equal(read('index.html').includes('href="'+route+'"'),Boolean(g.directos));
   for(const local of guides.filter(g=>g.town)) assert.equal(read(local.town.file).includes(route),related.get(local.town.file)===g.slug);
  }
  if(g.casePhoto){
   assert.ok(article.includes('/assets/blog-fotos/'+g.casePhoto.file));
   assert.ok(read('assets/blog-fotos/'+g.casePhoto.file).startsWith('RIFF'));
   assert.ok(catalogue.includes('/assets/blog-fotos/'+g.casePhoto.file));
   assert.throws(()=>validateBlog([{...g,casePhoto:{...g.casePhoto,file:'../privado.webp'}}]),/sin atribución/);
  }
  if(g.help){
   assert.ok(article.includes('href="'+g.help.url+'"'));
   assert.throws(()=>validateBlog([{...g,help:{...g.help,url:'https://example.com'}}]),/no autorizado/);
  }
  if(g.directos){
   assert.equal(g.directos.length,4);
   for(const d of g.directos)assert.ok(article.includes('href="'+d.url+'"'));
   assert.throws(()=>validateBlog([{...g,directos:g.directos.map((d,i)=>i===0?{...d,url:'https://example.com/'}:d)}]),/no autorizado/);
   assert.throws(()=>validateBlog([{...g,directos:[...g.directos.slice(0,3),g.directos[0]]}]),/no autorizado/);
   for(const slug of ['ver-castilla-la-mancha-tv-alcala-de-henares','sintonizar-canal-sur-andalucia-astra']){
    assert.ok(article.includes('href="/blog/'+slug+'/"'));
    assert.ok(read('blog/'+slug+'/index.html').includes('href="'+route+'"'));
   }
  }
  if(g.watch){
   assert.ok(article.includes('href="'+g.watch.url+'"'));
   assert.doesNotMatch(article,/<img[^>]+\/galeria\/|"image":|Trabajo de Antenas Rapid/);
  }
  assert.ok(article.includes('href="https://www.antenasrapid.com'+route+'"'));
  for(const reference of g.sources)assert.ok(!article.includes(reference.url));
  assert.equal((article.match(/<h1>/g)||[]).length,1);
 }
 applyRapidBlog(root);
 for(const [file,slug] of related)assert.equal(read(file).split('href="/blog/'+slug+'/"').length,2);
 assert.equal((read('index.html').match(/id="guias-rapid"/g)||[]).length,1);
});
