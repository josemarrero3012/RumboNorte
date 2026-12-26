#!/usr/bin/env node
// Saca la imagen fija de la portada (web/assets/mapa/vuelo.webp y vuelo-movil.webp): el primer
// fotograma de la escena 3D, que se ve mientras esta carga y cuando no hay WebGL o movimiento.
// Hay que repetirlo si cambia la escena de js/vuelo-3d.js. Necesita Chromium en el PATH.
// Uso: node build.mjs && node herramientas/portada.mjs && node build.mjs
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open } from './navegador.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DIST = join(ROOT, 'dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = createServer((req, res) => {
  const file = join(DIST, req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(4331, r));

for (const [name, w, h, dpr] of [['vuelo', 1600, 1000, 1], ['vuelo-movil', 390, 844, 2]]) {
  const b = await open({ w, h, dpr, port: 9510 + dpr });
  await b.send('Page.navigate', { url: 'http://localhost:4331/' });
  for (let i = 0; i < 60 && !(await b.ev(`!!document.querySelector('.is-ready')`)); i++) await b.sleep(250);
  await b.ev(`document.head.insertAdjacentHTML('beforeend', '<style>.rn-header,.rn-vuelo-frame,.rn-bru{display:none!important}</style>')`);
  await b.sleep(4000); // la ruta termina de dibujarse
  const shot = await b.send('Page.captureScreenshot', { format: 'webp', quality: 82 });
  const data = Buffer.from(shot.result.data, 'base64');
  writeFileSync(join(ROOT, 'web/assets/mapa', `${name}.webp`), data);
  console.log(`${name}.webp: ${Math.round(data.length / 1024)} KB`);
  b.close();
}
server.close();
process.exit(0);
