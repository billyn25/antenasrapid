import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

export const mieresPage='Antenas-Asturias/mieres.html';
export const mieresPhoto='assets/blog-fotos/revision-tdt-mieres-antena.webp';
const asset='/'+mieresPhoto;
const marker=/<aside class="wrap section blog-town-link" id="guia-rapid"/;
const block=`<section class="wrap section blog-town-link" id="tdt-antena3-telecinco-mieres" aria-labelledby="titulo-tdt-mieres">
<div class="blog-town-box">
<p class="blog-kicker">Recepción terrestre · Mieres</p>
<h2 id="titulo-tdt-mieres">Se pixelan Antena 3, laSexta o Telecinco en Mieres: qué comprobar</h2>
<p>Si los canales todavía aparecen en la lista pero la imagen se congela, <strong>no resintonices mientras falla</strong>. Prueba primero los canales en HD, en modo Antena/TDT, y compara dos de la misma frecuencia. El patrón de los cortes ayuda a localizar la avería.</p>
<div class="tdt-mux-grid">
<article><h3>Antena 3 HD y laSexta HD</h3><p>Comparten el grupo <strong>MPE2 (UHF 32)</strong> con Neox. Si se cortan juntos, apunta qué ocurre con Neox también.</p></article>
<article><h3>Telecinco HD</h3><p>Va en otro grupo, <strong>MPE3 (UHF 28)</strong>, con Cuatro. Si Telecinco y Cuatro fallan a la vez, comprueba si el grupo de Antena 3 sigue estable.</p></article>
<article><h3>Solo fallan las versiones UHD</h3><p>Antena 3 UHD y Telecinco UHD comparten otra frecuencia, <strong>RGE2 (UHF 42)</strong>. Si las versiones HD funcionan, revisa por separado la compatibilidad del televisor y la recepción de ese grupo antes de cambiar la antena.</p></article>
</div>
<p>Son <strong>frecuencias de referencia del Principado</strong>, no números del mando ni garantía de señal en tu toma. Si fallan los dos grupos HD en varias tomas, conviene medir al inicio de la instalación y en la toma afectada. Si solo falla una, prueba primero otro cable entre la pared y el televisor. Si el mismo grupo se corta a la vez en edificios con antenas independientes, consulta una posible incidencia de zona antes de tocar tu instalación.</p>
<figure style="margin:.85rem 0">
<a href="${asset}" aria-label="Ampliar foto de la instalación de TDT en Mieres"><img src="${asset}" alt="Antena terrestre sobre el tejado en Mieres, con una parabólica debajo" width="216" height="384" style="max-width:100%;height:auto;border-radius:.55rem" loading="lazy" decoding="async"></a>
<figcaption>Instalación fotografiada en Mieres. Para esta comprobación se usa la antena terrestre superior, no la parabólica.</figcaption>
</figure>
<p><strong>Para pedir una revisión:</strong> apunta los nombres de las cadenas, si el fallo es en HD o UHD y en cuántas tomas ocurre. Si coincide con lluvia, consulta también la guía de cortes de TDT que enlazamos debajo.</p>
</div></section>
`;
// Principado de Asturias, distribución de programas del 5 de noviembre de 2026:
// https://www.asturias.es/temas/infraestructuras-movilidad/telecomunicaciones-audiovisuales/tdt-difusion-adecuacion-4g-5g
export function applyMieresSignalNote(root){
 const file=path.join(root,mieresPage);
 const html=fs.readFileSync(file,'utf8');
 if(html.includes('id="tdt-antena3-telecinco-mieres"'))return false;
 assert(marker.test(html),'No se encontró la guía asociada de Mieres');
 const image=new URL('../src/blog-fotos/revision-tdt-mieres-antena.webp',import.meta.url);
 assert(fs.statSync(image).size<350000,'Foto de Mieres demasiado pesada');
 const target=path.join(root,mieresPhoto);
 fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.copyFileSync(image,target);
 fs.writeFileSync(file,html.replace(marker,m=>block+m));
 return true;
}
