// Las pistas ya están incluidas en el sitio. Comprobarlas sin generar audio durante el despliegue.
import { stat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function renderCase(dir) {
  const root = join(fileURLToPath(dir), 'desafio');
  const folder = 'media/voz-v30';
  const html = await readFile(join(root, 'caso/index.html'), 'utf8');
  if (!html.includes(folder)) throw new Error('La guía no apunta al audio de esta versión');
  const files = ['pago-de-luz.mp4', 'pago-de-luz.vtt', 'portada.jpg', 'entrada.mp4', 'entrada.jpg', 'despedida.mp4', 'despedida.jpg'];
  for (const [type, count] of [['resumen', 12], ['capitulo', 19]]) {
    for (let n = 1; n <= count; n++) files.push(type + '-' + String(n).padStart(2, '0') + '.mp3');
  }
  for (const file of files) {
    const info = await stat(join(root, folder, file));
    if (info.size < (file.endsWith('.vtt') ? 120 : 20000)) throw new Error('Archivo incompleto ' + file);
  }
}

