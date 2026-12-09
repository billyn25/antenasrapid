import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const sandbox={module:{exports:{}}};
runInNewContext(readFileSync(new URL('../src/rapid-central/report-pdf.js',import.meta.url),'utf8'),sandbox);
const {buildClient,buildInternal}=sandbox.module.exports;
const str=bytes=>Buffer.from(bytes).toString('latin1');
const decode=s=>Buffer.from(s,'hex').toString('latin1');
const text=pdf=>[...str(pdf).matchAll(/<([0-9a-f]+)> Tj ET/g)].map(m=>decode(m[1])).join('\n');
const fixture={start:'2026-12-03',end:'2026-12-09',coverageStart:'2026-12-09',comparisonAvailable:false,current:{visits:6,pages:12,form_open:1,form_submit:1,leads:1},days:[{date:'2026-12-08',visits:0},{date:'2026-12-09',visits:6,pages:12,form_submit:1,leads:1}],localities:[{locality:'Coslada',province:'Madrid',pages:2},{locality:'Zamudio',province:'Bizkaia',pages:1}],pages:[{path:'/',n:5}],entries:[{path:'/',n:5},{path:'/antenas-madrid/coslada',n:1}],sources:[{source:'directo',n:4},{source:'google',n:1},{source:'interno',n:1}],rows:[{phone:'PRIVATE-1234',details:'SECRET-FORM-TEXT'}]};
test('aggregate PDF available as genuine bytes with no private data',()=>{
 const out=buildClient(fixture),content=text(out),pdf=str(out);
 assert.match(pdf,/^%PDF-1\.4/);assert.match(pdf,/%%EOF\n$/);
 assert.match(content,/Medición iniciada el 09\/12\/2026/);
 assert.match(content,/Comparación no disponible/);
 assert.doesNotMatch(content,/08\/12\/2026|PRIVATE-1234|SECRET-FORM-TEXT/);
 assert.match(content,/sin origen externo atribuido/);
 assert.match(content,/no\s+dependen del permiso de estadísticas/);
 assert.match(pdf,/\/Count [1-9]/);
 const offset=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(offset,offset+4),'xref');
});
test('internal PDF preserves long contact details and accented fields on multiple pages',()=>{
 const privateReport=buildInternal({start:'2026-12-09',end:'2026-12-09',rows:[{received_at:'2026-12-09T14:00:00Z',province:'Madrid',locality:'Alcalá de Henares',phone:'+34 600 000 000',service:'tdt',channels:'La 1',timing:'Por la mañana',scope:'Toda la casa',issue:'Sin señal',details:'INICIO (texto) '+('Esto es una prueba larga con información técnico-práctica y una línea sin cortes. '.repeat(200))+' FINAL-DEL-TEXTO',path:'/antenas-madrid/alcala-de-henares'}]});
 const content=text(privateReport);
 for(const v of ['CONFIDENCIAL','Alcalá de Henares','+34 600 000 000','Por la mañana','INICIO (texto)','FINAL-DEL-TEXTO'])assert.ok(content.includes(v),v);
 assert.match(str(privateReport),/\/Count [2-9][0-9]*/);
});
test('empty and full comparable ranges are rendered correctly',()=>{
 const empty=text(buildClient({start:'2026-11-01',end:'2026-11-02',coverageStart:'2026-12-09'}));assert.match(empty,/Sin registros/);
 const long=text(buildClient({...fixture,comparisonAvailable:true,previous:{visits:3},days:Array.from({length:60},(_,i)=>({date:new Date(Date.UTC(2026,11,9+i)).toISOString().slice(0,10),visits:i}))}));
 assert.match(long,/Variación/); assert.match(long,/\+3/);assert.match(long,/Evolución diaria \(continuación\)/);
 assert.match(text(buildInternal({start:'2026-12-09',end:'2026-12-09'})),/No hay avisos/);
});
