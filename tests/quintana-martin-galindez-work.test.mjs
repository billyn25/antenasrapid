import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {work,geographicWorkExamples,renderWorkGallery} from '../scripts/real-work-gallery.mjs';
import snapshot from '../content/municipal-context.json' with {type:'json'};
test('Quintana Martín Galíndez case uses the real municipality and identifies the locality',()=>{
 const p=work.localPhotos.find(x=>x.locality==='Quintana Martín Galíndez');
 assert(p);assert.equal(p.town,'Valle de Tobalina');
 assert.match(p.caption,/Rover y previo de mástil/);
 for(const f of [p.file,p.thumbnail])assert(fs.statSync('src/trabajos-reales/'+f).size>0);
 const manifest=Object.entries(snapshot.municipalities).filter(([id])=>id.startsWith('09')).map(([id,rec])=>({municipioId:id,path:rec[0]===p.town?p.townPath:'/Antenas-Burgos/'+id+'.html'}));
 const nearby=geographicWorkExamples(manifest,p,20);
 assert(nearby.length>=20);assert(nearby.every(x=>x.km<=20&&x.source!==p.townPath));
 assert.match(renderWorkGallery({town:p.town,photos:[p],route:p.townPath}),/Quintana Martín Galíndez/);
});
