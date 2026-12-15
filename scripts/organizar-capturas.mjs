// Copia las capturas revisadas de tmp/ a la estructura final del repo, difumina las zonas
// con datos personales (difuminar.json) y optimiza los PNG sin pérdida.
//
//   node scripts/organizar-capturas.mjs
//
// Qué entra y con qué nombre está en scripts/capturas.json. Las capturas descartadas en la
// revisión (Chrome abierto, pantallas repetidas) simplemente no están en la lista.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const cfg = JSON.parse(fs.readFileSync('scripts/capturas.json', 'utf8'));
let n = 0;
for (const grupo of cfg.grupos) {
  for (const idioma of grupo.idiomas) {
    const destDir = path.join(grupo.destino, idioma);
    fs.mkdirSync(destDir, { recursive: true });
    for (const nombre of grupo.archivos) {
      const archivo = `${nombre}_${idioma}.png`;
      const origen = path.join(grupo.origen.replace('{idioma}', idioma), archivo);
      if (!fs.existsSync(origen)) { console.log('FALTA', origen); continue; }
      const destino = path.join(destDir, archivo);
      const zonas = cfg.difuminar[nombre] ?? [];
      // Difuminado fuerte (no reversible) de cada zona [x, y, ancho, alto] y compresión PNG máxima.
      let filtro = 'null';
      if (zonas.length) {
        filtro = zonas.map(([x, y, w, h], i) => `[${i === 0 ? '0:v' : `v${i}`}]split[b${i}][c${i}];[c${i}]crop=${w}:${h}:${x}:${y},boxblur=luma_radius=30:luma_power=6:chroma_radius=15:chroma_power=6[z${i}];[b${i}][z${i}]overlay=${x}:${y}[v${i + 1}]`).join(';');
      }
      const args = ['-loglevel', 'error', '-y', '-i', origen];
      if (zonas.length) args.push('-filter_complex', filtro, '-map', `[v${zonas.length}]`);
      args.push('-compression_level', '100', '-pred', 'mixed', destino);
      const r = spawnSync('ffmpeg', args, { encoding: 'utf8' });
      if (r.status !== 0) { console.log('ERROR', origen, r.stderr); continue; }
      n += 1;
    }
  }
}
console.log(`${n} capturas en su sitio`);
