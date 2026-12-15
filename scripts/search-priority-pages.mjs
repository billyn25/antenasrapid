import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Focused changes from the November and December 2026 Search Console exports.
// Reuse existing sections, URLs and documented work; do not generate extra pages.
export const searchPriorityPages = [
  {
    "path": "Antenas-Madrid/madrid.html",
    "title": "Antenista en Madrid | Reparación de TDT y antenas colectivas",
    "description": "Reparación e instalación de antenas TDT en Madrid capital. Revisamos cabeceras de comunidades, amplificadores y pérdida de señal. Llama al 614 78 99 45.",
    "section": "servicios",
    "lead": "Reparamos antenas TDT, parabólicas y sistemas colectivos en Madrid capital. Si varias viviendas pierden los mismos canales, <a href=\"#antenas-colectivas-madrid\">consulta cómo orientamos la revisión de la antena comunitaria</a>."
  },
  {
    "path": "Antenas-Bizkaia/bilbao.html",
    "galleryAfter": "servicios",
    "galleryHeading": "Cabeceras de televisión y porteros revisados en Bilbao",
    "title": "Antenista en Bilbao | Reparación de TDT y antenas colectivas",
    "description": "Antenista en Bilbao para averías de TDT, parabólicas y antenas colectivas. Revisamos cabeceras y amplificadores. Llama al 641 589 394.",
    "section": "servicios",
    "lead": "En la residencia Gazteluondo de Rekalde sustituimos la cabecera que distribuía televisión a unas 100 habitaciones. Si el mismo grupo de canales falla en varias plantas, anota una toma donde todavía funcione. Ese contraste ayuda a localizar si el fallo está en la cabecera o en un ramal. <a href=\"#galeria\">Ver la cabecera anterior en Bilbao</a>."
  },
  {
    "path": "Antenas-Bizkaia/getxo.html",
    "section": "porteros-videoporteros",
    "galleryAfter": "porteros-videoporteros",
    "galleryHeading": "Placa Tegui valorada en una comunidad de Getxo",
    "leadAddition": "En Getxo valoramos el paso de portero de audio a videoportero en un portal con placa Tegui. Para preparar una valoración similar, apunta cuántos accesos y viviendas hay y si queréis conservar terminales interiores. <a href=\"#galeria\">Ver la placa que había en el portal</a>."
  },
  {
    "path": "Antenas-Bizkaia/lekeitio.html",
    "section": "servicios",
    "galleryAfter": "servicios",
    "galleryHeading": "Dos antenas TDT y una parabólica Astra en Lekeitio",
    "leadAddition": "En una instalación de Lekeitio montamos dos antenas terrestres y una parabólica orientada a Astra. Si te interesa recibir ambas señales, anota en qué habitaciones quieres usar cada una. Esa decisión permite valorar el recorrido del cable y el tipo de toma. <a href=\"#galeria\">Ver el montaje de Lekeitio</a>."
  },
  {
    "path": "Antenas-Bizkaia/mungia.html",
    "section": "servicios",
    "galleryAfter": "servicios",
    "galleryHeading": "Cambio de antena por pixelación en Mungia",
    "leadAddition": "En el trabajo de Mungia la imagen se pixelaba con la antena antigua y los cortes cesaron al sustituirla. Si te pasa, apunta dos canales que se cortan y uno que siga viéndose. Así podemos comprobar si el fallo afecta a un grupo concreto y medirlo antes de presupuestar un cambio. <a href=\"#galeria\">Ver la antena instalada</a>."
  },
  {
    "path": "Antenas-Guipuzcoa/eibar.html",
    "section": "servicios",
    "galleryAfter": "servicios",
    "galleryHeading": "Instalación de dos antenas para captar la TDT en Eibar",
    "leadAddition": "En un montaje de Eibar hicieron falta dos antenas terrestres para captar todos los canales. Si en tu vivienda faltan unos grupos y otros se ven bien, prepara la lista de los que fallan para comprobar qué señales llegan y cómo combinarlas. <a href=\"#galeria\">Ver las dos antenas del trabajo de Eibar</a>."
  },
  {
    "path": "Antenas-Cantabria/santona.html",
    "section": "servicios",
    "galleryAfter": "servicios",
    "galleryHeading": "Instalación de antena TDT con dipolo activo en Santoña",
    "leadAddition": "En Santoña instalamos una antena TDT con dipolo activo. Al valorar una instalación de este tipo, conviene identificar dónde se alimenta el equipo exterior y comprobar qué señal llega a la toma más alejada. <a href=\"#galeria\">Ver el trabajo de antena en Santoña</a>."
  },
  {
    "path": "Antenas-Asturias/cangas-de-onis.html",
    "section": "servicios",
    "galleryAfter": "servicios",
    "galleryHeading": "Adaptación de TDT y cobertura móvil en Cangas de Onís",
    "leadAddition": "En Cangas de Onís adaptamos una antena terrestre y montamos antenas para señal móvil en la misma torreta. Si fallan la televisión y el móvil, indica cuál falla, dónde y desde cuándo. Compartir el mástil permite aprovechar el soporte y cada servicio requiere su propia comprobación. <a href=\"#galeria\">Ver la intervención en la torreta</a>."
  },
  {
    "path": "Antenas-Toledo/ocana.html",
    "section": "servicios",
    "galleryAfter": "servicios",
    "galleryHeading": "Central programable de televisión en Ocaña",
    "leadAddition": "En Ocaña fotografiamos la central programable del armario de televisión. Si varios vecinos pierden los mismos canales, apunta una vivienda afectada y otra que siga recibiendo bien. Esos dos puntos permiten comparar la distribución después de medir en la central. <a href=\"#galeria\">Ver el equipo de Ocaña</a>."
  },
  {
    "path": "Antenas-Toledo/toledo.html",
    "section": "porteros-videoporteros",
    "galleryAfter": "porteros-videoporteros",
    "galleryHeading": "Reparación de monitor de videoportero en Toledo",
    "leadAddition": "En Toledo reparamos un videoportero Tegui con monitor y auricular. Si el tuyo llama pero deja la pantalla en negro, comprueba si puedes hablar y abrir. Una foto del modelo interior y el síntoma exacto ayudan a decidir qué comprobar durante la visita. <a href=\"#galeria\">Ver el monitor del trabajo de Toledo</a>."
  },
  {
    "path": "Antenas-Guadalajara/guadalajara.html",
    "section": "porteros-videoporteros",
    "galleryAfter": "porteros-videoporteros",
    "galleryHeading": "Reparación de una placa de portero comunitario en Guadalajara",
    "leadAddition": "En Guadalajara reparamos un portero Tegui con pulsadores por vivienda. Si unas llamadas funcionan y otras no, anota qué botones dan fallo y si en esos mismos pisos todavía se puede hablar o abrir. Esa información permite comprobar la placa y las conexiones que afectan a esas viviendas. <a href=\"#galeria\">Ver la placa del trabajo de Guadalajara</a>."
  },
  {
    "path": "Antenas-Salamanca/index.html",
    "galleryAfter": "servicios",
    "galleryHeading": "Trabajos de antenas y porteros en Salamanca",
    "title": "Antenistas en Salamanca | Antenas TDT y videoporteros",
    "description": "Instalación y reparación de antenas TDT y videoporteros en Salamanca. Revisamos pérdidas de señal, centrales programables y porteros de comunidades.",
    "section": "servicios",
    "lead": "Si se corta la TDT en varias viviendas a la vez, conviene revisar primero la cabecera comunitaria. En Salamanca sustituimos una central programable que había dejado de dar señal. <a href=\"#galeria\">Ver el trabajo con la central Rover Digineo</a>. Si vais a renovar una central, consultad <a href=\"/blog/cambio-central-antena-guardar-configuracion/\">qué datos conviene guardar antes y después del cambio</a>."
  },
  {
    "path": "Antenas-Asturias/oviedo.html",
    "galleryAfter": "porteros-videoporteros",
    "galleryHeading": "Instalación de videoportero en Oviedo",
    "faqAdditions": [
      {
        "after": "¿Una parabólica de televisión mejora la cobertura del móvil?",
        "question": "¿Qué necesita la comunidad para pedir un presupuesto de videoportero?",
        "answer": "Indica el número de viviendas y accesos, la marca de la placa o del terminal y si se busca reparar una avería o renovar el sistema. Las fotos del equipo ayudan a preparar la consulta. Antes de elegir monitores o placas se comprueba la compatibilidad con el cableado de la comunidad."
      }
    ],
    "title": "Antenista en Oviedo | Reparación TDT y videoporteros",
    "description": "Antenista en Oviedo para averías de TDT, antenas colectivas y parabólicas. Instalación y reparación de porteros y videoporteros. Llama al 641 589 394.",
    "section": "porteros-videoporteros",
    "lead": "Si el videoportero llama pero no da imagen, dinos si también les ocurre a otros vecinos. Una avería en un solo piso puede requerir revisar su monitor o derivación. Si afecta a varios pisos, conviene comprobar la placa y la instalación común antes de valorar un recambio. <a href=\"#galeria\">Ver una instalación en la calle Francisco Grande Covián</a>.",
    "leadAdditionSection": "servicios",
    "leadAddition": "Si la imagen se corta cada vez que llueve, anota si el fallo aparece a la vez en varias tomas. En la <a href=\"/blog/tdt-se-corta-cuando-llueve/\">guía sobre cortes de TDT con lluvia</a> explicamos cómo comparar los televisores y qué datos ayudan a revisar el cable exterior."
  },
  {
    "path": "Antenas-Madrid/galapagar.html",
    "title": "Antenista urgente en Galapagar | Reparación TDT 24 h",
    "description": "¿Te has quedado sin señal de TV en Galapagar? Atención 24 h para averías de antena TDT, parabólica y amplificador. Llama al 614 78 99 45.",
    "section": "servicios",
    "lead": "Si te has quedado sin señal de TV en Galapagar, indica al llamar si ocurre en una sola toma, en todos los televisores o también en otras viviendas. Si se ve la imagen a ratos, anota qué canales fallan. <a href=\"tel:+34614789945\">Llamar para una avería urgente</a>.",
    "leadAddition": "Anota también desde cuándo ocurre el fallo. Si prefieres enviarnos los datos por escrito, puedes <a href=\"#contacto\">preparar el aviso por WhatsApp</a>."
  },
  {
    "path": "Antenas-Madrid/pinto.html",
    "title": "Antenista en Pinto | Reparación TDT y antenas colectivas",
    "description": "Reparación de antenas en Pinto: cortes de TDT, pérdida de canales y averías en comunidades. Consulta disponibilidad y condiciones en el 614 78 99 45.",
    "section": "servicios",
    "leadAddition": "En Pinto revisamos antenas individuales y colectivas cuando faltan canales, la imagen se congela o se pierde la señal. Indica si el fallo afecta a todo el edificio o a una sola toma. Antes de organizar la visita, <a href=\"#contacto\">consulta la disponibilidad y las condiciones de la revisión</a>."
  },
  {
    "path": "Antenas-Madrid/villanueva-de-la-canada.html",
    "title": "Antenista en Villanueva de la Cañada | TDT y averías",
    "description": "Instalación y reparación de antenas TDT y parabólicas en Villanueva de la Cañada. Revisamos señal, amplificadores y tomas. Madrid: 614 78 99 45.",
    "section": "servicios",
    "leadAddition": "Si una televisión se ve bien y otra no, conviene revisar la toma y el recorrido del cable antes de sustituir la antena. Para una instalación nueva en Villanueva de la Cañada, concreta cuántas tomas necesitas y si recibirán TDT, satélite o ambos. <a href=\"#contacto\">Consultar la instalación o avería</a>."
  },
  {
    "path": "Antenas-Madrid/mostoles.html",
    "title": "Antenista en Móstoles | Averías de TDT y comunidades",
    "description": "Antenista en Móstoles para cortes de señal, antenas colectivas y parabólicas. Revisión de cabecera y distribución de TV. Consulta en el 614 78 99 45.",
    "section": "servicios",
    "leadAddition": "Para una avería de antena comunitaria en Móstoles, indica qué viviendas o plantas han perdido la señal y si ocurre a la vez. Comprobamos la cabecera y la distribución para localizar el tramo afectado antes de proponer cambios de equipos. <a href=\"#contacto\">Consultar una revisión para la comunidad</a>."
  },
  {
    "path": "Antenas-Salamanca/ciudad-rodrigo.html",
    "title": "Antenistas en Ciudad Rodrigo | TDT y antenas colectivas",
    "description": "Instalación y reparación de antenas TDT y parabólicas en Ciudad Rodrigo. Atención a viviendas y comunidades. Consulta la revisión en el 641 589 394.",
    "section": "servicios",
    "leadAddition": "Instalación y reparación de antenas TDT y parabólicas en Ciudad Rodrigo, tanto para viviendas como para comunidades. Al renovar una instalación, se valora qué elementos pueden aprovecharse y qué materiales y trabajos necesita el nuevo montaje.",
    "faqAdditions": [
      {
        "after": "¿Un repetidor Wi-Fi arregla una conexión a Internet lenta?",
        "question": "¿Qué información ayuda a presupuestar una instalación nueva de antena?",
        "answer": "Indica si se trata de una vivienda o comunidad, cuántas tomas quieres utilizar y si ya hay antena o cableado instalado. Si buscas televisión por satélite, concreta el servicio que quieres recibir. Con esos datos se prepara la valoración del montaje y de los materiales necesarios."
      }
    ]
  },
  {
    "path": "Antenas-Palencia/index.html",
    "title": "Antenistas en Palencia | Reparación TDT y antenas colectivas",
    "description": "Instalación y reparación de antenas TDT, parabólicas y antenas colectivas en Palencia y provincia. Consulta tu localidad y el trabajo en el 641 589 394.",
    "section": "servicios",
    "leadAddition": "Servicio de antenas en Palencia y sus municipios para viviendas y comunidades. Puedes solicitar una reparación puntual, renovar la instalación o consultar su mantenimiento. En cada caso conviene definir qué elementos y tomas se revisan y qué trabajos se presupuestan por separado.",
    "faqAdditions": [
      {
        "after": "¿Se puede cambiar el telefonillo por un videoportero?",
        "question": "¿Qué debe incluir el presupuesto de una antena comunitaria?",
        "answer": "Conviene detallar los elementos que se revisarán o sustituirán, la mano de obra, los materiales y las comprobaciones previstas al terminar. Si la comunidad solicita mantenimiento, concreta también la periodicidad y qué avisos o reparaciones quedan fuera. Así se pueden comparar propuestas con el mismo alcance."
      }
    ]
  },
  {
    "path": "Antenas-Guipuzcoa/donostia-san-sebastian.html",
    "title": "Antenista en Donostia/San Sebastián · Urgencias 24h | 641 589 394",
    "description": "Antenista en Donostia/San Sebastián, Gipuzkoa. Urgencias 24h: 641 589 394. TDT, parabólicas, amplificación, porteros automáticos y videoporteros.",
    "section": "servicios",
    "leadAddition": "Atendemos antenas de viviendas y comunidades en Donostia/San Sebastián. Al renovar una instalación compartida, conviene separar el trabajo en la cabecera y el cableado común de las posibles actuaciones dentro de cada vivienda, para definir el alcance del presupuesto.",
    "faqAdditions": [
      {
        "after": "¿Cada televisor podrá elegir un contenido diferente?",
        "question": "¿Puede el administrador gestionar la reparación de la antena de la comunidad?",
        "answer": "Sí. Puede centralizar el aviso, facilitar un contacto del edificio y coordinar el acceso a la instalación común. Antes de la visita, conviene concretar si se podrán comprobar tomas dentro de alguna vivienda y quién recibirá la valoración del trabajo."
      }
    ]
  },
  {
    "path": "Antenas-Bizkaia/portugalete.html",
    "title": "Antenista en Portugalete | Reparación de antenas TDT",
    "description": "Reparación e instalación de antenas TDT y parabólicas en Portugalete. Antenas colectivas, amplificadores y tomas de TV. Consulta en el 641 589 394.",
    "section": "servicios",
    "leadAddition": "Instalación y reparación de antenas individuales y colectivas en Portugalete. También puedes solicitar nuevas tomas de televisión: indica las habitaciones donde las necesitas y si se aprovechará cableado existente, para concretar el recorrido y el material del presupuesto.",
    "faqAdditions": [
      {
        "after": "¿Revisáis un reemisor municipal sin avisar al titular?",
        "question": "¿El aviso de avería incluye cambiar la antena?",
        "answer": "La reparación se decide después de revisar la instalación. Al pedir la visita, consulta las condiciones del desplazamiento y del diagnóstico, y cómo se presupuestará una posible sustitución de equipos. Así puedes valorar el trabajo propuesto antes de aprobarlo."
      }
    ]
  }
];

const release = '20261202-guides';
const esc = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const sectionPattern = id => {
  assert.match(id, /^[a-z][a-z0-9-]*$/);
  return new RegExp(`<section\\b(?=[^>]*\\sid="${id}")[^>]*>[\\s\\S]*?</section>`, 'g');
};

function existingSection(html, id, label) {
  const matches = [...html.matchAll(sectionPattern(id))];
  assert.equal(matches.length, 1, label + ': debe existir una sola sección ' + id);
  return matches[0][0];
}

function promoteGallery(html, page) {
  assert(['servicios', 'porteros-videoporteros'].includes(page.galleryAfter), page.path + ': destino de galería desconocido');
  const gallery = existingSection(html, 'galeria', page.path);
  const dialogs = [...html.matchAll(/<dialog\b(?=[^>]*\sid="gallery-lightbox")[^>]*>[\s\S]*?<\/dialog>/g)];
  assert.equal(dialogs.length, 1, page.path + ': debe existir un solo visor de galería');
  const dialog = dialogs[0][0];
  const mark = node => node.replace(/^<[^>]+>/, opening => opening
    .replace(/\sdata-work-after="[^"]*"/, '').slice(0, -1) + ` data-work-after="${page.galleryAfter}">`);
  let promoted = mark(gallery);
  if (page.galleryHeading) {
    assert.match(promoted, /<h2\b[^>]*>[\s\S]*?<\/h2>/, page.path + ': falta título de galería');
    promoted = promoted.replace(/(<h2\b[^>]*>)[\s\S]*?(<\/h2>)/, (_, start, end) => start + esc(page.galleryHeading) + end);
  }
  html = html.replace(gallery, '').replace(dialog, '');
  const target = existingSection(html, page.galleryAfter, page.path);
  return html.replace(target, () => target + '\n' + promoted + '\n' + mark(dialog));
}

function addQuestions(html, page) {
  const original = existingSection(html, 'preguntas', page.path);
  let updated = original;
  for (const change of page.faqAdditions) {
    assert(change.question && change.answer, page.path + ': pregunta o respuesta vacía');
    if (updated.includes(`<summary>${esc(change.question)}</summary>`)) continue;
    const matches = [...updated.matchAll(/<details\b[^>]*>[\s\S]*?<\/details>/g)]
      .filter(match => match[0].includes(`<summary>${esc(change.after)}</summary>`));
    assert.equal(matches.length, 1, page.path + ': pregunta de referencia no encontrada una sola vez: ' + change.after);
    const addition = `<details><summary>${esc(change.question)}</summary><p>${esc(change.answer)}</p></details>`;
    updated = updated.replace(matches[0][0], () => matches[0][0] + addition);
  }
  return html.replace(original, () => updated);
}

function synchronizePageMetadata(html, page) {
  return html.replace(/(<script\b[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g, (_, start, raw, end) => {
    const data = JSON.parse(raw);
    function visit(node) {
      if (!node || typeof node !== 'object') return;
      const types = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
      if (types.some(type => ['WebPage', 'CollectionPage'].includes(type))) {
        if (page.title) node.name = page.title;
        if (page.description) node.description = page.description;
      }
      if (types.includes('ImageGallery') && page.galleryHeading) node.name = page.galleryHeading;
      Object.values(node).forEach(visit);
    }
    visit(data);
    return start + JSON.stringify(data).replace(/</g, '\\u003c') + end;
  });
}

export function applySearchPriorityPage(html, page) {
  if (html.includes(`data-search-priority="${release}"`)) return html;
  assert.match(html, /<main\b[^>]*>/, page.path + ': falta main');
  if (page.title) {
    assert.match(html, /<title>[^<]*<\/title>/, page.path + ': falta title');
    html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(page.title)}</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*(")/, (_, start, end) => start + esc(page.title) + end);
  }
  if (page.description) {
    assert.match(html, /<meta name="description" content="[^"]*"/, page.path + ': falta description');
    html = html.replace(/(<meta name="description" content=")[^"]*(")/, (_, start, end) => start + esc(page.description) + end)
      .replace(/(<meta property="og:description" content=")[^"]*(")/, (_, start, end) => start + esc(page.description) + end);
  }
  if (page.lead) {
    const original = existingSection(html, page.section, page.path);
    assert.match(original, /<p class="section-lead">[\s\S]*?<\/p>/, page.path + ': falta introducción de servicio');
    const updated = original.replace(/(<p class="section-lead">)[\s\S]*?(<\/p>)/, (_, start, end) => start + page.lead + end);
    html = html.replace(original, () => updated);
  }
  if (page.leadAddition) {
    const original = existingSection(html, page.leadAdditionSection ?? page.section, page.path);
    const introduction = /<p class="section-lead">[\s\S]*?<\/p>/;
    assert.match(original, introduction, page.path + ': falta introducción para ampliar');
    if (!original.includes('data-search-priority-detail="1"')) {
      const addition = `<p class="section-lead" data-search-priority-detail="1">${page.leadAddition}</p>`;
      const updated = original.replace(introduction, paragraph => paragraph + addition);
      html = html.replace(original, () => updated);
    }
  }
  if (page.faqAdditions?.length) html = addQuestions(html, page);
  if (page.galleryAfter) html = promoteGallery(html, page);
  html = synchronizePageMetadata(html, page);
  return html.replace(/<main\b[^>]*>/, opening => opening
    .replace(/\sdata-search-priority="[^"]*"/, '').slice(0, -1) + ` data-search-priority="${release}">`);
}

export function applySearchPriorityPages(root) {
  for (const page of searchPriorityPages) {
    const file = join(root, page.path);
    const html = readFileSync(file, 'utf8');
    writeFileSync(file, applySearchPriorityPage(html, page));
  }
  console.log(`PÁGINAS PRIORITARIAS OK: ${searchPriorityPages.length} páginas existentes; metadatos coherentes y mejoras locales sin crear URLs.`);
}
