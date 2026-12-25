import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import work from '../content/trabajos-reales.json' with {type:'json'};
import guides from '../content/blog-rapid.json' with {type:'json'};
import {renderWorkGallery} from '../scripts/real-work-gallery.mjs';
import {validateBlog} from '../scripts/blog-rapid.mjs';
test('Nates es un caso de Voto, no una ficha municipal nueva: guías y referencias próximas distintas',()=>{
 const photo=work.localPhotos.find(p=>p.locality==='Nates');
 assert.equal(photo.town,'Voto');assert.equal(photo.townPath,'/Antenas-Cantabria/voto.html');
 for(const f of [photo.file,photo.thumbnail])assert(fs.statSync('src/trabajos-reales/'+f).size>0);
 const notes=Object.entries(photo.nearbyNotes);assert.equal(notes.length,12);
 assert.equal(new Set(notes.map(([,n])=>n.text)).size,notes.length);
 for(const [route,n] of notes){assert(route.startsWith('/Antenas-Cantabria/'));assert.notEqual(route,photo.townPath);const g=guides.find(g=>g.slug===n.guideSlug);assert(g.scope==='general'||g.town.file===photo.townPath.slice(1));}
 const local=guides.find(g=>g.photo===photo.file),mobile=guides.find(g=>g.slug==='mejorar-cobertura-movil-casa-campo-4g-5g');
 assert.equal(local.town.name,'Voto');assert.equal(mobile.scope,'general');
 assert.match(local.sections.map(s=>s.paragraphs.join(' ')).join(' '),/autorización del operador/);
 assert.match(mobile.sections.map(s=>s.paragraphs.join(' ')).join(' '),/autorizar previamente/);
 assert.doesNotThrow(()=>validateBlog());
});

test('La imagen de Nates no hereda autor personal en galería ni metadatos',()=>{
 const nates=work.localPhotos.find(p=>p.locality==='Nates');
 const known=work.localPhotos.find(p=>p.technician==='Roberto Fuentes González');
 const single=renderWorkGallery({photos:[nates],town:'Voto'});
 assert(!single.includes('Roberto Fuentes González'));
 assert(single.includes(nates.file));
 const legacy=renderWorkGallery({photos:[known]});
 assert(legacy.includes('Fotografías de Roberto Fuentes González.'));
 for(const mixed of [renderWorkGallery({home:true,photos:[known,nates]}),renderWorkGallery({photos:[known],otherPhotos:[nates]})]){
  assert.equal((mixed.match(/Fotografías de Roberto Fuentes González, excepto las de Nates\./g)||[]).length,2);
  assert(mixed.includes(known.file)&&mixed.includes(nates.file));
 }
});
