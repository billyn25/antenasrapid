import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

export const assistantId='diagnostico-tdt';
export const assistantRoutes=[
 'index.html',
 'Antenas-Salamanca/ciudad-rodrigo.html',
 'Antenas-Toledo/ocana.html',
 'Antenas-Cantabria/santona.html'
];
const css='<link rel="stylesheet" href="/assets/tdt-assistant.css?v=20261214-1">';
const js='<script type="module" src="/assets/tdt-assistant.js?v=20261214-1"></script>';

export function renderTdtAssistant(){
 return `<section class="wrap rapid-tdt" id="${assistantId}" data-tdt-assistant aria-label="Asistente de averías TDT"><details class="tdt-box"><summary class="tdt-toggle"><span class="tdt-icon" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/></svg></span><span><strong class="tdt-name">¿Falla la TDT? Compruébalo en 3 pasos</strong><span class="tdt-caption">Obtén una comprobación y prepara tu consulta si la necesitas.</span></span><span class="tdt-chevron" aria-hidden="true"></span></summary>
<div class="tdt-body">
<div class="tdt-fallback" data-tdt-intro><p>Compara el mismo canal en otra toma. Si también falla a los vecinos, anota desde cuándo antes de tocar nada.</p><p><a href="/comunidades-de-vecinos/#guia-averia-antena-colectiva">Comprobar el alcance de una avería de TDT</a> · <a href="#contacto">Ver opciones de consulta</a></p></div>
<div data-tdt-enhanced hidden>
<p class="tdt-progress" data-tdt-progress></p>
<div data-tdt-step><div class="tdt-prompt" data-tdt-prompt tabindex="-1" role="group" aria-labelledby="tdt-question"><span id="tdt-question" data-tdt-question></span></div><div class="tdt-choices" data-tdt-choices></div></div>
<div class="tdt-result" data-tdt-result hidden><h3 tabindex="-1" data-tdt-title></h3><p class="tdt-result-lead" data-tdt-lead></p><p data-tdt-tip></p><p class="tdt-links"><a data-tdt-guide href="/blog/">Leer guía →</a></p><p data-tdt-summary></p><button class="tdt-prepare" type="button" data-tdt-prepare>Llevar el resumen al formulario</button><p class="tdt-note">Puedes editarlo allí. El asistente no envía nada.</p></div>
<p class="tdt-note" data-tdt-info role="status"></p><div class="tdt-controls"><button type="button" data-tdt-back hidden>Atrás</button><button type="button" data-tdt-restart hidden>Volver a empezar</button></div>
</div></div></details></section>`;
}
export function attachTdtAssistant(html){
 if(html.includes('id="'+assistantId+'"'))return html;
 const strip=/<div class="strip">[\s\S]*?<\/div><\/div>/;
 assert(strip.test(html),'No se encontró la banda tras la portada');
 assert(html.includes('id="contacto"')&&html.includes('data-whatsapp-form'),'Falta el formulario existente');
 return html.replace('</head>',css+js+'</head>').replace(strip,m=>m+renderTdtAssistant());
}
export function applyTdtAssistant(root){
 for(const rel of assistantRoutes){
  const filename=path.join(root,rel);const html=fs.readFileSync(filename,'utf8');
  fs.writeFileSync(filename,attachTdtAssistant(html));
 }
 for(const asset of ['tdt-assistant.js','tdt-assistant.css'])
  fs.copyFileSync(new URL('../src/'+asset,import.meta.url),path.join(root,'assets',asset));
 console.log('ASISTENTE TDT OK: portada y tres fichas; formulario compartido, sin envíos propios.');
}
