// Genera con el gateway nan lo que pide scripts/ia-lista.json y deja el crudo en
// tmp/ia/<tipo>/<nombre>-<intento>.png, con el prompt en un .json al lado.
// No repite lo que ya existe. Respeta el tope de llamadas de nan-imagen.mjs (150).
//
//   node --env-file=.env scripts/generar-ia.mjs [iconos|ilustraciones|fondos] [nombre…] [--intento N]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { generar } from './nan-imagen.mjs';

const lista = JSON.parse(fs.readFileSync('scripts/ia-lista.json', 'utf8'));
const args = process.argv.slice(2);
const iIntento = args.indexOf('--intento');
const intento = iIntento >= 0 ? Number(args[iIntento + 1]) : 1;
const libres = args.filter((a, i) => !a.startsWith('--') && i !== iIntento + 1 || iIntento < 0 && !a.startsWith('--'));
const tipos = ['iconos', 'ilustraciones', 'fondos'].filter((t) => !libres.length || libres.includes(t));
const nombres = libres.filter((a) => !['iconos', 'ilustraciones', 'fondos'].includes(a));

// Referencias: los íconos del repo, centrados en 512 × 512 sobre blanco.
fs.mkdirSync('tmp/ia/ref', { recursive: true });
const refs = lista.referencias.map((r) => {
  const out = path.join('tmp/ia/ref', path.basename(r).replace(/\s+/g, '_'));
  if (!fs.existsSync(out)) {
    spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', r, '-vf',
      'scale=440:440:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white', out]);
  }
  return out;
});

const tareas = [];
for (const tipo of tipos) {
  const plantilla = { iconos: lista.prompt_icono, ilustraciones: lista.prompt_ilustracion, fondos: lista.prompt_fondo }[tipo];
  for (const [nombre, objeto] of lista[tipo]) {
    if (nombres.length && !nombres.includes(nombre)) continue;
    const salida = `tmp/ia/${tipo}/${nombre}-${intento}.png`;
    if (fs.existsSync(salida)) continue;
    const prompt = plantilla.replace('{objeto}', objeto);
    const size = tipo === 'fondos' ? '1536x864' : '1024x1024';
    // Íconos e ilustraciones con referencias (/images/edits); fondos sin ellas.
    tareas.push({ tipo, nombre, salida, prompt, size, refs: tipo === 'fondos' ? [] : refs });
  }
}
console.log(`${tareas.length} imágenes por generar`);
let i = 0;
async function trabajador() {
  while (i < tareas.length) {
    const t = tareas[i++];
    try {
      const r = await generar({ modelo: lista.modelo, salida: t.salida, prompt: t.prompt, refs: t.refs, size: t.size });
      fs.writeFileSync(t.salida.replace(/\.png$/, '.json'), JSON.stringify({ modelo: lista.modelo, metodo: t.refs.length ? 'images/edits' : 'images/generations', referencias: t.refs.length ? lista.referencias : [], prompt: t.prompt, size: t.size, fecha: new Date().toISOString() }, null, 1));
      console.log('ok', t.salida, `(${r.llamadas} llamadas)`);
    } catch (e) { console.log('ERROR', t.salida, e.message); if (/Tope/.test(e.message)) return; }
  }
}
// De a una llamada por vez: el contador de llamadas se lee y escribe sin bloqueo.
await trabajador();
