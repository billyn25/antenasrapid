import test from 'node:test';
import assert from 'node:assert/strict';
import plan from '../content/rapid-tv-plan.json' with {type:'json'};
import {multiplexFor} from '../scripts/tdt-multiplex.mjs';
import {diagnose} from '../src/tv-channel-guide.js';
const index={frequencies:plan.frequencies};
const row=(id)=>[id,'','','',multiplexFor(id).area];
for(const [id,town,uhf,companion] of [
 ['lasexta','48069',38,'Antena 3 HD'],['lasexta','48057',31,'Antena 3 HD'],['antena3','33037',32,'laSexta HD'],
 ['telecinco','33037',28,'Cuatro HD'],['telecincouhd','33037',42,'Antena 3 UHD'],['antena3uhd','33037',42,'Telecinco UHD']
]){
 test(id+' en '+town,()=>{
  const result=diagnose(id,'missing',row(town),index);
  assert.equal(result.uhf,uhf);
  assert.equal(result.channel.companion,companion);
  assert.match(result.steps.at(-2),new RegExp(companion));
  if(id.endsWith('uhd'))assert.match(result.steps[0],/DVB-T2 y HEVC/);
 });
}
test('sin municipio no inventa frecuencia; tampoco con datos fuera de rango',()=>{
 assert.equal(diagnose('lasexta','breaks',null,index).uhf,null);
 assert.equal(diagnose('lasexta','breaks',row('48069'),{frequencies:{'Bizkaia Oeste':[undefined,undefined,undefined,59]}}).uhf,null);
});
test('un fallo en una tele se trata distinto de una pérdida intermitente',()=>{
 assert.match(diagnose('lasexta','other',null,index).steps[1],/si sigue al televisor/);
 assert.match(diagnose('lasexta','breaks',null,index).steps[1],/No borres la lista/);
});
test('un canal y síntoma fuera del piloto no generan diagnóstico',()=>{
 assert.equal(diagnose('constructor','missing',null,index),null);
 assert.equal(diagnose('lasexta','fantasia',null,index),null);
});
