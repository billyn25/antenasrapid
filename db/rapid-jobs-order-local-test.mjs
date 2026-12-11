import fs from 'node:fs';import assert from 'node:assert/strict';
const {JSDOM}=await import(process.env.RAPID_JSDOM_MODULE||'jsdom');
const w=new JSDOM(fs.readFileSync('src/rapid-central/index.html','utf8'),{runScripts:'outside-only',url:'https://www.antenasrapid.com/central-avisos/'}).window;
const d=w.document,$=id=>d.getElementById(id);
w.eval(fs.readFileSync('src/rapid-central/jobs.js','utf8'));w.RapidJobs.mount();
const base={service:'Antena',locality:'Municipio de prueba',customer:'Cliente ficticio',phone:'600000000',state:'pendiente',priority:'normal',client_total_cents:0,tech_total_cents:0};
const rows=[
{...base,id:'a',number:1,created_at:'2026-12-10T22:50:00Z',updated_at:'2026-12-12T12:00:00Z'},
{...base,id:'b',number:2,created_at:'2026-12-10T23:10:00Z',updated_at:'2026-12-10T23:10:00Z'},
{...base,id:'c',number:3,created_at:'2026-12-11T12:00:00Z',updated_at:'2026-12-11T12:00:00Z'},
{...base,id:'d',number:4,created_at:'2026-12-11T12:00:00Z',updated_at:'2026-12-11T12:00:00Z'},
];
await w.RapidJobs.start('admin',async()=>({jobs:rows,technicians:[]}));
const order=()=>[...$('jobs-list').querySelectorAll('.job-number')].map(n=>n.textContent);
assert.equal($('jobs-sort').value,'newest');assert.deepEqual(order(),['R-00004','R-00003','R-00002','R-00001']);
assert.equal(d.querySelectorAll('.job-day-heading').length,2);
assert.match(d.querySelector('.job-day-heading').textContent,/11 de diciembre de 2026.*3 avisos/);
assert.equal([...d.querySelectorAll('.job-arrival-time')][2].textContent,'Entrada 00:10');
rows[0].updated_at='2026-12-15T13:00:00Z';await w.RapidJobs.refresh();assert.equal(order()[0],'R-00004');
const sort=value=>{$('jobs-sort').value=value;$('jobs-sort').dispatchEvent(new w.Event('change'));};
sort('oldest');assert.deepEqual(order(),['R-00001','R-00002','R-00003','R-00004']);sort('recent');assert.equal(order()[0],'R-00001');assert.equal(d.querySelectorAll('.job-day-heading').length,0);
$('jobs-reset').click();assert.equal($('jobs-sort').value,'newest');assert.equal(order()[0],'R-00004');
console.log('OK: fixed arrival order, date groups in Madrid timezone, midnight, tie by number and other sorts.');w.close();
