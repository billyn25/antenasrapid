import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { distanceKm, municipality } from './municipal-context.mjs';
import work from '../content/trabajos-reales.json' with { type: 'json' };
import madrid from '../content/madrid-districts.json' with { type: 'json' };

const existingCoverage = new Set(['Bizkaia', 'Madrid']);
const nearbyRadiusKm = 30;
const madridCapital = '/Antenas-Madrid/madrid.html';
const style = '<style>.local-work-references{margin-top:24px;padding:18px 20px;border:1px solid var(--line);border-radius:12px}.local-work-references h3{margin:0 0 8px;font-size:1.05rem}.local-work-references ul{margin:0;padding-left:20px}.local-work-references li+li{margin-top:8px}.local-work-references a{text-decoration:underline;text-underline-offset:3px}</style>';
const escape = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export function applyLocalWorkReferences(root) {
  const manifest = JSON.parse(readFileSync(join(root, 'local-pages-manifest.json'), 'utf8'));
  const towns = manifest.map(municipality);
  const townByRoute = new Map(towns.map(town => [town.path, town]));
  const casesByTown = new Map();
  for (const photo of work.localPhotos) {
    if (!townByRoute.has(photo.townPath) || casesByTown.has(photo.townPath)) continue;
    casesByTown.set(photo.townPath, { ...townByRoute.get(photo.townPath), photo });
  }
  const casesByProvince = Object.groupBy(casesByTown.values(), example => example.province);

  function caseLink(example, local, distance) {
    const { photo, name, path } = example;
    const distanceLabel = distance === undefined ? '' : ` · ${Math.round(distance)} km aprox. en línea recta`;
    return `<li><a href="${local ? '' : escape(path)}#galeria">${escape(photo.title ?? photo.alt)}${photo.title ? '' : ' · ' + escape(name)}</a>${distanceLabel}</li>`;
  }

  const districts = madrid.districts.map(district => ({
    path: `/Antenas-Madrid/${district.slug}.html`,
    province: 'Madrid',
    district: true,
  }));
  const coveredProvinces = new Set();
  let published = 0;
  for (const town of [...towns, ...districts]) {
    const own = casesByTown.get(town.path);
    const candidates = casesByProvince[town.province] ?? [];
    const nearby = town.district ? [{ example: casesByTown.get(madridCapital) }] : candidates
      .filter(example => example.path !== town.path)
      .map(example => ({ example, distance: distanceKm(town, example) }))
      .filter(({ distance }) => existingCoverage.has(town.province) || distance <= nearbyRadiusKm)
      .sort((a, b) => a.distance - b.distance || a.example.path.localeCompare(b.example.path))
      .slice(0, 2);

    assert.ok(nearby.every(({ example }) => example), town.path + ': faltan trabajos documentados');
    if (!own && !nearby.length) continue;
    const file = join(root, town.path.slice(1));
    const html = readFileSync(file, 'utf8');
    if (html.includes('data-zone-work="1"')) continue;
    const heading = own
      ? 'Trabajos documentados y ejemplos de la zona'
      : town.district ? 'Trabajo documentado en Madrid capital' : 'Trabajos documentados en otros municipios de la zona';
    const links = (own ? caseLink(own, true) : '') + nearby.map(({ example, distance }) => caseLink(example, false, distance)).join('');
    const block = `<aside data-zone-work="1" class="local-work-references"><h3>${heading}</h3><ul>${links}</ul></aside>`;
    const services = /(<section\b[^>]*id="servicios"[^>]*>[\s\S]*?)(<\/section>)/;
    assert.match(html, services, town.path);
    const updated = html.replace(services, (_, body, close) => body + block + close);
    writeFileSync(file, updated.replace('</head>', style + '</head>'));
    if (!town.district) {
      coveredProvinces.add(town.province);
      published++;
    }
  }
  console.log(`TRABAJOS POR ZONA OK: ${published} municipios de ${coveredProvinces.size} provincias y ${districts.length} distritos.`);
}
