import fs from 'node:fs';import assert from 'node:assert/strict';
const {JSDOM}=await import(process.env.RAPID_JSDOM_MODULE||'jsdom');
const w=new JSDOM(fs.readFileSync('src/rapid-central/index.html','utf8'),{runScripts:'outside-only',url:'https://www.antenasrapid.com/central-avisos/'}).window;
const d=w.document,$=id=>d.getElementById(id);w.confirm=()=>true;
w.eval(fs.readFileSync('src/rapid-central/settlements.js','utf8'));w.RapidSettlements.mount();
let paid=0, batch=null, role='admin',calls=[];
const api=async(action,p)=>{
 calls.push(action);if(action==='settlement_data')return{technicians:[{id:'t',name:'Prueba'}],summaries:[{technician_id:'t',technician:'Prueba',month_commission:3000,month_paid:paid,previous_pending:0,pending:3000-paid,adjustment:0}],jobs:[{id:'j',number:1,locality:'Pueblo',technician_id:'t',completed_at:'2026-12-11T12:00:00Z',labor_cents:10000,commission:3000,paid,pending:3000-paid,adjustment:0,band:'month'}],batches:batch?[batch]:[]};
 if(action==='settlement_pay'){assert.equal(role,'admin');assert.equal(p.amount_cents,1200);assert.equal(p.expected_pending,3000);assert.equal(p.technician_id,'t');paid=1200;batch={id:p.id,technician_id:'t',technician:'Prueba',amount_cents:1200,payment_date:p.payment_date,allocations:[{number:1,amount_cents:1200}]};return{};}
 if(action==='settlement_void'){assert.equal(role,'admin');paid=0;batch.voided_at='2026-12-11';return{};}throw Error(action);};
w.RapidSettlements.start(role,api);await w.RapidSettlements.load();assert.match($('settlement-body').textContent,/30,00/);
[...d.querySelectorAll('button')].find(b=>b.textContent==='Ver liquidación').click();assert.match(d.querySelector('.settlement-job').textContent,/Pendiente/);
d.querySelector('[name=amount]').value='12,00';d.querySelector('.settlement-pay-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,10));assert.equal(paid,1200);assert.match(d.querySelector('.settlement-job').textContent,/Parcial/);assert.match($('settlement-body').textContent,/18,00/);assert.match(d.querySelector('.settlement-receipt').textContent,/12,00/);
w.RapidSettlements.clear();role='technician';calls=[];w.RapidSettlements.start(role,api);await w.RapidSettlements.load();assert.deepEqual(calls,['settlement_data']);assert.equal($('settlement-tech-label').hidden,true);assert.match(d.querySelector('.settlement-job').textContent,/Parcial/);assert.equal(d.querySelector('.settlement-pay'),null);assert.ok(![...d.querySelectorAll('.settlement-receipt button')].length);
w.RapidSettlements.clear();assert.equal($('settlement-body').textContent,'');assert.equal($('settlement-tech').children.length,0);
role='admin';w.RapidSettlements.start(role,api);await w.RapidSettlements.load();[...d.querySelectorAll('button')].find(b=>b.textContent==='Anular').click();await new Promise(r=>setTimeout(r,10));assert.equal(paid,0);assert.match(d.querySelector('.settlement-receipt').textContent,/Anulado/);
console.log('OK UI: monthly overview, admin partial payment, technician read-only status and receipt, logout clear, correction.');w.close();
