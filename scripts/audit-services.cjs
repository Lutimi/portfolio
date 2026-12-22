// Run with Node, Playwright and Chromium. Optionally set BROWSER_CHANNEL=chrome.
// This suite only serves and opens the local public/desafio prototype.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../public/desafio');
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname.replace(/^\/desafio\/?/, '');
  const file = path.resolve(root, !name ? 'index.html' : name === 'caso' ? 'caso/index.html' : name);
  if (!file.startsWith(root + path.sep) || !fs.statSync(file, {throwIfNoEntry: false})?.isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type', file.endsWith('.html') ? 'text/html;charset=utf-8' : 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});

async function audit(browser, width) {
  const page = await browser.newPage({viewport:{width, height:width < 380 ? 640 : 900}, reducedMotion:'reduce'});
  const origin = 'http://127.0.0.1:' + server.address().port;
  const url = origin + '/desafio';
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
  page.setDefaultTimeout(6000);
  const click = name => page.getByRole('button', {name, exact:typeof name === 'string'}).click();
  const shows = text => page.locator('#stage').getByText(text, {exact:true}).first().waitFor();
  const pick = name => page.locator('.dir-pick').filter({hasText:name}).click();
  const search = text => page.locator('.dir-input').fill(text);
  const count = async n => assert.equal(await page.locator('.dir-pick').count(), n);
  try {
    await page.goto(url + '/caso#benchmark');
    await page.locator('#benchmark').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.locator('#benchmark a[href="/desafio#primer-pago"]').click();
    await page.locator('.directory').waitFor();
    await count(8);
    await click('Favoritos');
    await click('Explorar servicios');
    await search('recibo de luz');
    await count(2);
    await search('enerjia');
    await count(1);
    await search('ninguna');
    await click('Borrar búsqueda');
    await click('Internet');
    await count(2);
    await pick('Conexión Sur');
    await page.locator('#method').selectOption({label:'RUC de ejemplo'});
    await click('Consultar recibo');
    await page.locator('[aria-invalid=true]').waitFor();
    await click('Usar ejemplo');
    await click('Consultar recibo');
    await click(/Pagar S\/ 89.90/);
    await shows('Internet pagado');
    await click(/Agregar a Favoritos/);
    await click('Guardar favorito');
    await page.reload();
    await click('Favoritos');
    await pick('Conexión Sur');
    await shows('Internet pagado');
    await page.reload();
    await pick('Aguas de la Costa');
    await click('Usar ejemplo');
    await click('Consultar recibo');
    await click('Pagar S/ 54.20');
    await click('Agregar a Favoritos');
    await click('Guardar favorito');
    await page.reload();
    await pick('Energía del Valle');
    await click('Leer código del recibo');
    await click('Consultar recibo');
    await click('Pagar S/ 128.40');
    await click('Agregar a Favoritos');
    await click('Guardar favorito');
    await click('Simular enero');
    await click('Permitir la consulta');
    await click('Retirar permiso de consulta');
    await click('Sí, retirar permiso');
    await page.reload();
    await shows('Permiso retirado');
    await click('Volver a diciembre');
    await page.reload();
    await click('Abrir Favoritos');
    await pick('Energía del Valle');
    await click('Simular enero');
    await shows('Permiso retirado');
    await click('Consultar ahora');
    await click('Pagar S/ 134.70');
    await click('Volver a diciembre');
    await page.reload();
    await click('Abrir Favoritos');
    await page.locator('.dir-pick').filter({hasText:'Aguas de la Costa'}).getByText('Ver constancia').waitFor();
    await pick('Conexión Sur');
    await shows('Internet pagado');
    await click(/Quitar de Favoritos/);
    await click('Quitar favorito');
    await pick('Energía del Valle');
    await click('Simular enero');
    await shows('Enero pagado');
    assert.equal(await page.locator('[data-cycle=pay]').count(), 0);
    await page.goto(url + '#pendiente');
    await click('Pagar S/ 128.40');
    await page.reload();
    await shows('Estamos verificando tu pago');
    await page.locator('.sim-dialog').getByRole('button',{name:/Verificar estado/}).click();
    await shows('Pago exitoso');
    await page.reload();
    await click('Abrir Favoritos');
    await pick('Energía del Valle');
    await shows('Pago exitoso');
    await page.goto(url + '#otro-canal');
    await shows('Este recibo ya está pagado');
    assert.equal(await page.getByRole('button',{name:/^Pagar S\//}).count(), 0);
    assert.deepEqual(errors, []);
    console.log('OK', width);
  } finally {
    await page.close();
  }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL, headless:true});
  try {
    for (const width of [320, 375, 390, 768, 1440]) await audit(browser, width);
  } finally {
    await browser.close();
  }
})().catch(e => {console.error(e); process.exitCode = 1}).finally(() => server.close());
