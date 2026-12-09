import fs from 'node:fs';
import path from 'node:path';
import { renderFooter, legalLinks } from './footer.mjs';
import site from '../config/site.json' with { type: 'json' };

const root = path.resolve('dist');
const phone = '641 589 394';
const tel = '+34641589394';
const whatsapp = '34641589394';
const domain = 'https://www.antenasrapid.com';
const email = site.email;

const cookieNotice = `<aside class="cookie-notice" data-cookie-notice hidden aria-label="Información sobre cookies y privacidad"><div class="cookie-notice-copy"><strong>Privacidad clara, sin cookies publicitarias</strong><p>Antenas Rapid no utiliza cookies de analítica, publicidad ni seguimiento en esta versión. Solo guardamos en este navegador que ya has cerrado este aviso.</p></div><div class="cookie-notice-actions"><a href="/cookies.html">Política de cookies</a><button type="button" data-cookie-dismiss>Entendido</button></div></aside>`;

function injectShared(html) {
  if (!html.includes('class="legal-links"')) {
    html = html.replace('<p class="fine">', `${legalLinks}<p class="fine">`);
  }
  if (!html.includes('data-cookie-notice')) {
    if (html.includes('<div class="mobilebar">')) {
      html = html.replace('<div class="mobilebar">', `${cookieNotice}<div class="mobilebar">`);
    } else {
      html = html.replace('</body>', `${cookieNotice}</body>`);
    }
  }
  return html;
}

function legalHead(title, description, route) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Antenas Rapid</title><meta name="description" content="${description}"><meta name="robots" content="noindex,nofollow"><link rel="canonical" href="${domain}${route}"><meta name="theme-color" content="#222327"><link rel="stylesheet" href="/assets/site.css?v=consulta-local-20261022"><script src="/assets/site.js?v=consulta-telefono-20261209" defer></script></head>`;
}

function legalHeader() {
  return `<div class="legal-top"><div class="wrap legal-top-inner"><a class="legal-home" href="/"><strong>ANTENAS RAPID</strong><span>Antenas · Porteros · Videoporteros</span></a><a class="legal-phone" href="tel:${tel}"><small>Contacto directo</small><strong>${phone}</strong></a></div></div>`;
}

function legalFooter() {
  return `${renderFooter()}<div class="mobilebar"><a href="tel:${tel}">☎ ${phone}</a><a href="https://wa.me/${whatsapp}">WhatsApp</a></div>`;
}

function page({title, description, route, kicker, lead, body}) {
  return `${legalHead(title, description, route)}<body>${legalHeader()}<main class="legal-page"><section class="legal-hero"><div class="wrap"><span class="eyebrow">${kicker}</span><h1>${title}</h1><p>${lead}</p></div></section><section class="legal-content"><div class="wrap legal-layout"><article class="legal-copy">${body}<p class="legal-updated">Última actualización: 16 de noviembre de 2026.</p></article><aside class="legal-aside"><strong>Información legal</strong><p>Documentación del sitio y tratamiento de la información.</p><a href="/aviso-legal.html"${route==='/aviso-legal.html'?' aria-current="page"':''}>Aviso legal</a><a href="/privacidad.html"${route==='/privacidad.html'?' aria-current="page"':''}>Privacidad y RGPD</a><a href="/cookies.html"${route==='/cookies.html'?' aria-current="page"':''}>Cookies</a><a href="/">Volver a la web</a></aside></div></section></main>${legalFooter()}${cookieNotice}</body></html>`;
}

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

for (const file of walk(root)) {
  if (!file.endsWith('.html')) continue;
  fs.writeFileSync(file, injectShared(fs.readFileSync(file, 'utf8')));
}

fs.writeFileSync(path.join(root, 'aviso-legal.html'), page({
  title:'Aviso legal',
  description:'Aviso legal de Antenas Rapid con los datos disponibles del titular, medios de contacto, condiciones de uso y responsabilidad del sitio web.',
  route:'/aviso-legal.html',
  kicker:'Información del titular',
  lead:'Datos disponibles del responsable de antenasrapid.com y condiciones generales de uso de la web.',
  body:`
<h2>Datos disponibles del titular</h2>
<dl class="legal-data">
  <div><dt>Nombre comercial</dt><dd>Antenas Rapid</dd></div>
  <div><dt>Titular</dt><dd>Roberto Fuentes González</dd></div>
  <div><dt>Domicilio</dt><dd>${site.address}</dd></div>
  <div><dt>Sitio web</dt><dd>www.antenasrapid.com</dd></div>
  <div><dt>Teléfono</dt><dd><a href="tel:${tel}">${phone}</a></dd></div>
  <div><dt>Correo electrónico</dt><dd><a class="email-link" href="mailto:${email}">${email}</a></dd></div>
  <div><dt>Contacto por mensajería</dt><dd><a href="https://wa.me/${whatsapp}">WhatsApp</a></dd></div>
</dl>
<h2>Finalidad del sitio</h2>
<p>Antenas Rapid informa sobre servicios de instalación, reparación y mantenimiento de antenas TDT, parabólicas, porteros automáticos, videoporteros, amplificación y otros trabajos técnicos relacionados.</p>
<h2>Condiciones de uso</h2>
<p>El acceso a esta web implica un uso responsable, lícito y respetuoso con los derechos de terceros. La información publicada tiene finalidad informativa y comercial y no sustituye la revisión de una instalación concreta.</p>
<h2>Propiedad intelectual</h2>
<p>Los textos, diseño, elementos gráficos, marca y demás contenidos propios de la web están protegidos por la normativa aplicable. No se autoriza su explotación fuera de los usos permitidos legalmente sin autorización del titular.</p>
<h2>Créditos de datos locales</h2>
<p>Distancias calculadas a partir de las referencias municipales del <a href="https://www.ign.es/web/ign/portal/ane-datos-geograficos">IGN, 2025</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
<p>Selección de datos de <a href="https://www.cartociudad.es/web/portal/directorio-de-servicios/descarga">CartoCiudad (IGN/CNIG · SCNE)</a> y de la Comunidad de Madrid (<a href="https://gestiona.comunidad.madrid/nomenclator/">Nomenclátor</a> e <a href="https://www.comunidad.madrid/geoportal/idem">IDEM</a>), <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
<h2>Enlaces y servicios externos</h2>
<p>La web facilita enlaces a servicios externos, como WhatsApp. Al utilizarlos abandonas el entorno controlado por Antenas Rapid y pasan a aplicarse también las condiciones y políticas del proveedor correspondiente.</p>
<h2>Responsabilidad</h2>
<p>Antenas Rapid procura mantener la información accesible y actualizada, pero no puede garantizar la ausencia absoluta de interrupciones, errores técnicos o cambios en servicios de terceros.</p>
<h2>Legislación aplicable</h2>
<p>El uso de esta web se rige por la legislación española, sin perjuicio de los derechos que correspondan a consumidores y usuarios.</p>`
}));

fs.writeFileSync(path.join(root, 'privacidad.html'), page({
  title:'Privacidad y RGPD',
  description:'Política de privacidad de Antenas Rapid: datos tratados al contactar, finalidades, base jurídica, conservación, destinatarios y derechos.',
  route:'/privacidad.html',
  kicker:'Protección de datos',
  lead:'Explicamos qué información puede tratarse cuando contactas con Antenas Rapid y para qué se utiliza.',
  body:`
<h2>Responsable</h2>
<dl class="legal-data">
  <div><dt>Responsable</dt><dd>Roberto Fuentes González · Antenas Rapid</dd></div>
  <div><dt>Domicilio</dt><dd>${site.address}</dd></div>
  <div><dt>Web</dt><dd>www.antenasrapid.com</dd></div>
  <div><dt>Teléfono</dt><dd><a href="tel:${tel}">${phone}</a></dd></div>
  <div><dt>Correo electrónico</dt><dd><a class="email-link" href="mailto:${email}">${email}</a></dd></div>
  <div><dt>WhatsApp</dt><dd><a href="https://wa.me/${whatsapp}">Abrir conversación</a></dd></div>
</dl>
<h2>Qué datos podemos tratar</h2>
<p>Los formularios de consulta preparan en tu navegador un mensaje con la provincia, localidad, teléfono de contacto, servicio y detalles que indiques. Al continuar se abre WhatsApp, donde puedes revisar el mensaje y decidir si lo envías. Al pulsar Continuar en WhatsApp, la consulta y el teléfono podrán guardarse en una central privada de avisos para organizar la atención, aunque finalmente no envíes el mensaje. No guardamos datos mientras escribes. Los avisos se conservan un máximo de 90 días en esta central.</p><p>Si llamas, escribes por correo electrónico o envías un mensaje por WhatsApp, podremos tratar los datos que facilites voluntariamente para entender y atender tu solicitud: por ejemplo nombre, teléfono, localidad o dirección del servicio, tipo de inmueble y detalles de la avería o instalación.</p>
<h2>Finalidades</h2>
<ul><li>Responder consultas y solicitudes de presupuesto.</li><li>Organizar avisos, visitas, instalaciones y reparaciones.</li><li>Mantener las comunicaciones necesarias durante la prestación del servicio.</li><li>Cumplir obligaciones administrativas o legales cuando correspondan.</li></ul>
<h2>Base jurídica</h2>
<p>El tratamiento se basa, según el caso, en las medidas solicitadas por la persona interesada antes de contratar, en la ejecución de la relación de servicio y en el cumplimiento de obligaciones legales.</p>
<h2>Destinatarios</h2>
<p>No se prevén cesiones de datos salvo obligación legal o cuando sean necesarias para prestar el servicio solicitado. La central privada usa alojamiento de datos de Supabase en la Unión Europea; solo accede el responsable autorizado. Cuando sea necesario para atender el aviso, se comparten los datos de contacto con el técnico correspondiente. Si eliges WhatsApp, la comunicación se realiza mediante una plataforma externa y queda sujeta también a sus condiciones y política de privacidad.</p>
<h2>Conservación</h2>
<p>Los datos se conservarán durante el tiempo necesario para atender la consulta o prestar el servicio y, posteriormente, durante los plazos exigibles para atender obligaciones legales y posibles responsabilidades.</p>
<h2>Derechos</h2>
<p>Puedes solicitar acceso, rectificación, supresión, oposición, limitación y, cuando corresponda, portabilidad de tus datos. Puedes iniciar la solicitud escribiendo a <a class="email-link" href="mailto:${email}">${email}</a> o a través de los demás medios de contacto publicados en esta web. Podrá pedirse información adicional para verificar la identidad de quien ejerce el derecho.</p>
<p>Si consideras que el tratamiento no se ajusta a la normativa, puedes presentar una reclamación ante la <a href="https://www.aepd.es/" rel="noopener noreferrer">Agencia Española de Protección de Datos</a>.</p>
<h2>Decisiones automatizadas</h2>
<p>Esta web no realiza decisiones automatizadas ni elaboración de perfiles de usuarios. Con tu permiso, contamos visitas y clics de contacto mediante estadísticas de primera parte: página pública visitada, tipo de interacción, categoría de procedencia y un identificador aleatorio temporal de sesión. No se incorporan teléfonos, textos del formulario ni direcciones IP a las estadísticas. Se eliminan a los 90 días. Puedes rechazar o modificar tu elección desde Preferencias de privacidad.</p>`
}));

fs.writeFileSync(path.join(root, 'cookies.html'), page({
  title:'Política de cookies',
  description:'Política de cookies de Antenas Rapid: preferencias de privacidad, estadísticas opcionales y almacenamiento técnico local.',
  route:'/cookies.html',
  kicker:'Transparencia web',
  lead:'Estadísticas opcionales para mejorar la web, sin publicidad personalizada ni perfiles de usuarios.',
  body:`
<h2>Situación actual</h2>
<p>Antenas Rapid no usa publicidad personalizada ni perfiles. Las estadísticas de visitas y clics solo se activan cuando aceptas expresamente; si las rechazas, la web y los formularios funcionan normalmente.</p>
<h2>Almacenamiento técnico del aviso</h2>
<p>Guardamos tu decisión de aceptar o rechazar las estadísticas durante 180 días, en el almacenamiento local (clave <code>rapid-analytics-choice-v1</code>) y en la cookie técnica de preferencias <code>rapid_privacy_choice_v1</code>. Solo recuerdan tu elección, sin identificar visitas ni guardar datos del formulario. Solo si aceptas, se crea un identificador aleatorio en el almacenamiento de sesión (clave <code>rapid-analytics-visit-v1</code>), que se renueva tras 30 minutos de inactividad. Sirve para contar visitas, no para identificar a personas. Los eventos se eliminan a los 90 días.</p>
<h2>Servicios externos</h2>
<p>La web contiene enlaces a servicios externos, como WhatsApp. Las cookies o tecnologías que esos proveedores utilicen cuando accedes a sus plataformas dependen de sus propias políticas.</p>
<h2>Gestión desde el navegador</h2>
<p>Los navegadores permiten consultar, bloquear o eliminar cookies y otros datos almacenados desde sus opciones de privacidad y configuración.</p>
<h2>Cambios futuros</h2>
<p>Puedes cambiar tu elección en cualquier momento con <button type="button" data-rapid-settings>Preferencias de privacidad</button>. Rechazar detiene la medición y elimina el identificador temporal de sesión.</p>`
}));

console.log('LEGAL/PRIVACIDAD OK: Roberto Fuentes González, teléfono, WhatsApp, políticas ampliadas y aviso informativo sin rastreo.');
