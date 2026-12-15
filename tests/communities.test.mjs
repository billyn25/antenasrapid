import test from 'node:test';
import assert from 'node:assert/strict';
import {renderCommunityPage,linkCommunityService} from '../scripts/communities.mjs';

test('La página de comunidades conserva casos, estados y destinos reales',()=>{
 const html=renderCommunityPage('<header><a href="#porteros-videoporteros">Porteros</a><a href="#cobertura-movil">Cobertura</a><a href="#contacto">Contacto</a></header>');
 assert.equal((html.match(/<h1>/g)||[]).length,1);
 assert.match(html,/href="\/#porteros-videoporteros"/);
 assert.match(html,/href="\/#cobertura-movil"/);
 assert.match(html,/valoracion-videoportero-getxo/);
 assert.match(html,/Valoración para sustituir/);
 assert.match(html,/cambio-a-videoportero-llodio-antes/);
 assert.match(html,/cambio-a-videoportero-llodio-despues/);
 assert.match(html,/torrejon-de-ardoz\.html#galeria/);
 assert.match(html,/href="\/Antenas-Madrid\/madrid\.html#comunidades"/);
 for(const id of ['amplificacion','porteros','videoporteros','accesos','mantenimiento']){
  assert(html.includes(`data-contact-service="${id}"`));
  assert(html.includes(`<option value="${id}">`));
 }
 for(const match of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>JSON.parse(match[1]));
});
test('El enlace local es único y mantiene el contenido de la ficha',()=>{
 const original='<main><h1>Antenista en Bilbao</h1><section id="porteros-videoporteros"><h2>Porteros</h2><p class="section-lead">Texto existente</p><article>Detalle del servicio</article></section></main>';
 const once=linkCommunityService(original);
 assert.equal(linkCommunityService(once),once);
 assert.match(once,/<h1>Antenista en Bilbao<\/h1>/);
 assert.match(once,/<article>Detalle del servicio<\/article>/);
 assert.equal((once.match(/href="\/comunidades-de-vecinos\/"/g)||[]).length,1);
});

test('Las guías de entrega y llaveros enlazan trabajos existentes sin alterar el formulario',()=>{
 const html=renderCommunityPage('<header><a href="#contacto">Contacto</a></header>');
 for(const id of ['guia-comprobar-reparacion-tdt','guia-llavero-perdido']){
  assert.equal((html.match(new RegExp(`id="${id}"`,'g'))||[]).length,1);
 }
 const tdt=html.match(/<article class="community-guide" id="guia-comprobar-reparacion-tdt">[\s\S]*?<\/article>/)?.[0];
 assert.match(tdt,/\/Antenas-Toledo\/ocana\.html#galeria/);
 assert.match(tdt,/\/Antenas-Bizkaia\/bilbao\.html#galeria/);
 assert.match(tdt,/equipo anterior, no el nuevo/);
 assert.equal((tdt.match(/loading="lazy"/g)||[]).length,2);
 assert.match(tdt,/central-televes-avant-12-ocana-mini\.webp/);
 assert.match(tdt,/cabecera-tdt-residencia-gazteluondo-rekalde-mini\.webp/);
 const llaveros=html.match(/<article class="community-guide" id="guia-llavero-perdido">[\s\S]*?<\/article>/)?.[0];
 assert.match(llaveros,/entregar otro no anula el anterior/);
 assert.match(llaveros,/control-accesos-llaveros-torrejon-de-ardoz-mini\.webp/);
 assert.doesNotMatch(html,/Qué hacer si se pierde un llavero del portal/);
 assert(html.indexOf('id="diagnostico-comunidad"') < html.indexOf('id="galeria"'));
 assert(html.indexOf('id="galeria"') < html.indexOf('id="servicios-comunidades"'));
 const llodio=html.match(/<article class="community-guide" id="guia-reparar-renovar-portero">[\s\S]*?<\/article>/)?.[0];
 assert.match(llodio,/cambio-a-videoportero-llodio-antes-mini\.webp/);
 assert.match(llodio,/cambio-a-videoportero-llodio-despues-mini\.webp/);
 assert.match(llaveros,/\/Antenas-Madrid\/torrejon-de-ardoz\.html#galeria/);
 assert.equal((html.match(/id="contacto"/g)||[]).length,1);
});
