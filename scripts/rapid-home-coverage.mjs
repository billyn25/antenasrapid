import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const marker = 'data-rapid-home-coverage';
const rainLink = '/blog/tdt-se-corta-cuando-llueve/';
const formPattern = /<form class="town-finder" data-town-finder\b[\s\S]*?<\/form>/g;
const heroAction = /<a class="hero-contact-link" href="#contacto">[\s\S]*?<\/a>/g;
const helpPattern = /<section class="wrap rapid-tdt" id="diagnostico-tdt"[^>]*>[\s\S]*?<\/section>/g;
const coverage = `<section class="section rapid-home-coverage" aria-labelledby="rapid-coverage-title" ${marker}><div class="wrap">
  <h2 id="rapid-coverage-title">Desde dónde atendemos tu aviso</h2>
  <div class="rapid-coverage-grid">
    <article><h3>Norte y Castilla y León</h3><p>Salimos de Bilbao. Indícanos el pueblo y si la antena es individual o de la comunidad.</p><a href="/antenas-bizkaia/bilbao#galeria">Rekalde, Bilbao: cambio de central de televisión en una residencia <span aria-hidden="true">→</span></a></article>
    <article><h3>Madrid, Toledo y Guadalajara</h3><p>Salimos de San Sebastián de los Reyes. Confirma la localidad para concretar la visita.</p><a href="/antenas-toledo/ocana#galeria">Ocaña, Toledo: central programable para repartir la señal de TDT <span aria-hidden="true">→</span></a></article>
  </div>
</div></section>`;
const style = `<style id="rapid-home-coverage-style">
.hero-copy .town-finder{margin:18px 0 0;padding:14px 16px;color:var(--ink);box-shadow:none}
.hero-copy .town-finder label{font-size:.95rem;margin-bottom:8px}
.hero-copy .town-finder .btn{min-height:48px;color:#fff}
.hero-copy .town-finder [role="status"]{font-size:.82rem;margin:8px 0 0;color:var(--muted)}
.hero-copy .town-finder a{color:var(--ink);text-decoration:underline;text-underline-offset:3px}
.hero-copy .rapid-home-zone-line{font-size:.88rem;color:#ede9ec;margin:12px 0 0}
.hero-copy .rapid-home-zone-line a{color:inherit;text-decoration:underline;text-underline-offset:3px}
.rapid-home-coverage.section{padding-block:clamp(28px,4vw,48px)}
.rapid-home-coverage h2{margin-bottom:20px}
.rapid-coverage-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.rapid-coverage-grid article{padding:18px 20px;border:1px solid var(--line);border-left:3px solid var(--brand);border-radius:8px;background:#fff}
.rapid-coverage-grid h3{margin:0 0 8px;font-size:1.15rem;line-height:1.25}
.rapid-coverage-grid p{margin:0 0 10px}
.rapid-home-rain-link{margin:12px 0 0}.rapid-coverage-grid a,.rapid-home-rain-link a{text-decoration:underline;text-underline-offset:3px}
@media(max-width:640px){.rapid-coverage-grid{grid-template-columns:1fr}}
@media(max-width:480px){.hero-copy .town-finder-controls{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}.hero-copy .town-finder .btn{padding-inline:13px}}
@media(max-width:345px){.hero-copy .town-finder-controls{grid-template-columns:1fr}}
</style>`;

function unique(html, pattern, label) {
  const values = [...html.matchAll(pattern)];
  assert.equal(values.length, 1, 'Portada Rapid: ' + label);
  return values[0][0];
}

export function improveRapidHomeCoverage(html) {
  if (html.includes(marker)) return html;
  const form = unique(html, formPattern, 'buscador único');
  const action = unique(html, heroAction, 'acción principal única');
  const help = unique(html, helpPattern, 'ayuda TDT única');
  const heroEnd = unique(html, /<\/aside><\/div><\/section>\s*<div class="strip">/g, 'cierre del bloque principal');
  assert.equal(html.split('</head>').length, 2);
  const primary = form
    .replace('Selecciona una provincia en el listado inferior para consultar sus municipios.', 'Consulta <a href="#zonas">la lista de provincias</a> para encontrar tu localidad.');
  return html.replace(form, '')
    .replace(action, () => action + '<p class="rapid-home-zone-line"><a href="#rapid-coverage-title">Desde Bilbao y San Sebastián de los Reyes: ver zonas de atención</a></p>' + primary)
    .replace(heroEnd, () => heroEnd.replace('<div class="strip">', coverage + '<div class="strip">'))
    .replace(help, () => help.replace('</section>', '<p class="rapid-home-rain-link"><a href="' + rainLink + '">¿Se corta la TDT cuando llueve? Qué comprobar desde casa <span aria-hidden="true">→</span></a></p></section>'))
    .replace('</head>', style + '</head>');
}

export function applyRapidHomeCoverage(root) {
  const file = path.join(root, 'index.html');
  const before = fs.readFileSync(file, 'utf8');
  const after = improveRapidHomeCoverage(before);
  if (after !== before) fs.writeFileSync(file, after);
}
