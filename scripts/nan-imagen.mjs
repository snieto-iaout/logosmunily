// Genera una imagen con el gateway nan (compatible con OpenAI) y la guarda en PNG.
// Cuenta cada llamada en tmp/nan-llamadas.json y se niega a pasar del tope (150).
//
// Uso:
//   node --env-file=.env scripts/nan-imagen.mjs <modelo> <salida.png> "<prompt>" [--ref a.png,b.png] [--size 1024x1024]
// Con --ref usa /images/edits (imágenes de referencia); sin él, /images/generations.
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://api.nan.builders/v1';
const TOPE = Number(process.env.NAN_TOPE ?? 150);
const CONTADOR = path.resolve('tmp/nan-llamadas.json');

export async function generar({ modelo, salida, prompt, refs = [], size = '1024x1024' }) {
  fs.mkdirSync(path.dirname(CONTADOR), { recursive: true });
  const c = fs.existsSync(CONTADOR) ? JSON.parse(fs.readFileSync(CONTADOR, 'utf8')) : { llamadas: 0, log: [] };
  if (c.llamadas >= TOPE) throw new Error(`Tope de ${TOPE} llamadas alcanzado`);
  c.llamadas += 1;
  c.log.push({ t: new Date().toISOString(), modelo, salida, refs: refs.length });
  fs.writeFileSync(CONTADOR, JSON.stringify(c, null, 1));

  const headers = { Authorization: `Bearer ${process.env.NAN_API_KEY}` };
  let r;
  if (refs.length) {
    const fd = new FormData();
    fd.append('model', modelo);
    fd.append('prompt', prompt);
    fd.append('size', size);
    for (const ref of refs) {
      fd.append('image[]', new Blob([fs.readFileSync(ref)], { type: 'image/png' }), path.basename(ref));
    }
    r = await fetch(`${BASE}/images/edits`, { method: 'POST', headers, body: fd });
  } else {
    r = await fetch(`${BASE}/images/generations`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: modelo, prompt, size, n: 1 }),
    });
  }
  const texto = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${texto.slice(0, 300)}`);
  const j = JSON.parse(texto);
  const d = j.data?.[0] ?? {};
  let buf;
  if (d.b64_json) buf = Buffer.from(d.b64_json, 'base64');
  else if (d.url) buf = Buffer.from(await (await fetch(d.url)).arrayBuffer());
  else throw new Error('Respuesta sin imagen: ' + texto.slice(0, 200));
  fs.mkdirSync(path.dirname(salida), { recursive: true });
  fs.writeFileSync(salida, buf);
  return { salida, bytes: buf.length, llamadas: c.llamadas };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('nan-imagen.mjs')) {
  const [, , modelo, salida, prompt, ...resto] = process.argv;
  if (!modelo || !salida || !prompt) {
    console.error('Uso: node --env-file=.env scripts/nan-imagen.mjs <modelo> <salida.png> "<prompt>" [--ref a,b] [--size WxH]');
    process.exit(1);
  }
  const opt = (n) => { const i = resto.indexOf(n); return i >= 0 ? resto[i + 1] : undefined; };
  const refs = opt('--ref')?.split(',') ?? [];
  generar({ modelo, salida, prompt, refs, size: opt('--size') ?? '1024x1024' })
    .then((x) => console.log(JSON.stringify(x)))
    .catch((e) => { console.error('ERROR', e.message); process.exit(1); });
}
