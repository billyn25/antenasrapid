import test from 'node:test';
import assert from 'node:assert/strict';
import {applySearchPriorityPage} from '../scripts/search-priority-pages.mjs';

const route = 'Antenas-Asturias/oviedo.html';
const question = '¿Cómo preparo la consulta?';
const addition = {
  after: question,
  question: '¿Qué datos ayudan a revisar una avería?',
  answer: 'Indica qué equipos fallan y si sucede en una vivienda o en varias.',
};
const unchangedQuestion = '<details><summary>¿Se conserva el equipo existente?</summary><p>Depende de su estado y compatibilidad.</p></details>';
const imageGallery = {
  '@context': 'https://schema.org',
  '@type': 'ImageGallery',
  '@id': 'https://www.antenasrapid.com/antenas-asturias/oviedo#galeria',
  name: 'Galería original',
  description: 'Trabajo documentado con una fotografía propia.',
  image: ['https://www.antenasrapid.com/assets/galeria/caso.webp'],
};
const service = {
  '@context': 'https://schema.org',
  '@type': 'Service',
  name: 'Servicio conservado',
  description: 'Descripción del servicio conservada.',
  provider: {'@type': 'Organization', name: 'Antenas Rapid', telephone: '+34641589394'},
};

function fixture(pageType = 'WebPage') {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {'@type': 'WebSite', '@id': 'https://www.antenasrapid.com/#website', name: 'Marca conservada', description: 'Descripción de marca conservada.'},
      {'@type': pageType, '@id': 'https://www.antenasrapid.com/antenas-asturias/oviedo#page', name: 'Título original', description: 'Descripción original', url: 'https://www.antenasrapid.com/antenas-asturias/oviedo'},
    ],
  };
  return `<!doctype html><html lang="es"><head><title>Título original</title><meta name="description" content="Descripción original"><meta property="og:title" content="Título original"><meta property="og:description" content="Descripción original"><link rel="canonical" href="https://www.antenasrapid.com/antenas-asturias/oviedo"><script type="application/ld+json">${JSON.stringify(graph)}</script><script id="local-service-schema" type="application/ld+json">${JSON.stringify(service)}</script><script type="application/ld+json" id="real-work-schema">${JSON.stringify(imageGallery)}</script><style id="rapid-gallery-style">.gallery-open{cursor:zoom-in}</style></head><body><header><a href="tel:+34641589394">Consultar</a></header><main id="contenido"><section class="hero"><h1>Antenista en Prueba</h1><p class="lead">Presentación original.</p></section><section class="section" id="servicios"><h2>Servicios</h2><p class="section-lead">Servicios originales.</p><a href="#galeria">Ver el trabajo</a></section><section class="section" id="porteros-videoporteros"><h2>Porteros</h2><p class="section-lead">Accesos originales.</p></section><section class="section" id="cobertura-movil"><h2>Cobertura</h2><p>Contenido sin cambios.</p></section><section class="section" id="localidades"><h2>Localidades</h2><a href="/otra-localidad">Otra localidad</a></section><section class="gallery-section" id="galeria" data-real-work="20261106"><div class="wrap"><div class="gallery-head"><h2>Galería original</h2></div><div class="gallery-grid"><figure><button class="gallery-open" type="button" data-src="/assets/galeria/caso.webp" data-alt="Trabajo documentado"><img src="/assets/galeria/caso-mini.webp" alt="Trabajo documentado" width="800" height="600" loading="lazy"></button><figcaption><a href="#galeria">Trabajo en Prueba</a></figcaption></figure></div></div></section><dialog class="gallery-lightbox" id="gallery-lightbox"><button type="button">Cerrar</button><img src="" alt=""></dialog><section class="section wrap faq" id="preguntas"><h2>Preguntas prácticas</h2><details><summary>${question}</summary><p>Respuesta original.</p></details>${unchangedQuestion}</section><section class="section" id="contacto"><h2>Contacto</h2><form data-whatsapp-form><label>Localidad<input name="locality"></label><button>Consultar por WhatsApp</button></form></section></main><script id="rapid-gallery-script">document.querySelector('.gallery-open').addEventListener('click',()=>document.getElementById('gallery-lightbox').showModal());</script></body></html>`;
}

const matches = (html, pattern) => [...html.matchAll(pattern)].map(match => match[0]).sort();
const section = (html, id) => html.match(new RegExp(`<section\\b[^>]*id="${id}"[^>]*>[\\s\\S]*?<\\/section>`))?.[0];
const scripts = html => [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
const schemaNode = (html, type) => scripts(html).flatMap(schema => schema['@graph'] ?? [schema]).find(node => node['@type'] === type);

test('adelantar una galería conserva sus fotos, enlaces, diálogo y formulario sin duplicarlos', () => {
  const before = fixture();
  const after = applySearchPriorityPage(before, {path: route, galleryAfter: 'porteros-videoporteros'});
  const targetEnd = after.indexOf(section(after, 'porteros-videoporteros')) + section(after, 'porteros-videoporteros').length;
  assert(after.indexOf('id="galeria"') > targetEnd);
  assert(after.indexOf('id="galeria"') < after.indexOf('id="gallery-lightbox"'));
  assert(after.indexOf('id="gallery-lightbox"') < after.indexOf('id="cobertura-movil"'));
  for (const id of ['galeria', 'gallery-lightbox', 'real-work-schema', 'rapid-gallery-script', 'rapid-gallery-style']) {
    assert.equal(matches(after, new RegExp(`\\bid="${id}"`, 'g')).length, 1, id);
  }
  for (const pattern of [/<img\b[^>]*>/g, /<a\b[^>]*>/g, /<form\b[\s\S]*?<\/form>/g, /<script id="rapid-gallery-script">[\s\S]*?<\/script>/g]) {
    assert.deepEqual(matches(after, pattern), matches(before, pattern));
  }
  assert.match(section(after, 'galeria'), /data-work-after="porteros-videoporteros"/);
  assert.match(after.match(/<dialog\b[^>]*>/)?.[0] ?? '', /data-work-after="porteros-videoporteros"/);
  assert.deepEqual(scripts(after), scripts(before));
});

test('los metadatos concuerdan con la página y la galería sin alterar la marca ni el servicio', () => {
  const settings = {path: route, title: 'Consulta técnica en Prueba', description: 'Revisión de señal y accesos en Prueba.', galleryAfter: 'servicios', galleryHeading: 'Caso documentado en Prueba'};
  for (const type of ['WebPage', 'CollectionPage']) {
    const before = fixture(type);
    const after = applySearchPriorityPage(before, settings);
    assert.equal(after.match(/<title>([^<]*)<\/title>/)?.[1], settings.title);
    assert.equal(after.match(/<meta name="description" content="([^"]*)"/)?.[1], settings.description);
    assert.equal(after.match(/<meta property="og:title" content="([^"]*)"/)?.[1], settings.title);
    assert.equal(after.match(/<meta property="og:description" content="([^"]*)"/)?.[1], settings.description);
    const originalPage = schemaNode(before, type);
    assert.deepEqual(schemaNode(after, type), {...originalPage, name: settings.title, description: settings.description});
    assert.deepEqual(schemaNode(after, 'WebSite'), schemaNode(before, 'WebSite'));
    assert.deepEqual(schemaNode(after, 'Service'), service);
    assert.deepEqual(schemaNode(after, 'ImageGallery'), {...imageGallery, name: settings.galleryHeading});
    assert(section(after, 'galeria').includes(`<h2>${settings.galleryHeading}</h2>`));
    assert.deepEqual(matches(after, /<link rel="canonical"[^>]*>/g), matches(before, /<link rel="canonical"[^>]*>/g));
  }
});

test('las preguntas nuevas amplían las existentes conservando sus respuestas y sin duplicados', () => {
  const before = fixture();
  const after = applySearchPriorityPage(before, {path: route, faqAdditions: [addition, addition]});
  const originalFaq = section(before, 'preguntas');
  const updatedFaq = section(after, 'preguntas');
  assert.equal(matches(updatedFaq, /<details\b/g).length, matches(originalFaq, /<details\b/g).length + 1);
  for (const original of matches(originalFaq, /<details\b[^>]*>[\s\S]*?<\/details>/g)) assert(updatedFaq.includes(original));
  assert(updatedFaq.includes(`<summary>${addition.question}</summary>`));
  assert(updatedFaq.includes(addition.answer));
  assert(updatedFaq.includes(unchangedQuestion));
  assert.deepEqual(scripts(after), scripts(before));
  const unmarked = after.replace(/\sdata-search-priority="[^"]*"/, '');
  assert.equal(applySearchPriorityPage(unmarked, {path: route, faqAdditions: [addition]}), after);
});

test('reaplicar las mejoras no vuelve a mover ni duplicar contenido', () => {
  const settings = {
    path: route,
    title: 'Consulta técnica en Prueba',
    description: 'Revisión de señal y accesos en Prueba.',
    section: 'servicios',
    leadAddition: 'Describe el fallo y <a href="#galeria">consulta el trabajo documentado</a>.',
    faqAdditions: [addition],
    galleryAfter: 'porteros-videoporteros',
    galleryHeading: 'Caso documentado en Prueba',
  };
  const once = applySearchPriorityPage(fixture(), settings);
  assert(once.includes('<p class="section-lead">Servicios originales.</p>'));
  assert.equal(once.split(settings.leadAddition).length - 1, 1);
  assert.equal(applySearchPriorityPage(once, settings), once);
  const unmarked = once.replace(/\sdata-search-priority="[^"]*"/, '');
  const enrichedAgain = applySearchPriorityPage(unmarked, settings);
  assert.equal(section(enrichedAgain, 'servicios'), section(once, 'servicios'));
  assert.equal(enrichedAgain.split(settings.leadAddition).length - 1, 1);
});

test('una sección, pregunta o galería inexistente impide aplicar un cambio parcial silencioso', () => {
  assert.throws(() => applySearchPriorityPage(fixture(), {path: route, section: 'no-existe', lead: 'Nuevo texto.'}));
  assert.throws(() => applySearchPriorityPage(fixture(), {path: route, section: 'no-existe', leadAddition: 'Texto añadido.'}));
  assert.throws(() => applySearchPriorityPage(fixture(), {path: route, galleryAfter: 'no-existe'}));
  assert.throws(() => applySearchPriorityPage(fixture(), {path: route, faqAdditions: [{...addition, after: 'Pregunta inexistente'}]}));
  const withoutGallery = fixture().replace(section(fixture(), 'galeria'), '');
  assert.throws(() => applySearchPriorityPage(withoutGallery, {path: route, galleryAfter: 'servicios'}));
});
