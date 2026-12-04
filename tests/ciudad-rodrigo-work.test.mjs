import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {work,geographicWorkExamples,renderWorkGallery} from '../scripts/real-work-gallery.mjs';
import snapshot from '../content/municipal-context.json' with {type:'json'};
test('Ciudad Rodrigo has an original photograph, verified locality, and nearby case labels',()=>{
 const p=work.localPhotos.find(p=>p.town==='Ciudad Rodrigo');assert(p);
 assert.match(p.caption,/previo de mástil y la fuente de alimentación/);
 for(const f of [p.file,p.thumbnail])assert(fs.statSync('src/trabajos-reales/'+f).size>0);
 const manifest=Object.entries(snapshot.municipalities).filter(([id])=>id.startsWith('37')).map(([id,rec])=>({municipioId:id,path:rec[0]==='Ciudad Rodrigo'?p.townPath:'/Antenas-Salamanca/'+id+'.html'}));
 const near=geographicWorkExamples(manifest,p,20);assert.equal(near.length,22);assert(near.every(x=>x.km>0&&x.km<=20&&x.source!==p.townPath));
 const gallery=renderWorkGallery({town:p.town,photos:[p],route:p.townPath});assert.match(gallery,/Ciudad Rodrigo/);assert.match(gallery,/renovacion-antena-previo-fuente-ciudad-rodrigo/);
});
