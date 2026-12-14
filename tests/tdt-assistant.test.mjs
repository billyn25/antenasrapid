import {test} from 'node:test';
import assert from 'node:assert/strict';
import {questions,suggestTdt,mergeTdtSummary} from '../src/tdt-assistant.js';
import {attachTdtAssistant,assistantRoutes} from '../scripts/tdt-assistant.mjs';

test('las 48 combinaciones de TDT tienen orientación y resumen conservador',()=>{
 let n=0;
 for(const [symptom] of questions[0].options)
 for(const [scope] of questions[1].options)
 for(const [timing] of questions[2].options){
  const r=suggestTdt({symptom,scope,timing});
  assert(r.title&&r.tip&&r.url.startsWith('/')&&r.summary.length<200);
  if(scope==='vecinos')assert.match(r.url,/guia-averia-antena-colectiva/);
  else if(timing==='corriente')assert.match(r.url,/tdt-regleta/);
  n++;
 }
 assert.equal(n,48);
 assert.equal(suggestTdt({symptom:'no-válido'}),null);
});
test('el resumen no duplica, no trunca ni borra lo escrito por el cliente',()=>{
 const old='Asistente TDT: previo.',next='Asistente TDT: siguiente.';
 assert.deepEqual(mergeTdtSummary('Texto del cliente',old),{value:'Texto del cliente\n'+old,added:true});
 assert.deepEqual(mergeTdtSummary(old,old),{value:old,added:true});
 assert.deepEqual(mergeTdtSummary('Mi nota\n'+old,next,old),{value:'Mi nota\n'+next,added:true});
 const limit='x'.repeat(800);
 assert.deepEqual(mergeTdtSummary(limit,next),{value:limit,added:false});
 assert.equal(mergeTdtSummary('Mi texto editado',next,old).value,'Mi texto editado\n'+next);
});
test('solo cuatro destinos; ayuda sin JS y mismo formulario sin envío automático',()=>{
 const marker='<div class="strip"><div>Franja</div></div>';
 const form='<section id="contacto"><form data-whatsapp-form><input name="phone"></form></section>';
 const page='<html><head></head><body>'+marker+form+'</body></html>';
 const out=attachTdtAssistant(page);
 assert.equal(assistantRoutes.length,4);
 assert.match(out,/id="diagnostico-tdt"/);
 assert.ok(out.includes(form));
 assert.ok(out.includes('guia-averia-antena-colectiva'));
 assert.equal((out.match(/<form\b/g)||[]).length,1);
 assert.equal(attachTdtAssistant(out),out);
});
