import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve('dist'), src=path.resolve('src/rapid-central');
const dashboard=path.join(root,'central-avisos');
const banner='<aside class="cookie-notice rapid-consent" data-rapid-consent hidden aria-label="Preferencias de privacidad"><div class="cookie-notice-copy"><strong>Cookies y privacidad</strong><p>Solo con tu permiso medimos visitas y clics de contacto, sin publicidad ni perfiles.</p></div><div class="cookie-notice-actions"><a href="/cookies.html">Política de cookies</a><button type="button" data-rapid-reject>Rechazar</button><button type="button" data-rapid-accept>Aceptar</button></div></aside>';
const settings='<div class="rapid-privacy-link"><button type="button" data-rapid-settings>Preferencias de privacidad</button></div>';
const assets='<link rel="stylesheet" href="/assets/rapid-central-public.css?v=20261209-consent2"><script defer src="/assets/rapid-central-config.js?v=20261209"></script><script defer src="/assets/rapid-central-tracker.js?v=20261209-consent2"></script>';
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
let pages=0,forms=0;
for(const file of walk(root).filter(f=>f.endsWith('.html')&&!f.startsWith(dashboard+path.sep)&&path.basename(f)!=='404.html')){
 let h=fs.readFileSync(file,'utf8');
 if(!h.includes('</head>')||!h.includes('</body>'))throw Error('HTML incompleto: '+file);
 if(h.includes('rapid-central-tracker.js'))throw Error('Duplicación de tracker: '+file);
 h=h.replace(/<aside class="cookie-notice"[^>]*\bdata-cookie-notice\b[^>]*>[\s\S]*?<\/aside>/g,'');
 if(h.includes('data-cookie-notice')||h.includes('data-cookie-dismiss'))throw Error('Aviso anterior duplicado: '+file);
 h=h.replace('</head>',assets+'</head>').replace('</body>',banner+'</body>');
 if(h.includes('</footer>'))h=h.replace('</footer>',settings+'</footer>');
 else if(!h.includes('data-rapid-settings'))h=h.replace('</body>',settings+'</body>');
 h=h.replace(/\/assets\/site\.js\?v=[^"<> ]+/g,'/assets/site.js?v=central-avisos-20261209');
 assert.equal((h.match(/\bdata-rapid-consent\b/g)||[]).length,1);
 assert.equal((h.match(/\bdata-rapid-accept\b/g)||[]).length,1);
 assert.equal((h.match(/\bdata-rapid-reject\b/g)||[]).length,1);
 assert.ok(h.includes('data-rapid-settings'));
 if(h.includes('data-whatsapp-form')){
  forms++;
  assert.ok(h.includes('Al continuar, podremos guardar tu consulta y teléfono'),file+': no informa del archivo de avisos');
 }
 fs.writeFileSync(file,h);pages++;
}
fs.mkdirSync(dashboard,{recursive:true});
for(const [from,to] of [['index.html','index.html'],['compat/panel-20261211-2.css','panel.css'],['compat/panel-20261211-2.css','panel-20261211-2.css'],['compat/panel-20261211-3.css','panel-20261211-3.css'],['compat/panel-20261211-5.css','panel-20261211-5.css'],['compat/panel-20261211-6.css','panel-20261211-6.css'],['compat/panel-20261211-7.css','panel-20261211-7.css'],['compat/panel-20261211-8.css','panel-20261211-8.css'],['compat/panel-20261211-9.css','panel-20261211-9.css'],['panel.css','panel-20261211-10.css'],['compat/panel-20261211-2.js','panel.js'],['compat/panel-20261211-2.js','panel-20261211-2.js'],['compat/panel-20261211-3.js','panel-20261211-3.js'],['compat/panel-20261211-4.js','panel-20261211-4.js'],['compat/panel-20261211-5.js','panel-20261211-5.js'],['compat/panel-20261211-9.js','panel-20261211-9.js'],['panel.js','panel-20261211-10.js'],['compat/jobs-20261211-2.js','jobs.js'],['compat/jobs-20261211-2.js','jobs-20261211-2.js'],['compat/jobs-20261211-3.js','jobs-20261211-3.js'],['compat/jobs-20261211-5.js','jobs-20261211-5.js'],['compat/jobs-20261211-6.js','jobs-20261211-6.js'],['compat/jobs-20261211-7.js','jobs-20261211-7.js'],['compat/jobs-20261211-8.js','jobs-20261211-8.js'],['jobs.js','jobs-20261211-9.js'],['settlements.js','settlements-20261211-9.js'],['push.js','push.js'],['push-worker.js','push-worker.js'],['manifest.webmanifest','manifest.webmanifest'],['icon-192.png','icon-192.png'],['icon-512.png','icon-512.png'],['report-pdf.js','report-pdf.js']])fs.copyFileSync(path.join(src,from),path.join(dashboard,to));
fs.copyFileSync('node_modules/@supabase/supabase-js/dist/umd/supabase.js',path.join(dashboard,'supabase.js'));
for(const [from,to] of [['config.js','rapid-central-config.js'],['tracker.js','rapid-central-tracker.js'],['public.css','rapid-central-public.css']])fs.copyFileSync(path.join(src,from),path.join(root,'assets',to));
const rules=[
 '  X-Robots-Tag: noindex, nofollow, noarchive',
 '  Cache-Control: no-store',
 '  Referrer-Policy: no-referrer',
 '  X-Frame-Options: DENY',
 "  Content-Security-Policy: default-src 'self'; connect-src https://bgfeovsljmuckkxbvugu.supabase.co; script-src 'self'; style-src 'self'; img-src 'self' data:; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'"
].join('\n');
fs.appendFileSync(path.join(root,'_headers'),'\n/central-avisos\n'+rules+'\n/central-avisos/*\n'+rules+'\n/central-avisos/manifest.webmanifest\n'+rules+'\n  Content-Type: application/manifest+json\n');
const html=fs.readFileSync(path.join(dashboard,'index.html'),'utf8'), config=fs.readFileSync(path.join(root,'assets','rapid-central-config.js'),'utf8');
for(const asset of ['panel-20261211-10.css','jobs-20261211-9.js','panel-20261211-10.js','settlements-20261211-9.js','push.js'])assert.ok(html.includes('/central-avisos/'+asset)&&fs.existsSync(path.join(dashboard,asset)), 'Falta recurso versionado: '+asset);
assert.ok(html.includes('noindex,nofollow,noarchive')&&!html.includes('rapid-central-tracker'));
assert.match(config,/sb_publishable_[A-Za-z0-9_-]+/);
assert.ok(!/service_role|sb_secret_/.test(config));
for(const f of walk(path.join(root,'sitemaps')).filter(f=>f.endsWith('.xml')))assert.ok(!fs.readFileSync(f,'utf8').includes('/central-avisos'));
assert.equal(forms,3840,'Inventario actual de consultas');
console.log('CENTRAL RAPID OK: '+pages+' páginas con consentimiento explícito, '+forms+' formularios informados y panel privado noindex, sin publicar datos.');
