import {test} from 'node:test';
import assert from 'node:assert/strict';
import {questions,assessment,mergeCommunitySummary} from '../src/community-assistant.js';
import {assistantAssets,renderCommunityAssistant} from '../scripts/community-assistant.mjs';

test('all 80 combinations give a scoped check, optional details and an existing guide',()=>{
 let count=0;
 for(const a of Object.keys(questions[0].options))for(const b of Object.keys(questions[1].options))for(const c of Object.keys(questions[2].options)){
  const r=assessment([a,b,c],'La 1\nPlanta 3');
  assert.match(r.summary,/Antena colectiva:.*La 1 Planta 3$/u);
  assert.match(r.guide,/^#guia-/);assert.ok(r.advice&&r.extra);count++;
 }
 assert.equal(count,80);
 assert.match(assessment(['portales','canales','ratos']).advice,/administrador/);
 assert.match(assessment(['toma','todos','duda']).extra,/HDMI/);
 assert.equal(assessment(['constructor','todos','duda']),null);
});
test('handoff preserves edits, is idempotent and never truncates an existing draft',()=>{
 assert.equal(mergeCommunitySummary('Mi nota','Resumen'),'Mi nota\nResumen');
 assert.equal(mergeCommunitySummary('Mi nota\nResumen','Resumen'),'Mi nota\nResumen');
 assert.equal(mergeCommunitySummary('Mi nota\nAnterior','Resumen','Anterior'),'Mi nota\nResumen');
 assert.equal(mergeCommunitySummary('Mi nota editada','Resumen','Anterior'),'Mi nota editada\nResumen');
 assert.equal(mergeCommunitySummary('x'.repeat(800),'Resumen'),null);
});
test('enhancement has fallback and never includes a second submission form',()=>{
 assert.match(assistantAssets,/type="module"/);
 assert.match(renderCommunityAssistant(),/data-rc-fallback/);
 assert.match(renderCommunityAssistant(),/data-rc-widget hidden/);
 assert.doesNotMatch(renderCommunityAssistant(),/<form|type="submit"/);
});
