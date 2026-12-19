// Pistas estáticas del caso. El navegador del visitante solo solicita archivos MP3 al portafolio.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
const digest = value => createHash('sha256').update(value).digest('hex');
const folder = 'desafio/media/voz-v29';
const voice = 'es-PE-CamilaNeural';
const format = 'audio-24khz-48kbitrate-mono-mp3';
const publicBase = 'https://lutimi.com/' + folder + '/';
const cache = join('node_modules', '.astro', 'voz-v29');

function scripts(html) {
  const pages = JSON.parse(html.split('const transcript=')[1].split(';\nconst mediaRoot=')[0]);
  const parts = JSON.parse(html.split('const parts=')[1].split(';\n const one=')[0]);
  if (parts.length !== 19 || pages.length !== 12) throw Error('Revisar índice de la guía');
  const clips = [];
  const add = (type, n, text) => {
    if (typeof text !== 'string' || text.length < 45 || text.length > 550 || /[<>]/.test(text)) throw Error('Guion inválido');
    const name = type + '-' + String(n).padStart(2, '0') + '.mp3';
    clips.push({ name, text, id: digest([text, voice, format].join('|')) });
  };
  parts.forEach((part, i) => add('capitulo', i + 1, part[2]));
  pages.slice(1, -1).forEach((text, i) => add('resumen', i + 2, text));
  return clips;
}

async function previous(name) {
  const res = await fetch(publicBase + name, { redirect: 'error', signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw Error('Sin copia publicada');
  return Buffer.from(await res.arrayBuffer());
}
function valid(bytes) {
  return bytes?.length > 27000 && bytes.length < 360000 &&
    (bytes.toString('ascii', 0, 3) === 'ID3' || (bytes[0] === 255 && (bytes[1] & 224) === 224));
}
async function record(text, name) {
  const { EdgeTTS } = await import('@andresaya/edge-tts');
  for (let tries = 0; tries < 3; tries++) {
    try {
      const { audio } = await new EdgeTTS().generate(text, voice, { timeout: 20000, outputFormat: format });
      if (!valid(audio)) throw Error('Pista no válida');
      return audio;
    } catch (err) {
      const reason = String(err.message).split('?')[0].slice(0, 100);
      console.warn(name, 'intento', tries+1, reason);
      if (/401|403/.test(reason)) break;
      await delay(1200 * (tries+1));
    }
  }
  throw Error('Audio no disponible para ' + name);
}

export async function renderCase(dir) {
  const root = fileURLToPath(dir);
  const file = join(root, 'desafio/caso/index.html');
  const html = await readFile(file, 'utf8');
  if (!html.includes('voz-v29/')) return;
  const dest = join(root, folder);
  const clips = scripts(html);
  const approved = '7652ed5072a0ff48eb37b9aabfc97283324726776e2eaba830f6d69405584808';
  const canGenerate = digest(clips.map(c => c.id).join(',')) === approved && process.env.VERCEL_ENV === 'production';
  await mkdir(dest, { recursive: true });
  await mkdir(cache, { recursive: true });
  const old = await previous('pistas.json').then(buf => JSON.parse(buf.toString())).catch(() => ({}));
  const index = {};
  let generated = 0, seconds = 0, preview = 11.11;
  for (const {name, text, id} of clips) {
    const localFile = join(cache, id + '.mp3');
    let audio = await readFile(localFile).catch(() => null);
    if (!valid(audio) && old[name]?.id === id) {
      audio = await previous(name).catch(() => null);
      if (audio && digest(audio) !== old[name].sha256) audio = null;
    }
    if (!valid(audio)) {
      if (!canGenerate) {
        console.warn('Falta la pista publicada', name);
        continue;
      }
      audio = await record(text, name);
      generated++;
    }
    await writeFile(localFile, audio);
    await writeFile(join(dest, name), audio);
    const duration = audio.length / 6000;
    if (name.startsWith('capitulo')) seconds += duration;
    else preview += duration;
    index[name] = { id, sha256: digest(audio), seconds: +duration.toFixed(2) };
  }
  if (Object.keys(index).length !== clips.length) return;
  const clock = s => Math.floor(Math.round(s)/60) + ':' + String(Math.round(s)%60).padStart(2,'0');
  await writeFile(join(dest,'pistas.json'), JSON.stringify(index));
  await writeFile(file, html.replace('19 capítulos · 5 min aprox.', '19 capítulos · ' + clock(seconds) + ' min')
    .replace('class="short-runtime">· 2 min', 'class="short-runtime">· ' + clock(preview) + ' min'));
  console.log('Caso de banca móvil | 29 pistas verificadas | nuevas',generated,'| recorrido', clock(seconds), '| presentación', clock(preview));
}
