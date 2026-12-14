import test from 'node:test';
import assert from 'node:assert/strict';
import {renderMunicipalLocalTv,renderProvincialLocalTv} from '../scripts/castilla-tv-local.mjs';
import {renderMultiplex} from '../scripts/tdt-multiplex.mjs';

test('Guadalajara distingue el múltiple autonómico, capital y Azuqueca',()=>{
 const html=renderProvincialLocalTv('guadalajara');
 assert.match(html,/CMM<\/h3><p[^>]*>UHF 28 · 530 MHz/);
 assert.match(html,/TDT local de Guadalajara<\/h3><p[^>]*>UHF 23 · 490 MHz/);
 assert.match(html,/GuadaTV anuncia el canal 25 para la capital/);
 assert.match(html,/las referencias no coinciden/);
 assert.match(html,/GuadaTV Media en Azuqueca<\/h3><p[^>]*>UHF 30 · 546 MHz/);
 assert.match(html,/azuqueca-de-henares\.html#tdt-local/);
 assert.doesNotMatch(html,/UHF 25|UHF 27/);
});

test('Toledo acota emisoras locales por señal y mantiene el trabajo real',()=>{
 const html=renderProvincialLocalTv('toledo');
 assert.match(html,/CMM<\/h3><p[^>]*>UHF 23 · 490 MHz/);
 assert.match(html,/TeleToledo y Canal Diocesano<\/h3><p[^>]*>UHF 27 · 522 MHz/);
 assert.match(html,/TeleToledo en Illescas y Ontígola<\/h3><p[^>]*>UHF 44 · 658 MHz/);
 assert.match(html,/TeleToledo en Torrijos<\/h3><p[^>]*>UHF 42 · 642 MHz/);
 assert.match(renderMunicipalLocalTv('45121'),/href="#galeria"/);
 assert.doesNotMatch(renderMunicipalLocalTv('45165'),/UHF \d+/);
});

test('Las notas son distintas y no alteran la guía general fuera de la selección',()=>{
 const codes=['19130','19046','19058','19171','45168','45081','45121','45165','45173'];
 assert.equal(new Set(codes.map(renderMunicipalLocalTv)).size,codes.length);
 for(const code of ['48020','28079','09001','19001'])assert.equal(renderMunicipalLocalTv(code),'');
 assert.equal(renderProvincialLocalTv('madrid'),'');
 const html=renderMultiplex({municipioId:'45168',name:'Toledo',province:'Toledo'});
 assert.match(html,/id="sintonizar-tdt"/);
 assert.match(html,/id="tdt-local"/);
 assert.match(html,/guia-resintonizar-tdt/);
});

test('El mapa estatal y autonómico no se presenta como buscador de TV local',()=>{
 for(const area of ['guadalajara','toledo']){
  const html=renderProvincialLocalTv(area);
  assert.match(html,/Cobertura orientativa por código postal \(TDT estatal y autonómica\)/);
  assert.match(html,/https:\/\/digital\.gob\.es\/content\/dam\/[^"]+demarcacionestdcastillalamancha\.pdf/);
  assert.doesNotMatch(html,/Consulta por domicilio|avance\.digital\.gob\.es/);
 }
});
