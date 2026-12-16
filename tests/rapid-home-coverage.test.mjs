import test from 'node:test';
import assert from 'node:assert/strict';
import {improveRapidHomeCoverage} from '../scripts/rapid-home-coverage.mjs';

const contact = '<a class="hero-contact-link" href="#contacto">Preparar mi consulta</a>';
const finder = '<form class="town-finder" data-town-finder role="search"><input id="global-town-search"><noscript><p>Selecciona una provincia en el listado inferior para consultar sus municipios.</p></noscript></form>';
const html = '<head><link rel="canonical" href="https://www.antenasrapid.com/"></head><main><section class="hero"><div><div><h1>Antenistas en tu pueblo</h1>' + contact + '</div><aside>Servicios</aside></div></section>\n<div class="strip">Tipos de obra</div><section id="zonas">' + finder + '<div class="province-grid">Provincias</div></section><section class="wrap rapid-tdt" id="diagnostico-tdt" data-tdt-assistant><details><summary>Asistente de TDT</summary><p>Consejo TDT.</p></details></section><a href="/blog/">Todas las guías</a></main>';

test('sube un único buscador, conserva enlaces y publica solo ayudas y zonas concretas', () => {
  const out = improveRapidHomeCoverage(html);
  assert.equal((out.match(/data-town-finder/g)||[]).length,1);
  assert.ok(out.indexOf('global-town-search') < out.indexOf('id="zonas"'));
  for(const s of [contact,'<h1>Antenistas en tu pueblo</h1>','href="https://www.antenasrapid.com/"','href="/blog/"','href="#zonas"','San Sebastián de los Reyes','Salimos de Bilbao','/antenas-bizkaia/bilbao#galeria','/antenas-toledo/ocana#galeria','/blog/tdt-se-corta-cuando-llueve/','Provincias','Consejo TDT.']) assert.ok(out.includes(s),s);
  assert.equal(improveRapidHomeCoverage(out),out);
});

test('falla sin tocar el HTML si el buscador ya está duplicado', () => {
  assert.throws(() => improveRapidHomeCoverage(html + finder), /buscador único/);
});
