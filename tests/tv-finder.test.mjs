import {test} from 'node:test';
import assert from 'node:assert/strict';
import plan from '../content/rapid-tv-plan.json' with {type:'json'};
import stations from '../content/rapid-tv-stations.json' with {type:'json'};

import {matchTowns,mhz,normalize} from '../src/tv-finder.js';

test('municipal search handles accents, official names, aliases in URLs and homonyms',()=>{
 const rows=[['45121','Ocaña','Toledo','/antenas-toledo/ocana'],['20069','Donostia/San Sebastián','Gipuzkoa','/antenas-guipuzcoa/donostia-san-sebastian'],['1','Aranguren','Navarra','/antenas-navarra/aranguren'],['2','Aranguren','Bizkaia','/antenas-bizkaia/aranguren']];
 assert.equal(normalize('OCAÑA'),'ocana');assert.equal(matchTowns(rows,'ocana')[0][0],'45121');
 assert.equal(matchTowns(rows,'san sebastian')[0][0],'20069');
 assert.equal(matchTowns(rows,'aranguren').length,2);
 assert.equal(matchTowns(rows,'aranguren','Bizkaia')[0][0],'2');
 assert.deepEqual(matchTowns(rows,'oca','Madrid'),[]);
 assert.equal(mhz(21),474);assert.equal(mhz(44),658);assert.equal(mhz(48),690);
});
test('local allocations are not conflated with broadcaster data',()=>{
 assert.equal(Object.keys(plan.demarcations).length,77);
 assert.equal(new Set(Object.values(plan.demarcations).flatMap(d=>d.municipalities)).size,552);
 assert.equal(plan.demarcations.TL02GU.uhf,23);
 assert.equal(stations.byTown['19130'][0][1],25);
 assert.equal(stations.byTown['19046'][0][1],30);
 assert.equal(stations.byTown['45121'][0][1],44);
 assert.equal(plan.demarcations.TL05TO.uhf,27);
 assert.equal(plan.demarcations.TL06TO.uhf,42);
 assert.equal(plan.demarcations.TL04TO.uhf,46);
 assert.equal(stations.byTown['45165'][0][1],48);
 assert.equal(plan.demarcations.TL03BI.uhf,23);
 assert.ok(plan.demarcations.TL02SS.municipalities.includes('48034'));
 assert.ok(plan.demarcations.TL03SS.municipalities.includes('01003'));
 assert.deepEqual(plan.frequencies.Madrid,[33,41,32,34,25,26,22,38]); // Verified data, not a town-by-province guess.
});
