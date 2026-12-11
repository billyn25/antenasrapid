import test from 'node:test';
import assert from 'node:assert/strict';
import {centralCases} from '../scripts/central-local-quality.mjs';
import {localCase,diversifyPage} from '../scripts/technical-services.mjs';
import {contextBlock,municipality} from '../scripts/municipal-context.mjs';
import {renderPage,pages} from '../scripts/build.mjs';
test('23 existing central destinations each have an independently written case and question',()=>{
 const records=Object.entries(centralCases);
 assert.equal(records.length,23);
 assert.equal(records.filter(([key])=>key.startsWith('/Antenas-Toledo/')).length,13);
 assert.equal(records.filter(([key])=>key.startsWith('/Antenas-Guadalajara/')).length,10);
 for(const field of ['title','intro','question','answer'])assert.equal(new Set(records.map(([,x])=>x[field])).size,23);
 for(const [key,x] of records){
  assert.match(key,/^\/Antenas-(Toledo|Guadalajara)\/[a-z0-9-]+\.html$/);
  assert.equal(x.steps.length,3);
  const h=localCase('Localidad',key);
  assert.equal((h.match(/class="technical-case"/g)||[]).length,1);
  assert.ok(h.includes(x.title) && h.includes('data-central-local-case'));
  assert.ok(h.includes(x.intro));
  if(x.href)assert.ok(h.includes(x.href));
  const original=renderPage(pages.find(p=>p.type==='town'));
  const page=diversifyPage(original,'Localidad',key);
  assert.ok(page.includes(x.question)&&page.includes(x.answer));
  assert.equal((page.match(/id="preguntas"/g)||[]).length,1);
 }
 assert.ok(!localCase('Bilbao','/Antenas-Bizkaia/bilbao.html').includes('data-central-local-case'));
});
test('capital examples link to their own confirmed gallery and do not repeat its photograph',()=>{
 for(const [id,province,slug] of [['45168','Toledo','toledo'],['19130','Guadalajara','guadalajara']]){
  const p=municipality({name:province,province,municipioId:id,path:`/Antenas-${province}/${slug}.html`});
  const h=contextBlock(p);
  assert.ok(h.includes('Trabajo real en esta localidad'));
  assert.ok(h.includes(p.path+'#galeria'));
  assert.ok(!h.includes('Ejemplo de un trabajo en otra localidad'));
  assert.ok(!h.includes('<img'));
 }
});
