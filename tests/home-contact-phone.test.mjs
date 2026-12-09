import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { esc, pages } from '../scripts/build.mjs';
import services from '../content/services.json' with { type: 'json' };
import { renderHomeContact } from '../scripts/home-contact.mjs';

test('el formulario compartido incluye un teléfono accesible sin duplicar los campos', () => {
  const provinces = pages.filter(page => page.type === 'province');
  for (const opts of [{}, { provincePath: '/Antenas-Bizkaia/', locality: 'Bilbao' },
    { provincePath: '/Antenas-Madrid/', locality: 'Alcalá de Henares' },
    { locality: 'Hendaya', countryCode: 'FR' }]) {
    const html = renderHomeContact(provinces, services, esc, opts);
    const fields = [...html.matchAll(/<input\b[^>]*\bname="phone"[^>]*>/g)];
    assert.equal(fields.length, 1);
    assert.match(fields[0][0], /id="contact-phone"/);
    assert.match(fields[0][0], /type="tel"/);
    assert.match(fields[0][0], /autocomplete="tel"/);
    assert.match(fields[0][0], /\brequired(?=\s|>)/);
    assert.match(html, /<label for="contact-phone">Teléfono de contacto<\/label>/);
    assert.equal((html.match(/<form\b/g) || []).length, 1);
  }
});

function runForm(provinceValue, phoneValue, { legacy = false } = {}) {
  const el = (value = '', options = []) => ({
    value, options: options.map(([value, textContent]) => ({ value, textContent })),
    addEventListener() {}, focus() {}, setCustomValidity(value) { this.invalid = value; }
  });
  const fields = {
    province: el(provinceValue, [['bizkaia','Bizkaia'],['madrid','Madrid'],['francia','Francia · Hendaya']]),
    locality: el('Consulta de prueba'),
    phone: el(phoneValue),
    service: el('tdt', [['tdt','Antenas TDT']]),
    message: el('Consulta de ejemplo')
  };
  if (legacy) delete fields.phone;
  const handlers = {};
  const assignments = [];
  const status = { textContent: '', classList: { toggle(){} } };
  const form = {
    hidden: true,
    elements: { namedItem: name => fields[name] },
    querySelector: selector => selector === '[data-contact-status]' ? status : null,
    addEventListener: (name, handler) => { handlers[name] = handler; },
    reportValidity: () => Object.values(fields).every(f => !f.invalid)
  };
  const region = (name, number) => ({
    querySelector: selector => selector === 'strong'
      ? {textContent: name}
      : {getAttribute: () => 'https://wa.me/' + number}
  });
  const document = {
    querySelector: selector => selector === '[data-whatsapp-form]' ? form : null,
    querySelectorAll: selector => selector === 'footer .regional-contact'
      ? [region('Zona norte y Castilla y León','34641589394'),region('Madrid, Guadalajara y Toledo','34614789945')]
      : []
  };
  vm.runInNewContext(fs.readFileSync(new URL('../src/site.js', import.meta.url), 'utf8'), {
    document, window: { location: { assign: href => assignments.push(href) } }, URL
  });
  assert.equal(form.hidden, false);
  handlers.submit({ preventDefault() {} });
  return {assignments, fields};
}

test('WhatsApp incluye el teléfono y mantiene la ruta regional del servicio', () => {
  for (const [province, number, entered] of [
    ['bizkaia','34641589394','600 000 000'],
    ['madrid','34614789945','+34 600-000-000'],
    ['francia','34641589394','+33 (0) 6 00 00 00 00']
  ]) {
    const { assignments } = runForm(province, entered);
    assert.equal(assignments.length,1);
    const link = new URL(assignments[0]);
    assert.equal(link.origin,'https://wa.me');
    assert.equal(link.pathname,'/'+number);
    assert.ok(link.searchParams.get('text').includes('Teléfono de contacto: '+entered));
    assert.ok(link.searchParams.get('text').includes('Detalles: Consulta de ejemplo'));
  }
});

test('el campo obligatorio evita consultas sin número y no impide formularios antiguos en caché', () => {
  for (const value of ['', '   ', 'abc 600000000', '12345']) {
    const result = runForm('madrid', value);
    assert.ok(result.fields.phone.invalid);
    assert.deepEqual(result.assignments, []);
  }
  const {assignments} = runForm('madrid', null, {legacy: true});
  assert.equal(assignments.length,1);
  assert.ok(!new URL(assignments[0]).searchParams.get('text').includes('Teléfono de contacto:'));
});
